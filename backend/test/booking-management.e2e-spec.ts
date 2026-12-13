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
  const eventId = '00000000-0000-4000-8000-000000000020';
  const bookingId = '00000000-0000-4000-8000-000000000030';
  const prisma = {
    user: { create: jest.fn(), findUnique: jest.fn() },
    event: { findMany: jest.fn(), findUnique: jest.fn(), findFirst: jest.fn() },
    booking: {
      create: jest.fn(),
      findMany: jest.fn(),
      findFirst: jest.fn(),
      updateMany: jest.fn(),
      findUnique: jest.fn(),
    },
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
    prisma.booking.findMany.mockResolvedValue([]);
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
});
