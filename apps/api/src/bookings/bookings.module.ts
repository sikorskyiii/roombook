import { Module } from '@nestjs/common';
import { BookingRulesService } from './booking-rules.service';
import { BookingsController } from './bookings.controller';
import { BookingsService } from './bookings.service';

@Module({
  controllers: [BookingsController],
  providers: [BookingsService, BookingRulesService],
})
export class BookingsModule {}
