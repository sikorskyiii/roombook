import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { BookingStatus, Role } from '@prisma/client';
import { AuthUser } from '../common/auth.decorators';
import { isOverlapConstraintViolation } from '../common/prisma-errors';
import { PrismaService } from '../prisma/prisma.service';
import { BookingRulesService } from './booking-rules.service';
import { CreateBookingDto } from './dto/booking.dto';

const bookingInclude = {
  room: { select: { id: true, number: true, building: true, capacity: true } },
} as const;

const STUDENT_LIMIT_LOCK = 1;

@Injectable()
export class BookingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly rules: BookingRulesService,
  ) {}

  async create(user: AuthUser, dto: CreateBookingDto) {
    const room = await this.prisma.room.findUnique({ where: { id: dto.roomId } });
    if (!room) throw new NotFoundException('Аудиторію не знайдено');

    const startsAt = new Date(dto.startsAt);
    const endsAt = new Date(dto.endsAt);

    try {
      return await this.prisma.$transaction(async (tx) => {
        let activeBookingsCount = 0;
        if (user.role === Role.STUDENT) {
          await tx.$executeRaw`SELECT pg_advisory_xact_lock(${STUDENT_LIMIT_LOCK}::int, ${user.id}::int)`;
          activeBookingsCount = await tx.booking.count({
            where: {
              userId: user.id,
              status: BookingStatus.ACTIVE,
              endsAt: { gt: this.rules.now() },
            },
          });
        }

        const violations = this.rules.validate({
          startsAt,
          endsAt,
          role: user.role,
          roomCapacity: room.capacity,
          activeBookingsCount,
        });
        if (violations.length > 0) {
          throw new UnprocessableEntityException({
            statusCode: 422,
            message: 'Порушено правила бронювання',
            violations,
          });
        }

        const conflict = await tx.booking.findFirst({
          where: {
            roomId: room.id,
            status: BookingStatus.ACTIVE,
            startsAt: { lt: endsAt },
            endsAt: { gt: startsAt },
          },
          select: { id: true },
        });
        if (conflict) throw new ConflictException('Аудиторія вже заброньована на цей час');

        return tx.booking.create({
          data: { roomId: room.id, userId: user.id, startsAt, endsAt, purpose: dto.purpose },
          include: bookingInclude,
        });
      });
    } catch (e) {
      if (isOverlapConstraintViolation(e)) {
        throw new ConflictException('Аудиторія вже заброньована на цей час');
      }
      throw e;
    }
  }

  findMine(user: AuthUser) {
    return this.prisma.booking.findMany({
      where: { userId: user.id },
      include: bookingInclude,
      orderBy: { startsAt: 'desc' },
    });
  }

  findAll() {
    return this.prisma.booking.findMany({
      include: { ...bookingInclude, user: { select: { id: true, fullName: true, email: true } } },
      orderBy: { startsAt: 'desc' },
    });
  }

  async findOne(user: AuthUser, id: number) {
    const booking = await this.prisma.booking.findUnique({
      where: { id },
      include: bookingInclude,
    });
    if (!booking) throw new NotFoundException('Бронювання не знайдено');
    this.assertCanAccess(user, booking.userId);
    return booking;
  }

  async cancel(user: AuthUser, id: number) {
    const booking = await this.prisma.booking.findUnique({ where: { id } });
    if (!booking) throw new NotFoundException('Бронювання не знайдено');
    this.assertCanAccess(user, booking.userId);

    if (booking.status === BookingStatus.CANCELLED) {
      throw new ConflictException('Бронювання вже скасовано');
    }
    const now = this.rules.now();
    if (booking.endsAt <= now) {
      throw new UnprocessableEntityException('Завершене бронювання не можна скасувати');
    }

    return this.prisma.booking.update({
      where: { id },
      data: { status: BookingStatus.CANCELLED, cancelledAt: now },
      include: bookingInclude,
    });
  }

  private assertCanAccess(user: AuthUser, ownerId: number) {
    if (user.role !== Role.ADMIN && user.id !== ownerId) {
      throw new ForbiddenException('Немає доступу до цього бронювання');
    }
  }
}
