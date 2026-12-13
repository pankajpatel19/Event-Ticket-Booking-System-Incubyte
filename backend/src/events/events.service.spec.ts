import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { EventsService } from './events.service';
import { SearchEventsDto } from './dto/search-events.dto';
import { EventDto } from './dto/event.dto';

describe('EventsService public browsing', () => {
  const prisma = {
    event: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      updateMany: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
  };
  let service: EventsService;

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.event.findMany.mockResolvedValue([]);
    prisma.event.create.mockResolvedValue({ id: 'event-id' });
    prisma.event.update.mockResolvedValue({ id: 'event-id' });
    service = new EventsService(prisma as unknown as PrismaService);
  });

  const eventInput: EventDto = {
    eventCode: 'EVT-1',
    name: 'Jazz Night',
    venue: 'Main Hall',
    category: 'concert',
    startsAt: '2027-03-10T19:30:00.000Z',
    ticketPrice: 25.5,
    seatsAvailable: 20,
  };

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

  it('adds seats using an atomic increment bounded by the database integer limit', async () => {
    const event = { id: 'event-id', seatsAvailable: 25 };
    prisma.event.updateMany.mockResolvedValue({ count: 1 });
    prisma.event.findFirst.mockResolvedValue(event);

    await expect(service.addSeats('event-id', 5)).resolves.toBe(event);

    expect(prisma.event.updateMany).toHaveBeenCalledWith({
      where: {
        id: 'event-id',
        deletedAt: null,
        seatsAvailable: { lte: 2147483642 },
      },
      data: { seatsAvailable: { increment: 5 } },
    });
    expect(prisma.event.findFirst).toHaveBeenCalledWith({
      where: { id: 'event-id', deletedAt: null },
    });
  });

  it('returns not found when the event is missing or deleted', async () => {
    prisma.event.updateMany.mockResolvedValue({ count: 0 });
    prisma.event.findFirst.mockResolvedValue(null);

    await expect(service.addSeats('event-id', 5)).rejects.toThrow(
      NotFoundException,
    );
  });

  it('rejects an increment that exceeds the maximum database seat count', async () => {
    prisma.event.updateMany.mockResolvedValue({ count: 0 });
    prisma.event.findFirst.mockResolvedValue({ id: 'event-id' });

    await expect(service.addSeats('event-id', 5)).rejects.toThrow(
      ConflictException,
    );
  });

  it('creates an event with a parsed timestamp', async () => {
    await service.create(eventInput);

    expect(prisma.event.create).toHaveBeenCalledWith({
      data: { ...eventInput, startsAt: new Date(eventInput.startsAt) },
    });
  });

  it('maps event code uniqueness errors to conflicts', async () => {
    prisma.event.create.mockRejectedValue({ code: 'P2002' });

    await expect(service.create(eventInput)).rejects.toThrow(ConflictException);
  });

  it('updates only active events and maps missing events and duplicate codes', async () => {
    await service.update('event-id', eventInput);
    expect(prisma.event.update).toHaveBeenCalledWith({
      where: { id: 'event-id', deletedAt: null },
      data: { ...eventInput, startsAt: new Date(eventInput.startsAt) },
    });

    prisma.event.update.mockRejectedValueOnce({ code: 'P2025' });
    await expect(service.update('missing-id', eventInput)).rejects.toThrow(
      NotFoundException,
    );

    prisma.event.update.mockRejectedValueOnce({ code: 'P2002' });
    await expect(service.update('event-id', eventInput)).rejects.toThrow(
      ConflictException,
    );
  });

  it('soft-deletes an active event and rejects missing events', async () => {
    prisma.event.updateMany.mockResolvedValue({ count: 1 });
    await expect(service.delete('event-id')).resolves.toBeUndefined();
    expect(prisma.event.updateMany).toHaveBeenCalledWith({
      where: { id: 'event-id', deletedAt: null },
      data: { deletedAt: expect.any(Date) },
    });

    prisma.event.updateMany.mockResolvedValue({ count: 0 });
    await expect(service.delete('missing-id')).rejects.toThrow(
      NotFoundException,
    );
  });

  it('returns not found if an event is deleted before seats are read back', async () => {
    prisma.event.updateMany.mockResolvedValue({ count: 1 });
    prisma.event.findFirst.mockResolvedValue(null);

    await expect(service.addSeats('event-id', 5)).rejects.toThrow(
      NotFoundException,
    );
  });
});
