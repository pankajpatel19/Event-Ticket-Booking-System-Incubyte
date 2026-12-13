import { BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { EventsService } from './events.service';
import { SearchEventsDto } from './dto/search-events.dto';

describe('EventsService public browsing', () => {
  const prisma = { event: { findMany: jest.fn() } };
  let service: EventsService;

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.event.findMany.mockResolvedValue([]);
    service = new EventsService(prisma as unknown as PrismaService);
  });

  it('lists only active future events ordered by start time', async () => {
    await service.findUpcoming();

    expect(prisma.event.findMany).toHaveBeenCalledWith({
      where: {
        deletedAt: null,
        startsAt: { gt: expect.any(Date) },
      },
      orderBy: { startsAt: 'asc' },
    });
  });

  it('combines provided search filters with the upcoming-event constraint', async () => {
    const filters: SearchEventsDto = {
      name: 'Jazz',
      venue: 'Hall',
      category: 'concert',
      startDate: '2026-12-14T10:00:00.000Z',
      endDate: '2026-12-20T23:59:59.000Z',
      minPrice: 20,
      maxPrice: 80.5,
    };

    await service.searchUpcoming(filters);

    expect(prisma.event.findMany).toHaveBeenCalledWith({
      where: {
        deletedAt: null,
        startsAt: {
          gt: expect.any(Date),
          gte: new Date('2026-12-14T10:00:00.000Z'),
          lte: new Date('2026-12-20T23:59:59.000Z'),
        },
        name: { contains: 'Jazz', mode: 'insensitive' },
        venue: { contains: 'Hall', mode: 'insensitive' },
        category: { equals: 'concert', mode: 'insensitive' },
        ticketPrice: { gte: 20, lte: 80.5 },
      },
      orderBy: { startsAt: 'asc' },
    });
  });

  it('rejects date ranges with the start after the end before querying', async () => {
    await expect(
      service.searchUpcoming({
        startDate: '2026-12-20T10:00:00.000Z',
        endDate: '2026-12-14T10:00:00.000Z',
      }),
    ).rejects.toThrow(BadRequestException);
    expect(prisma.event.findMany).not.toHaveBeenCalled();
  });

  it('rejects price ranges with the minimum above the maximum before querying', async () => {
    await expect(
      service.searchUpcoming({ minPrice: 100, maxPrice: 20 }),
    ).rejects.toThrow(BadRequestException);
    expect(prisma.event.findMany).not.toHaveBeenCalled();
  });
});
