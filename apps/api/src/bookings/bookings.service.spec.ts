import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { BookingStatus, Role } from '@prisma/client';
import { AuthUser } from '../common/auth.decorators';
import { PrismaService } from '../prisma/prisma.service';
import { BookingRulesService, BookingRuleViolation } from './booking-rules.service';
import { BookingsService } from './bookings.service';

const NOW = new Date('2030-03-04T06:00:00Z');
const student: AuthUser = { id: 1, email: 's@x.ua', role: Role.STUDENT };
const teacher: AuthUser = { id: 2, email: 't@x.ua', role: Role.TEACHER };
const admin: AuthUser = { id: 3, email: 'a@x.ua', role: Role.ADMIN };
const room = { id: 10, capacity: 30 };
const dto = {
  roomId: 10,
  startsAt: '2030-03-05T08:00:00.000Z',
  endsAt: '2030-03-05T09:00:00.000Z',
};

function setup(violations: BookingRuleViolation[] = []) {
  const tx = {
    $executeRaw: jest.fn().mockResolvedValue(1),
    booking: {
      count: jest.fn().mockResolvedValue(0),
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({ id: 99 }),
    },
  };
  const prisma = {
    room: { findUnique: jest.fn().mockResolvedValue(room) },
    booking: {
      findUnique: jest.fn(),
      findMany: jest.fn().mockResolvedValue([]),
      update: jest.fn().mockImplementation(({ data }) => Promise.resolve({ id: 5, ...data })),
    },
    $transaction: jest.fn().mockImplementation((fn: (t: typeof tx) => unknown) => fn(tx)),
  };
  const rules = { now: () => NOW, validate: jest.fn().mockReturnValue(violations) };
  const service = new BookingsService(
    prisma as unknown as PrismaService,
    rules as unknown as BookingRulesService,
  );
  return { service, prisma, tx, rules };
}

describe('BookingsService.create', () => {
  it('TC-BS-01: creates booking when rules pass and slot is free', async () => {
    const { service, tx } = setup();
    await expect(service.create(teacher, dto)).resolves.toEqual({ id: 99 });
    expect(tx.booking.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ roomId: 10, userId: 2 }) }),
    );
  });

  it('TC-BS-02: 404 when room does not exist', async () => {
    const { service, prisma } = setup();
    prisma.room.findUnique.mockResolvedValue(null);
    await expect(service.create(teacher, dto)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('TC-BS-03: counts active bookings only for students, under a per-user lock', async () => {
    const { service, tx, rules } = setup();
    tx.booking.count.mockResolvedValue(2);
    await service.create(student, dto);
    expect(tx.$executeRaw).toHaveBeenCalledTimes(1);
    expect(tx.$executeRaw.mock.invocationCallOrder[0]).toBeLessThan(
      tx.booking.count.mock.invocationCallOrder[0],
    );
    expect(tx.booking.count).toHaveBeenCalledWith({
      where: { userId: 1, status: BookingStatus.ACTIVE, endsAt: { gt: NOW } },
    });
    expect(rules.validate).toHaveBeenCalledWith(
      expect.objectContaining({ activeBookingsCount: 2 }),
    );

    tx.booking.count.mockClear();
    tx.$executeRaw.mockClear();
    await service.create(teacher, dto);
    expect(tx.booking.count).not.toHaveBeenCalled();
    expect(tx.$executeRaw).not.toHaveBeenCalled();
  });

  it('TC-BS-04: 422 with violation codes when rules fail', async () => {
    const { service } = setup([{ code: 'IN_THE_PAST', message: 'x' }]);
    await expect(service.create(teacher, dto)).rejects.toMatchObject({
      response: { violations: [{ code: 'IN_THE_PAST' }] },
    });
  });

  it('TC-BS-05: 409 when overlapping booking found', async () => {
    const { service, tx } = setup();
    tx.booking.findFirst.mockResolvedValue({ id: 1 });
    await expect(service.create(teacher, dto)).rejects.toBeInstanceOf(ConflictException);
    expect(tx.booking.create).not.toHaveBeenCalled();
  });

  it('TC-BS-06: 409 when DB exclusion constraint fires (race condition)', async () => {
    const { service, tx } = setup();
    tx.booking.create.mockRejectedValue(
      new Error('violates exclusion constraint "booking_no_overlap"'),
    );
    await expect(service.create(teacher, dto)).rejects.toBeInstanceOf(ConflictException);
  });

  it('rethrows unknown errors', async () => {
    const { service, tx } = setup();
    tx.booking.create.mockRejectedValue(new Error('boom'));
    await expect(service.create(teacher, dto)).rejects.toThrow('boom');
  });
});

describe('BookingsService.cancel', () => {
  const booking = (overrides = {}) => ({
    id: 5,
    userId: student.id,
    status: BookingStatus.ACTIVE,
    endsAt: new Date('2030-03-05T09:00:00Z'),
    ...overrides,
  });

  it('TC-BS-07: owner can cancel', async () => {
    const { service, prisma } = setup();
    prisma.booking.findUnique.mockResolvedValue(booking());
    await expect(service.cancel(student, 5)).resolves.toMatchObject({
      status: BookingStatus.CANCELLED,
      cancelledAt: NOW,
    });
  });

  it('TC-BS-08: admin can cancel someone else`s booking', async () => {
    const { service, prisma } = setup();
    prisma.booking.findUnique.mockResolvedValue(booking());
    await expect(service.cancel(admin, 5)).resolves.toBeDefined();
  });

  it('TC-BS-09: other user gets 403', async () => {
    const { service, prisma } = setup();
    prisma.booking.findUnique.mockResolvedValue(booking());
    await expect(service.cancel(teacher, 5)).rejects.toBeInstanceOf(ForbiddenException);
  });

  it.each([
    ['not found', null, NotFoundException],
    ['already cancelled', booking({ status: BookingStatus.CANCELLED }), ConflictException],
    ['already finished', booking({ endsAt: NOW }), UnprocessableEntityException],
  ])('TC-BS-10: %s', async (_name, found, error) => {
    const { service, prisma } = setup();
    prisma.booking.findUnique.mockResolvedValue(found);
    await expect(service.cancel(student, 5)).rejects.toBeInstanceOf(error);
  });
});

describe('BookingsService queries', () => {
  it('findMine filters by current user', async () => {
    const { service, prisma } = setup();
    await service.findMine(student);
    expect(prisma.booking.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: 1 } }),
    );
  });

  it('findAll returns all bookings', async () => {
    const { service, prisma } = setup();
    await service.findAll();
    expect(prisma.booking.findMany).toHaveBeenCalled();
  });

  it('findOne enforces ownership', async () => {
    const { service, prisma } = setup();
    prisma.booking.findUnique.mockResolvedValue({ id: 5, userId: 1 });
    await expect(service.findOne(student, 5)).resolves.toEqual({ id: 5, userId: 1 });
    await expect(service.findOne(teacher, 5)).rejects.toBeInstanceOf(ForbiddenException);
    prisma.booking.findUnique.mockResolvedValue(null);
    await expect(service.findOne(admin, 5)).rejects.toBeInstanceOf(NotFoundException);
  });
});
