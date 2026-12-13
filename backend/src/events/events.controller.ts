import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { UserRole } from '../generated/prisma/enums';
import { Public } from '../auth/decorators/public.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { AddSeatsDto } from './dto/add-seats.dto';
import { EventDto } from './dto/event.dto';
import { SearchEventsDto } from './dto/search-events.dto';
import { EventsService } from './events.service';

@Controller('events')
export class EventsController {
  constructor(private readonly eventsService: EventsService) {}

  @Get()
  @Public()
  findUpcoming() {
    return this.eventsService.findUpcoming();
  }

  @Get('search')
  @Public()
  searchUpcoming(@Query() filters: SearchEventsDto) {
    return this.eventsService.searchUpcoming(filters);
  }

  @Post()
  @Roles(UserRole.ADMIN)
  @HttpCode(HttpStatus.CREATED)
  create(@Body() input: EventDto) {
    return this.eventsService.create(input);
  }

  @Put(':id')
  @Roles(UserRole.ADMIN)
  update(@Param('id', ParseUUIDPipe) id: string, @Body() input: EventDto) {
    return this.eventsService.update(id, input);
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN)
  @HttpCode(HttpStatus.NO_CONTENT)
  delete(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.eventsService.delete(id);
  }

  @Post(':id/add-seats')
  @Roles(UserRole.ADMIN)
  @HttpCode(HttpStatus.OK)
  addSeats(@Param('id', ParseUUIDPipe) id: string, @Body() input: AddSeatsDto) {
    return this.eventsService.addSeats(id, input.seats);
  }
}
