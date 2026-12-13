import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { EventDto } from './dto/event.dto';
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

  async create(input: EventDto) {
    try {
      return await this.prisma.event.create({ data: this.eventData(input) });
    } catch (error) {
      if (this.hasErrorCode(error, 'P2002')) {
        throw new ConflictException(
          'An event with this event code already exists',
        );
      }
      throw error;
    }
  }

  async update(id: string, input: EventDto) {
    try {
      return await this.prisma.event.update({
        where: { id, deletedAt: null },
        data: this.eventData(input),
      });
    } catch (error) {
      if (this.hasErrorCode(error, 'P2025')) {
        throw new NotFoundException('Event not found');
      }
      if (this.hasErrorCode(error, 'P2002')) {
        throw new ConflictException(
          'An event with this event code already exists',
        );
      }
      throw error;
    }
  }

  async delete(id: string): Promise<void> {
    const result = await this.prisma.event.updateMany({
      where: { id, deletedAt: null },
      data: { deletedAt: new Date() },
    });
    if (result.count === 0) {
      throw new NotFoundException('Event not found');
    }
  }

  async addSeats(id: string, seats: number) {
    const result = await this.prisma.event.updateMany({
      where: {
        id,
        deletedAt: null,
        seatsAvailable: { lte: 2147483647 - seats },
      },
      data: { seatsAvailable: { increment: seats } },
    });

    if (result.count === 0) {
      const event = await this.prisma.event.findFirst({
        where: { id, deletedAt: null },
        select: { id: true },
      });
      if (!event) {
        throw new NotFoundException('Event not found');
      }
      throw new ConflictException(
        'Adding these seats would exceed the maximum seat count',
      );
    }

    const event = await this.prisma.event.findFirst({
      where: { id, deletedAt: null },
    });
    if (!event) {
      throw new NotFoundException('Event not found');
    }
    return event;
  }

  private eventData(input: EventDto) {
    return {
      ...input,
      startsAt: new Date(input.startsAt),
    };
  }

  private hasErrorCode(error: unknown, code: string): boolean {
    return (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      error.code === code
    );
  }
}
