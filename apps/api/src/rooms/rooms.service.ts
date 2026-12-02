import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { BookingStatus } from '@prisma/client';
import { CLOCK, Clock } from '../common/clock';
import { isForeignKeyViolation, isNotFound, isUniqueViolation } from '../common/prisma-errors';
import { PrismaService } from '../prisma/prisma.service';
import { AvailableRoomsQuery, CreateRoomDto, ScheduleQuery, UpdateRoomDto } from './dto/room.dto';

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

@Injectable()
export class RoomsService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async create(dto: CreateRoomDto) {
    try {
      return await this.prisma.room.create({ data: dto });
    } catch (e) {
      if (isUniqueViolation(e))
        throw new ConflictException('Аудиторія з таким номером у корпусі вже існує');
      throw e;
    }
  }

  findAll() {
    return this.prisma.room.findMany({ orderBy: [{ building: 'asc' }, { number: 'asc' }] });
  }

  async findOne(id: number) {
    const room = await this.prisma.room.findUnique({ where: { id } });
    if (!room) throw new NotFoundException('Аудиторію не знайдено');
    return room;
  }

  async update(id: number, dto: UpdateRoomDto) {
    try {
      return await this.prisma.room.update({ where: { id }, data: dto });
    } catch (e) {
      if (isNotFound(e)) throw new NotFoundException('Аудиторію не знайдено');
      if (isUniqueViolation(e))
        throw new ConflictException('Аудиторія з таким номером у корпусі вже існує');
      throw e;
    }
  }

  async remove(id: number) {
    try {
      await this.prisma.room.delete({ where: { id } });
    } catch (e) {
      if (isNotFound(e)) throw new NotFoundException('Аудиторію не знайдено');
      if (isForeignKeyViolation(e)) throw new ConflictException('Аудиторія має бронювання');
      throw e;
    }
  }

  findAvailable(query: AvailableRoomsQuery) {
    const startsAt = new Date(query.startsAt);
    const endsAt = new Date(query.endsAt);
    if (endsAt <= startsAt) throw new BadRequestException('endsAt має бути пізніше за startsAt');

    return this.prisma.room.findMany({
      where: {
        capacity: query.minCapacity ? { gte: query.minCapacity } : undefined,
        hasProjector: query.hasProjector,
        bookings: {
          none: {
            status: BookingStatus.ACTIVE,
            startsAt: { lt: endsAt },
            endsAt: { gt: startsAt },
          },
        },
      },
      orderBy: [{ building: 'asc' }, { number: 'asc' }],
    });
  }

  async schedule(id: number, query: ScheduleQuery) {
    await this.findOne(id);
    const from = query.from ? new Date(query.from) : this.clock.now();
    const to = query.to ? new Date(query.to) : new Date(from.getTime() + WEEK_MS);
    if (to <= from) throw new BadRequestException('to має бути пізніше за from');

    return this.prisma.booking.findMany({
      where: {
        roomId: id,
        status: BookingStatus.ACTIVE,
        startsAt: { lt: to },
        endsAt: { gt: from },
      },
      select: {
        id: true,
        startsAt: true,
        endsAt: true,
        purpose: true,
        user: { select: { id: true, fullName: true } },
      },
      orderBy: { startsAt: 'asc' },
    });
  }
}
