import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { BookingStatus } from '../generated/prisma/enums';
import { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { BookingsService } from './bookings.service';

describe('BookingsService', () => {
  const userId = 'user-id';
  const eventId = 'event-id';
  const bookingId = 'booking-id';
  const price = new Prisma.Decimal('12.35');
  const startsAt = new Date('2027-01-01T12:00:00.000Z');
  const confirmedBooking = {
    id: bookingId,
    userId,
    eventId,
    ticketCount: 2,
    status: BookingStatus.CONFIRMED,
    event: { startsAt },
  };
  const cancelledBooking = {
    ...confirmedBooking,
    status: BookingStatus.CANCELLED,
    cancelledAt: new Date('2026-12-13T10:00:00.000Z'),
  };
  const transaction = {
    event: {
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      updateMany: jest.fn(),
    },
    booking: {
      create: jest.fn(),
      findUnique: jest.fn(),
      updateMany: jest.fn(),
    },
  };
  const prisma = {
    booking: { findMany: jest.fn() },
    $transaction: jest.fn(),
  };
  let service: BookingsService;

  beforeEach(() => {
    jest.clearAllMocks();
    transaction.event.findFirst.mockResolvedValue({
      startsAt,
      ticketPrice: price,
      seatsAvailable: 5,
    });
    transaction.event.findUnique.mockResolvedValue({ startsAt });
    transaction.event.updateMany.mockResolvedValue({ count: 1 });
    transaction.booking.create.mockResolvedValue({ id: bookingId });
    transaction.booking.findUnique
      .mockResolvedValueOnce(confirmedBooking)
      .mockResolvedValue(cancelledBooking);
    transaction.booking.updateMany.mockResolvedValue({ count: 1 });
    prisma.booking.findMany.mockResolvedValue([]);
    prisma.$transaction.mockImplementation(
      async (callback: (tx: typeof transaction) => unknown) =>
        callback(transaction),
    );
    service = new BookingsService(prisma as unknown as PrismaService);
  });

  describe('findMine', () => {
    it('filters booking history by user and returns event summaries', async () => {
      await service.findMine(userId);

      expect(prisma.booking.findMany).toHaveBeenCalledWith({
        where: { userId },
        orderBy: { bookedAt: 'desc' },
        include: {
          event: {
            select: {
              id: true,
              eventCode: true,
              name: true,
              venue: true,
              category: true,
              startsAt: true,
            },
          },
        },
      });
    });
  });

  describe('book', () => {
    it('updates seats and creates the booking in one transaction at the current price', async () => {
      await service.book(eventId, userId, 2);

      expect(prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), {
        isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
      });
      expect(transaction.event.updateMany).toHaveBeenCalledWith({
        where: {
          id: eventId,
          deletedAt: null,
          startsAt: { gt: expect.any(Date) },
          seatsAvailable: { gte: 2 },
          ticketPrice: price,
        },
        data: { seatsAvailable: { decrement: 2 } },
      });
      expect(transaction.booking.create).toHaveBeenCalledWith({
        data: {
          userId,
          eventId,
          ticketCount: 2,
          ticketPriceAtBooking: price,
          totalPrice: new Prisma.Decimal('24.70'),
          status: BookingStatus.CONFIRMED,
        },
      });
    });

    it('returns not found for missing or soft-deleted events', async () => {
      transaction.event.findFirst.mockResolvedValue(null);

      await expect(service.book(eventId, userId, 1)).rejects.toThrow(
        NotFoundException,
      );
      expect(transaction.event.updateMany).not.toHaveBeenCalled();
      expect(transaction.booking.create).not.toHaveBeenCalled();
    });

    it('rejects events that have already started', async () => {
      transaction.event.findFirst.mockResolvedValue({
        startsAt: new Date(Date.now() - 1),
        ticketPrice: price,
      });

      await expect(service.book(eventId, userId, 1)).rejects.toThrow(
        ConflictException,
      );
      expect(transaction.event.updateMany).not.toHaveBeenCalled();
    });

    it('rejects insufficient seats from the conditional update result', async () => {
      transaction.event.updateMany.mockResolvedValue({ count: 0 });
      transaction.event.findFirst
        .mockResolvedValueOnce({ startsAt, ticketPrice: price })
        .mockResolvedValueOnce({
          startsAt,
          ticketPrice: price,
          seatsAvailable: 1,
        });

      await expect(service.book(eventId, userId, 2)).rejects.toThrow(
        'Not enough seats are available',
      );
      expect(transaction.booking.create).not.toHaveBeenCalled();
    });

    it('rejects a price changed while attempting to book', async () => {
      transaction.event.updateMany.mockResolvedValue({ count: 0 });
      transaction.event.findFirst
        .mockResolvedValueOnce({ startsAt, ticketPrice: price })
        .mockResolvedValueOnce({
          startsAt,
          ticketPrice: new Prisma.Decimal('13.00'),
          seatsAvailable: 5,
        });

      await expect(service.book(eventId, userId, 1)).rejects.toThrow(
        'event price changed',
      );
      expect(transaction.booking.create).not.toHaveBeenCalled();
    });
  });

  describe('cancel', () => {
    it('cancels and restores the recorded ticket count in one transaction', async () => {
      await service.cancel(bookingId, userId);

      expect(transaction.booking.updateMany).toHaveBeenCalledWith({
        where: {
          id: bookingId,
          userId,
          status: BookingStatus.CONFIRMED,
        },
        data: {
          status: BookingStatus.CANCELLED,
          cancelledAt: expect.any(Date),
        },
      });
      expect(transaction.event.updateMany).toHaveBeenCalledWith({
        where: {
          id: eventId,
          startsAt: { gt: expect.any(Date) },
          seatsAvailable: { lte: 2147483645 },
        },
        data: { seatsAvailable: { increment: 2 } },
      });
      expect(transaction.booking.findUnique).toHaveBeenLastCalledWith({
        where: { id: bookingId },
      });
    });

    it('returns not found for an unknown booking', async () => {
      transaction.booking.findUnique.mockReset().mockResolvedValue(null);

      await expect(service.cancel(bookingId, userId)).rejects.toThrow(
        NotFoundException,
      );
      expect(transaction.booking.updateMany).not.toHaveBeenCalled();
    });

    it('forbids cancellation by anyone other than the owner', async () => {
      transaction.booking.findUnique.mockReset().mockResolvedValue({
        ...confirmedBooking,
        userId: 'another-user',
      });

      await expect(service.cancel(bookingId, userId)).rejects.toThrow(
        ForbiddenException,
      );
      expect(transaction.booking.updateMany).not.toHaveBeenCalled();
    });

    it('rejects already-cancelled bookings and events that have started', async () => {
      transaction.booking.findUnique
        .mockReset()
        .mockResolvedValueOnce({
          ...confirmedBooking,
          status: BookingStatus.CANCELLED,
        })
        .mockResolvedValueOnce({
          ...confirmedBooking,
          event: { startsAt: new Date(Date.now() - 1) },
        });

      await expect(service.cancel(bookingId, userId)).rejects.toThrow(
        ConflictException,
      );
      await expect(service.cancel(bookingId, userId)).rejects.toThrow(
        ConflictException,
      );
      expect(transaction.booking.updateMany).not.toHaveBeenCalled();
      expect(transaction.event.updateMany).not.toHaveBeenCalled();
    });

    it('rejects concurrent cancellation after the conditional status update loses', async () => {
      transaction.booking.updateMany.mockResolvedValue({ count: 0 });

      await expect(service.cancel(bookingId, userId)).rejects.toThrow(
        ConflictException,
      );
      expect(transaction.event.updateMany).not.toHaveBeenCalled();
    });

    it('rejects seat restoration overflow so the transaction can roll back', async () => {
      transaction.event.updateMany.mockResolvedValue({ count: 0 });

      await expect(service.cancel(bookingId, userId)).rejects.toThrow(
        'maximum seat count',
      );
      expect(transaction.booking.updateMany).toHaveBeenCalled();
    });
  });
});
