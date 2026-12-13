import { Module } from '@nestjs/common';
import { BookingHistoryController } from './booking-history.controller';
import { BookingsController } from './bookings.controller';
import { BookingsService } from './bookings.service';

@Module({
  controllers: [BookingsController, BookingHistoryController],
  providers: [BookingsService],
})
export class BookingsModule {}
