import { INestApplication, ValidationPipe } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { BookingStatus } from '../src/generated/prisma/enums';
import { Prisma } from '../src/generated/prisma/client';
import { PrismaService } from '../src/prisma/prisma.service';

describe('Ticket booking API (e2e)', () => {
  let app: INestApplication;
  let jwtService: JwtService;
  const userId = '00000000-0000-4000-8000-000000000010';
  const eventId = '00000000-0000-4000-8000-000000000020';
  const price = new Prisma.Decimal('10.50');
  const transaction = {
    event: { findFirst: jest.fn(), updateMany: jest.fn() },
    booking: { create: jest.fn() },
  };
  const prisma = {
    user: { create: jest.fn(), findUnique: jest.fn() },
    event: { findMany: jest.fn(), findUnique: jest.fn(), findFirst: jest.fn() },
    booking: { create: jest.fn() },
    $transaction: jest.fn(),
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
    transaction.event.findFirst.mockResolvedValue({
      id: eventId,
      startsAt: new Date(Date.now() + 60_000),
      ticketPrice: price,
      seatsAvailable: 5,
    });
    transaction.event.updateMany.mockResolvedValue({ count: 1 });
    transaction.booking.create.mockImplementation(async ({ data }) => ({
      id: '00000000-0000-4000-8000-000000000030',
      ...data,
      status: BookingStatus.CONFIRMED,
      bookedAt: new Date('2026-12-13T10:00:00.000Z'),
      cancelledAt: null,
    }));
    prisma.$transaction.mockImplementation(async (callback) =>
      callback(transaction),
    );
  });

  async function token(): Promise<string> {
    return jwtService.signAsync({
      sub: userId,
      email: 'user@example.com',
      role: 'USER',
    });
  }

  it('requires authentication before starting a booking transaction', async () => {
    await request(app.getHttpServer())
      .post(`/api/events/${eventId}/book`)
      .send({ tickets: 2 })
      .expect(401);

    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('books tickets, atomically decrements seats, and records the current price total', async () => {
    const accessToken = await token();

    const response = await request(app.getHttpServer())
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ tickets: 2 })
      .expect(201);

    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(transaction.event.findFirst).toHaveBeenCalledWith({
      where: { id: eventId, deletedAt: null },
      select: { startsAt: true, ticketPrice: true },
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
        totalPrice: new Prisma.Decimal('21.00'),
        status: BookingStatus.CONFIRMED,
      },
    });
    expect(response.body).toMatchObject({
      userId,
      eventId,
      ticketCount: 2,
      ticketPriceAtBooking: price.toString(),
      totalPrice: new Prisma.Decimal('21.00').toString(),
      status: BookingStatus.CONFIRMED,
    });
  });

  it.each([
    ['zero', 0],
    ['a negative count', -1],
    ['a fractional count', 1.5],
    ['a non-numeric count', 'two'],
    ['a null count', null],
  ])(
    'rejects %s tickets before opening a transaction',
    async (_name, tickets) => {
      const accessToken = await token();

      await request(app.getHttpServer())
        .post(`/api/events/${eventId}/book`)
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ tickets })
        .expect(400);

      expect(prisma.$transaction).not.toHaveBeenCalled();
    },
  );

  it('rejects a booking when the event has already started', async () => {
    const accessToken = await token();
    transaction.event.findFirst.mockResolvedValue({
      id: eventId,
      startsAt: new Date(Date.now() - 1),
      ticketPrice: price,
      seatsAvailable: 5,
    });

    await request(app.getHttpServer())
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ tickets: 1 })
      .expect(409);

    expect(transaction.event.updateMany).not.toHaveBeenCalled();
    expect(transaction.booking.create).not.toHaveBeenCalled();
  });

  it('rejects insufficient and sold-out seats without creating a booking', async () => {
    const accessToken = await token();
    transaction.event.updateMany.mockResolvedValue({ count: 0 });

    await request(app.getHttpServer())
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ tickets: 6 })
      .expect(409);

    transaction.event.findFirst.mockResolvedValueOnce({
      id: eventId,
      startsAt: new Date(Date.now() + 60_000),
      ticketPrice: price,
      seatsAvailable: 0,
    });

    await request(app.getHttpServer())
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ tickets: 1 })
      .expect(409);

    expect(transaction.booking.create).not.toHaveBeenCalled();
  });

  it('returns not found when the event does not exist or has been deleted', async () => {
    const accessToken = await token();
    transaction.event.findFirst.mockResolvedValue(null);

    await request(app.getHttpServer())
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ tickets: 1 })
      .expect(404);

    expect(transaction.event.updateMany).not.toHaveBeenCalled();
    expect(transaction.booking.create).not.toHaveBeenCalled();
  });

  it('allows only one of two concurrent requests for the final seat', async () => {
    const accessToken = await token();
    let seatsAvailable = 1;
    transaction.event.findFirst.mockResolvedValue({
      id: eventId,
      startsAt: new Date(Date.now() + 60_000),
      ticketPrice: price,
      seatsAvailable,
    });
    transaction.event.updateMany.mockImplementation(async ({ where, data }) => {
      if (seatsAvailable < where.seatsAvailable.gte) return { count: 0 };
      seatsAvailable -= data.seatsAvailable.decrement;
      return { count: 1 };
    });

    const attempts = await Promise.all([
      request(app.getHttpServer())
        .post(`/api/events/${eventId}/book`)
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ tickets: 1 }),
      request(app.getHttpServer())
        .post(`/api/events/${eventId}/book`)
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ tickets: 1 }),
    ]);

    expect(attempts.map(({ status }) => status).sort()).toEqual([201, 409]);
    expect(seatsAvailable).toBe(0);
    expect(transaction.booking.create).toHaveBeenCalledTimes(1);
  });
});
