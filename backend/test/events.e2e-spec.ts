import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

describe('Public events API (e2e)', () => {
  let app: INestApplication;
  const prisma = {
    user: { create: jest.fn(), findUnique: jest.fn() },
    event: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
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
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.event.findMany.mockResolvedValue([]);
  });

  it('lists upcoming events publicly in start-time order', async () => {
    await request(app.getHttpServer()).get('/api/events').expect(200, []);

    expect(prisma.event.findMany).toHaveBeenCalledWith({
      where: {
        deletedAt: null,
        startsAt: { gt: expect.any(Date) },
      },
      orderBy: { startsAt: 'asc' },
    });
  });

  it('searches upcoming events using the supported text, date, and price filters', async () => {
    await request(app.getHttpServer())
      .get('/api/events/search')
      .query({
        name: 'Jazz',
        venue: 'Hall',
        category: 'concert',
        startDate: '2026-12-14T10:00:00.000Z',
        endDate: '2026-12-20T23:59:59.000Z',
        minPrice: '20',
        maxPrice: '80.50',
      })
      .expect(200, []);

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

  it.each([
    ['an invalid date filter', { startDate: 'next-week' }],
    [
      'an inverted date range',
      { startDate: '2026-12-20', endDate: '2026-12-14' },
    ],
    ['an inverted price range', { minPrice: '90', maxPrice: '20' }],
    ['a negative minimum price', { minPrice: '-1' }],
    ['a non-numeric maximum price', { maxPrice: 'expensive' }],
  ])('rejects %s', async (_description, query) => {
    await request(app.getHttpServer())
      .get('/api/events/search')
      .query(query)
      .expect(400);
    expect(prisma.event.findMany).not.toHaveBeenCalled();
  });
});
