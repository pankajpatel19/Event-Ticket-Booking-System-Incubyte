import { BadRequestException, Injectable } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { SearchEventsDto } from './dto/search-events.dto';

@Injectable()
export class EventsService {
  constructor(private readonly prisma: PrismaService) {}

  findUpcoming() {
    return this.prisma.event.findMany({
      where: {
        deletedAt: null,
        startsAt: { gt: new Date() },
      },
      orderBy: { startsAt: 'asc' },
    });
  }

  async searchUpcoming(filters: SearchEventsDto) {
    if (
      filters.startDate &&
      filters.endDate &&
      new Date(filters.startDate) > new Date(filters.endDate)
    ) {
      throw new BadRequestException('startDate must be on or before endDate');
    }
    if (
      filters.minPrice !== undefined &&
      filters.maxPrice !== undefined &&
      filters.minPrice > filters.maxPrice
    ) {
      throw new BadRequestException('minPrice must not exceed maxPrice');
    }

    const where: Prisma.EventWhereInput = {
      deletedAt: null,
      startsAt: {
        gt: new Date(),
        ...(filters.startDate ? { gte: new Date(filters.startDate) } : {}),
        ...(filters.endDate ? { lte: new Date(filters.endDate) } : {}),
      },
      ...(filters.name
        ? { name: { contains: filters.name, mode: 'insensitive' } }
        : {}),
      ...(filters.venue
        ? { venue: { contains: filters.venue, mode: 'insensitive' } }
        : {}),
      ...(filters.category
        ? { category: { equals: filters.category, mode: 'insensitive' } }
        : {}),
      ...(filters.minPrice !== undefined || filters.maxPrice !== undefined
        ? {
            ticketPrice: {
              ...(filters.minPrice !== undefined
                ? { gte: filters.minPrice }
                : {}),
              ...(filters.maxPrice !== undefined
                ? { lte: filters.maxPrice }
                : {}),
            },
          }
        : {}),
    };

    return this.prisma.event.findMany({
      where,
      orderBy: { startsAt: 'asc' },
    });
  }
}
