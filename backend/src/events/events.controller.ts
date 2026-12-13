import { Controller, Get, Query } from '@nestjs/common';
import { Public } from '../auth/decorators/public.decorator';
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
}
