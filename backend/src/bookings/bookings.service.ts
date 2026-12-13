import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { BookingStatus } from '../generated/prisma/enums';
import { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class BookingsService {
  constructor(private readonly prisma: PrismaService) {}

  findMine(userId: string) {
    return this.prisma.booking.findMany({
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
  }

  book(eventId: string, userId: string, tickets: number) {
    return this.prisma.$transaction(
      async (transaction) => {
        const event = await transaction.event.findFirst({
          where: { id: eventId, deletedAt: null },
          select: { startsAt: true, ticketPrice: true },
        });
        if (!event) {
          throw new NotFoundException('Event not found');
        }
        if (event.startsAt <= new Date()) {
          throw new ConflictException('The event has already started');
        }

        const seatUpdate = await transaction.event.updateMany({
          where: {
            id: eventId,
            deletedAt: null,
            startsAt: { gt: new Date() },
            seatsAvailable: { gte: tickets },
            ticketPrice: event.ticketPrice,
          },
          data: { seatsAvailable: { decrement: tickets } },
        });

        if (seatUpdate.count !== 1) {
          const currentEvent = await transaction.event.findFirst({
            where: { id: eventId, deletedAt: null },
            select: { startsAt: true, ticketPrice: true, seatsAvailable: true },
          });
          if (!currentEvent) {
            throw new NotFoundException('Event not found');
          }
          if (currentEvent.startsAt <= new Date()) {
            throw new ConflictException('The event has already started');
          }
          if (!currentEvent.ticketPrice.equals(event.ticketPrice)) {
            throw new ConflictException(
              'The event price changed while booking; please retry',
            );
          }
          if (currentEvent.seatsAvailable < tickets) {
            throw new ConflictException('Not enough seats are available');
          }
          throw new ConflictException(
            'The event changed while booking; please retry',
          );
        }

        const totalPrice = event.ticketPrice.mul(tickets);
        return transaction.booking.create({
          data: {
            userId,
            eventId,
            ticketCount: tickets,
            ticketPriceAtBooking: event.ticketPrice,
            totalPrice,
            status: BookingStatus.CONFIRMED,
          },
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted },
    );
  }
}
