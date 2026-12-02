import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Role } from '@prisma/client';
import { CLOCK, Clock } from '../common/clock';

export interface BookingRulesConfig {
  minDurationMinutes: number;
  maxDurationMinutes: number;
  openMinutes: number;
  closeMinutes: number;
  maxDaysAhead: number;
  studentMaxActiveBookings: number;
  studentMaxRoomCapacity: number;
  timeZone: string;
}

export const DEFAULT_BOOKING_RULES: BookingRulesConfig = {
  minDurationMinutes: 30,
  maxDurationMinutes: 240,
  openMinutes: 8 * 60,
  closeMinutes: 21 * 60,
  maxDaysAhead: 30,
  studentMaxActiveBookings: 2,
  studentMaxRoomCapacity: 30,
  timeZone: 'Europe/Kyiv',
};

export type BookingRuleCode =
  | 'INVALID_RANGE'
  | 'DURATION_TOO_SHORT'
  | 'DURATION_TOO_LONG'
  | 'OUTSIDE_WORKING_HOURS'
  | 'IN_THE_PAST'
  | 'TOO_FAR_AHEAD'
  | 'STUDENT_ROOM_TOO_LARGE'
  | 'STUDENT_ACTIVE_LIMIT';

export interface BookingRuleViolation {
  code: BookingRuleCode;
  message: string;
}

export interface BookingCandidate {
  startsAt: Date;
  endsAt: Date;
  role: Role;
  roomCapacity: number;
  activeBookingsCount: number;
}

export interface Interval {
  startsAt: Date;
  endsAt: Date;
}

const MINUTE_MS = 60_000;
const DAY_MS = 24 * 60 * MINUTE_MS;

export function intervalsOverlap(a: Interval, b: Interval): boolean {
  return a.startsAt.getTime() < b.endsAt.getTime() && b.startsAt.getTime() < a.endsAt.getTime();
}

export function localTime(date: Date, timeZone: string): { day: string; minutes: number } {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? '00';
  return {
    day: `${get('year')}-${get('month')}-${get('day')}`,
    minutes: Number(get('hour')) * 60 + Number(get('minute')),
  };
}

export function validateBooking(
  candidate: BookingCandidate,
  now: Date,
  rules: BookingRulesConfig = DEFAULT_BOOKING_RULES,
): BookingRuleViolation[] {
  const violations: BookingRuleViolation[] = [];
  const start = candidate.startsAt.getTime();
  const end = candidate.endsAt.getTime();

  if (Number.isNaN(start) || Number.isNaN(end) || end <= start) {
    return [{ code: 'INVALID_RANGE', message: 'Час завершення має бути пізніше за час початку' }];
  }

  const durationMinutes = (end - start) / MINUTE_MS;
  if (durationMinutes < rules.minDurationMinutes) {
    violations.push({
      code: 'DURATION_TOO_SHORT',
      message: `Мінімальна тривалість — ${rules.minDurationMinutes} хв`,
    });
  }
  if (durationMinutes > rules.maxDurationMinutes) {
    violations.push({
      code: 'DURATION_TOO_LONG',
      message: `Максимальна тривалість — ${rules.maxDurationMinutes} хв`,
    });
  }

  const localStart = localTime(candidate.startsAt, rules.timeZone);
  const localEnd = localTime(candidate.endsAt, rules.timeZone);
  if (
    localStart.day !== localEnd.day ||
    localStart.minutes < rules.openMinutes ||
    localEnd.minutes > rules.closeMinutes
  ) {
    violations.push({
      code: 'OUTSIDE_WORKING_HOURS',
      message: 'Бронювання можливе лише в робочі години 08:00–21:00 в межах одного дня',
    });
  }

  if (start < now.getTime()) {
    violations.push({ code: 'IN_THE_PAST', message: 'Не можна бронювати на минулий час' });
  } else if (start > now.getTime() + rules.maxDaysAhead * DAY_MS) {
    violations.push({
      code: 'TOO_FAR_AHEAD',
      message: `Бронювати можна не далі ніж за ${rules.maxDaysAhead} днів`,
    });
  }

  if (candidate.role === Role.STUDENT) {
    if (candidate.roomCapacity > rules.studentMaxRoomCapacity) {
      violations.push({
        code: 'STUDENT_ROOM_TOO_LARGE',
        message: `Студент може бронювати аудиторії місткістю до ${rules.studentMaxRoomCapacity} місць`,
      });
    }
    if (candidate.activeBookingsCount >= rules.studentMaxActiveBookings) {
      violations.push({
        code: 'STUDENT_ACTIVE_LIMIT',
        message: `Студент може мати не більше ${rules.studentMaxActiveBookings} активних бронювань`,
      });
    }
  }

  return violations;
}

@Injectable()
export class BookingRulesService {
  readonly rules: BookingRulesConfig;

  constructor(
    @Inject(CLOCK) private readonly clock: Clock,
    config: ConfigService,
  ) {
    this.rules = {
      ...DEFAULT_BOOKING_RULES,
      timeZone: config.get<string>('APP_TIMEZONE') ?? DEFAULT_BOOKING_RULES.timeZone,
    };
  }

  now(): Date {
    return this.clock.now();
  }

  validate(candidate: BookingCandidate): BookingRuleViolation[] {
    return validateBooking(candidate, this.clock.now(), this.rules);
  }
}
