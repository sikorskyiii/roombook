import { applyDecorators } from '@nestjs/common';
import { IsISO8601, Matches } from 'class-validator';

const TIME_WITH_OFFSET = /T[\d:.]+(?:Z|[+-]\d{2}:?\d{2})$/;

export const IsIsoDateTimeWithOffset = () =>
  applyDecorators(
    IsISO8601({ strict: true }),
    Matches(TIME_WITH_OFFSET, {
      message: '$property має містити дату, час і часовий пояс (Z або ±HH:MM)',
    }),
  );
