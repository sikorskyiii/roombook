import { ConfigService } from '@nestjs/config';
import { Role } from '@prisma/client';
import fc from 'fast-check';
import {
  BookingCandidate,
  BookingRulesService,
  DEFAULT_BOOKING_RULES,
  intervalsOverlap,
  localTime,
  validateBooking,
} from './booking-rules.service';

const kyiv = (day: number, hh: number, mm = 0) => new Date(Date.UTC(2030, 2, day, hh - 2, mm));
const NOW = kyiv(4, 8, 0);
const MIN = 60_000;

const candidate = (overrides: Partial<BookingCandidate> = {}): BookingCandidate => ({
  startsAt: kyiv(5, 10, 0),
  endsAt: kyiv(5, 11, 30),
  role: Role.TEACHER,
  roomCapacity: 30,
  activeBookingsCount: 0,
  ...overrides,
});

const codes = (c: BookingCandidate, now = NOW) => validateBooking(c, now).map((v) => v.code);

describe('validateBooking', () => {
  it('TC-BR-01: valid booking has no violations', () => {
    expect(codes(candidate())).toEqual([]);
  });

  describe('INVALID_RANGE', () => {
    it.each([
      ['end equals start', kyiv(5, 10), kyiv(5, 10)],
      ['end before start', kyiv(5, 11), kyiv(5, 10)],
      ['invalid date', new Date('invalid'), kyiv(5, 10)],
    ])('TC-BR-02: %s', (_name, startsAt, endsAt) => {
      expect(codes(candidate({ startsAt, endsAt }))).toEqual(['INVALID_RANGE']);
    });
  });

  describe('duration boundaries (30–240 min)', () => {
    it.each([
      [29, ['DURATION_TOO_SHORT']],
      [30, []],
      [31, []],
      [239, []],
      [240, []],
      [241, ['DURATION_TOO_LONG']],
    ])('TC-BR-03: %i min → %j', (minutes, expected) => {
      const startsAt = kyiv(5, 9, 0);
      const endsAt = new Date(startsAt.getTime() + minutes * MIN);
      expect(codes(candidate({ startsAt, endsAt }))).toEqual(expected);
    });
  });

  describe('working hours 08:00–21:00 (Europe/Kyiv)', () => {
    it.each([
      ['starts 07:59', kyiv(5, 7, 59), kyiv(5, 9, 0), ['OUTSIDE_WORKING_HOURS']],
      ['starts 08:00', kyiv(5, 8, 0), kyiv(5, 9, 0), []],
      ['ends 21:00', kyiv(5, 20, 0), kyiv(5, 21, 0), []],
      ['ends 21:01', kyiv(5, 20, 0), kyiv(5, 21, 1), ['OUTSIDE_WORKING_HOURS']],
      ['crosses midnight', kyiv(5, 23, 0), kyiv(6, 0, 30), ['OUTSIDE_WORKING_HOURS']],
    ])('TC-BR-04: %s', (_name, startsAt, endsAt, expected) => {
      expect(codes(candidate({ startsAt, endsAt }))).toEqual(expected);
    });

    it('TC-BR-05: respects DST (summer time UTC+3)', () => {
      const startsAt = new Date('2030-07-10T05:00:00Z');
      const endsAt = new Date('2030-07-10T06:00:00Z');
      const now = new Date('2030-07-09T05:00:00Z');
      expect(codes(candidate({ startsAt, endsAt }), now)).toEqual([]);
      expect(codes(candidate({ startsAt: new Date('2030-07-10T04:30:00Z'), endsAt }), now)).toEqual(
        ['OUTSIDE_WORKING_HOURS'],
      );
    });
  });

  describe('booking window (now … now + 30 days)', () => {
    const at = (offsetMs: number, now = new Date('2030-03-04T10:00:00Z')) => {
      const startsAt = new Date(now.getTime() + offsetMs);
      return codes(candidate({ startsAt, endsAt: new Date(startsAt.getTime() + 60 * MIN) }), now);
    };
    const DAY = 24 * 60 * MIN;

    it.each([
      ['1 min in the past', -MIN, ['IN_THE_PAST']],
      ['exactly now', 0, []],
      ['exactly 30 days ahead', 30 * DAY, []],
      ['30 days + 1 min ahead', 30 * DAY + MIN, ['TOO_FAR_AHEAD']],
    ])('TC-BR-06: %s', (_name, offset, expected) => {
      expect(at(offset as number)).toEqual(expected);
    });
  });

  describe('student restrictions (decision table)', () => {
    it.each([
      [Role.STUDENT, 30, 1, []],
      [Role.STUDENT, 31, 1, ['STUDENT_ROOM_TOO_LARGE']],
      [Role.STUDENT, 30, 2, ['STUDENT_ACTIVE_LIMIT']],
      [Role.STUDENT, 31, 2, ['STUDENT_ROOM_TOO_LARGE', 'STUDENT_ACTIVE_LIMIT']],
      [Role.TEACHER, 200, 10, []],
      [Role.ADMIN, 200, 10, []],
    ])('TC-BR-07: role=%s capacity=%i active=%i → %j', (role, roomCapacity, active, expected) => {
      expect(codes(candidate({ role, roomCapacity, activeBookingsCount: active }))).toEqual(
        expected,
      );
    });
  });

  it('TC-BR-08: reports several violations at once', () => {
    const startsAt = kyiv(3, 6, 0);
    const endsAt = kyiv(3, 6, 10);
    expect(codes(candidate({ startsAt, endsAt, role: Role.STUDENT, roomCapacity: 50 }))).toEqual([
      'DURATION_TOO_SHORT',
      'OUTSIDE_WORKING_HOURS',
      'IN_THE_PAST',
      'STUDENT_ROOM_TOO_LARGE',
    ]);
  });

  it('TC-BR-09 (property): any 30–240 min slot inside working hours of tomorrow is valid for a teacher', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 8 * 60, max: 21 * 60 - 30 }),
        fc.integer({ min: 30, max: 240 }),
        (startMin, duration) => {
          fc.pre(startMin + duration <= 21 * 60);
          const startsAt = kyiv(5, 0, startMin);
          const endsAt = new Date(startsAt.getTime() + duration * MIN);
          return codes(candidate({ startsAt, endsAt })).length === 0;
        },
      ),
    );
  });
});

describe('intervalsOverlap', () => {
  const iv = (a: number, b: number) => ({ startsAt: kyiv(5, a), endsAt: kyiv(5, b) });

  it.each([
    ['disjoint', iv(9, 10), iv(11, 12), false],
    ['touching (end = start)', iv(9, 10), iv(10, 11), false],
    ['partial overlap', iv(9, 11), iv(10, 12), true],
    ['contained', iv(9, 13), iv(10, 11), true],
    ['identical', iv(9, 10), iv(9, 10), true],
  ])('TC-OV-01: %s → %s', (_name, a, b, expected) => {
    expect(intervalsOverlap(a, b)).toBe(expected);
    expect(intervalsOverlap(b, a)).toBe(expected);
  });

  it('TC-OV-02 (property): symmetric and equals "not (a ends before b or b ends before a)"', () => {
    const interval = fc
      .tuple(fc.integer({ min: 0, max: 10_000 }), fc.integer({ min: 1, max: 500 }))
      .map(([s, d]) => ({ startsAt: new Date(s * MIN), endsAt: new Date((s + d) * MIN) }));
    fc.assert(
      fc.property(interval, interval, (a, b) => {
        const expected = !(a.endsAt <= b.startsAt || b.endsAt <= a.startsAt);
        return intervalsOverlap(a, b) === expected && intervalsOverlap(b, a) === expected;
      }),
    );
  });
});

describe('localTime', () => {
  it('converts UTC to Kyiv local day and minutes', () => {
    expect(localTime(new Date('2030-03-04T22:30:00Z'), 'Europe/Kyiv')).toEqual({
      day: '2030-03-05',
      minutes: 30,
    });
  });
});

describe('BookingRulesService', () => {
  it('uses injected clock and APP_TIMEZONE from config', () => {
    const config = { get: jest.fn().mockReturnValue('UTC') } as unknown as ConfigService;
    const service = new BookingRulesService({ now: () => NOW }, config);

    expect(service.rules.timeZone).toBe('UTC');
    expect(service.now()).toBe(NOW);
    const startsAt = new Date('2030-03-05T08:00:00Z');
    expect(
      service.validate(candidate({ startsAt, endsAt: new Date(startsAt.getTime() + 60 * MIN) })),
    ).toEqual([]);
  });

  it('falls back to default timezone', () => {
    const config = { get: jest.fn().mockReturnValue(undefined) } as unknown as ConfigService;
    expect(new BookingRulesService({ now: () => NOW }, config).rules.timeZone).toBe(
      DEFAULT_BOOKING_RULES.timeZone,
    );
  });
});
