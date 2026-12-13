import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { AuthenticatedUser } from '../auth/auth.types';
import { BookEventDto } from './dto/book-event.dto';
import { BookingsService } from './bookings.service';

@Controller('events')
export class BookingsController {
  constructor(private readonly bookingsService: BookingsService) {}

  @Post(':id/book')
  @HttpCode(HttpStatus.CREATED)
  book(
    @Param('id', ParseUUIDPipe) eventId: string,
    @Body() input: BookEventDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.bookingsService.book(eventId, user.id, input.tickets);
  }
}
