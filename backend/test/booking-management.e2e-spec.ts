import { INestApplication, ValidationPipe } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { BookingStatus } from '../src/generated/prisma/enums';
import { PrismaService } from '../src/prisma/prisma.service';

describe('Booking history and cancellation API (e2e)', () => {
  let app: INestApplication;
  let jwtService: JwtService;
  const userId = '00000000-0000-4000-8000-000000000010';
  const otherUserId = '00000000-0000-4000-8000-000000000011';
  const eventId = '00000000-0000-4000-8000-000000000020';
  const bookingId = '00000000-0000-4000-8000-000000000030';
  let bookingStatus: BookingStatus;
  let availableSeats: number;
  let eventStartsAt: Date;
  let bookingOwnerId: string;
  const prisma = {
    user: { create: jest.fn(), findUnique: jest.fn() },
    event: { findMany: jest.fn(), findUnique: jest.fn(), findFirst: jest.fn() },
    booking: {
      create: jest.fn(),
      findMany: jest.fn(),
      findUnique: jest.fn(),
      updateMany: jest.fn(),
    },
    $transaction: jest.fn(),
  };
  const transaction = {
    booking: {
      findUnique: jest.fn(),
      updateMany: jest.fn(),
    },
    event: { findUnique: jest.fn(), updateMany: jest.fn() },
  };

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue(prisma)
      .compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, transform: true }),
    );
    jwtService = moduleFixture.get(JwtService);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.booking.findMany.mockResolvedValue([]);
    bookingStatus = BookingStatus.CONFIRMED;
    availableSeats = 0;
    eventStartsAt = new Date(Date.now() + 60_000);
    bookingOwnerId = userId;
    transaction.event.findUnique.mockResolvedValue({
      startsAt: eventStartsAt,
    });
    transaction.booking.findUnique.mockImplementation(async () => ({
      id: bookingId,
      userId: bookingOwnerId,
      eventId,
      ticketCount: 2,
      status: bookingStatus,
      event: { startsAt: eventStartsAt },
    }));
    transaction.booking.updateMany.mockImplementation(
      async ({ where, data }) => {
        if (bookingStatus !== where.status || bookingOwnerId !== where.userId) {
          return { count: 0 };
        }
        bookingStatus = data.status;
        return { count: 1 };
      },
    );
    transaction.event.updateMany.mockImplementation(async ({ data }) => {
      availableSeats += data.seatsAvailable.increment;
      return { count: 1 };
    });
    prisma.$transaction.mockImplementation(async (callback) => {
      const originalStatus = bookingStatus;
      const originalSeats = availableSeats;
      try {
        return await callback(transaction);
      } catch (error) {
        bookingStatus = originalStatus;
        availableSeats = originalSeats;
        throw error;
      }
    });
  });

  async function token(sub = userId): Promise<string> {
    return jwtService.signAsync({
      sub,
      email: 'user@example.com',
      role: 'USER',
    });
  }

  it('requires authentication to view booking history', async () => {
    await request(app.getHttpServer()).get('/api/bookings/me').expect(401);
    expect(prisma.booking.findMany).not.toHaveBeenCalled();
  });

  it('returns only the logged-in user’s bookings', async () => {
    const accessToken = await token();
    const bookings = [
      {
        id: bookingId,
        userId,
        eventId,
        ticketCount: 2,
        status: BookingStatus.CONFIRMED,
        bookedAt: new Date('2026-12-13T10:00:00.000Z'),
        event: { id: eventId, eventCode: 'EVT-20', name: 'Jazz Night' },
      },
    ];
    prisma.booking.findMany.mockResolvedValue(bookings);

    await request(app.getHttpServer())
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200, [
        {
          ...bookings[0],
          bookedAt: bookings[0].bookedAt.toISOString(),
        },
      ]);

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

  it('returns an empty list when the logged-in user has no bookings', async () => {
    const accessToken = await token();

    await request(app.getHttpServer())
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200, []);

    expect(prisma.booking.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId } }),
    );
  });

  it('requires authentication before cancelling a booking', async () => {
    await request(app.getHttpServer())
      .post(`/api/bookings/${bookingId}/cancel`)
      .expect(401);

    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('cancels an owned confirmed booking and restores its tickets atomically', async () => {
    const accessToken = await token();
    transaction.booking.findUnique.mockImplementation(async () => ({
      id: bookingId,
      userId,
      eventId,
      ticketCount: 2,
      status: bookingStatus,
      event: { startsAt: eventStartsAt },
    }));

    await request(app.getHttpServer())
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);

    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(transaction.booking.findUnique).toHaveBeenCalledWith({
      where: { id: bookingId },
      select: {
        id: true,
        userId: true,
        eventId: true,
        ticketCount: true,
        status: true,
        event: { select: { startsAt: true } },
      },
    });
    expect(transaction.booking.updateMany).toHaveBeenCalledWith({
      where: { id: bookingId, userId, status: BookingStatus.CONFIRMED },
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
    expect(bookingStatus).toBe(BookingStatus.CANCELLED);
    expect(availableSeats).toBe(2);
  });

  it('prevents a user from cancelling another user’s booking', async () => {
    const accessToken = await token();
    bookingOwnerId = otherUserId;

    await request(app.getHttpServer())
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(403);

    expect(transaction.booking.updateMany).not.toHaveBeenCalled();
    expect(transaction.event.updateMany).not.toHaveBeenCalled();
  });

  it('prevents cancelling an already-cancelled booking', async () => {
    const accessToken = await token();
    bookingStatus = BookingStatus.CANCELLED;

    await request(app.getHttpServer())
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(409);

    expect(transaction.booking.updateMany).not.toHaveBeenCalled();
    expect(transaction.event.updateMany).not.toHaveBeenCalled();
  });

  it('prevents cancelling a booking after its event starts', async () => {
    const accessToken = await token();
    eventStartsAt = new Date(Date.now() - 1);

    await request(app.getHttpServer())
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(409);

    expect(transaction.booking.updateMany).not.toHaveBeenCalled();
    expect(transaction.event.updateMany).not.toHaveBeenCalled();
  });

  it('allows only one of two concurrent cancellation requests to restore seats', async () => {
    const accessToken = await token();

    const attempts = await Promise.all([
      request(app.getHttpServer())
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${accessToken}`),
      request(app.getHttpServer())
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${accessToken}`),
    ]);

    expect(attempts.map(({ status }) => status).sort()).toEqual([200, 409]);
    expect(bookingStatus).toBe(BookingStatus.CANCELLED);
    expect(availableSeats).toBe(2);
    expect(transaction.event.updateMany).toHaveBeenCalledTimes(1);
  });

  it('rolls back the booking cancellation if restoring seats fails', async () => {
    const accessToken = await token();
    transaction.event.updateMany.mockResolvedValue({ count: 0 });

    await request(app.getHttpServer())
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(409);

    expect(bookingStatus).toBe(BookingStatus.CONFIRMED);
    expect(availableSeats).toBe(0);
  });

  it('returns not found for an unknown booking and rejects malformed booking ids', async () => {
    const accessToken = await token();
    transaction.booking.findUnique.mockResolvedValue(null);

    await request(app.getHttpServer())
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(404);

    await request(app.getHttpServer())
      .post('/api/bookings/not-a-uuid/cancel')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(400);
  });
});
