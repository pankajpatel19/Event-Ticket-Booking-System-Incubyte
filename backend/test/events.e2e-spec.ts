import { INestApplication, ValidationPipe } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { UserRole } from '../src/generated/prisma/enums';
import { PrismaService } from '../src/prisma/prisma.service';

describe('Public events API (e2e)', () => {
  let app: INestApplication;
  let jwtService: JwtService;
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
    jwtService = moduleFixture.get(JwtService);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.event.findMany.mockResolvedValue([]);
  });

  async function tokenFor(role: UserRole): Promise<string> {
    return jwtService.signAsync({
      sub: '00000000-0000-4000-8000-000000000040',
      email: 'admin@example.com',
      role,
    });
  }

  const eventInput = {
    eventCode: 'EVT-001',
    name: 'Jazz Night',
    venue: 'Main Hall',
    category: 'concert',
    startsAt: '2027-03-10T19:30:00.000Z',
    ticketPrice: 50,
    seatsAvailable: 20,
  };

  const eventRecord = {
    id: '00000000-0000-4000-8000-000000000001',
    ...eventInput,
    startsAt: new Date(eventInput.startsAt),
    ticketPrice: 50,
    deletedAt: null,
    createdAt: new Date('2026-12-01T00:00:00.000Z'),
    updatedAt: new Date('2026-12-01T00:00:00.000Z'),
  };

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

  it('allows only an admin to create an event and returns the created event', async () => {
    const adminToken = await tokenFor(UserRole.ADMIN);
    const userToken = await tokenFor(UserRole.USER);
    prisma.user.findUnique.mockResolvedValue({ role: UserRole.ADMIN });
    prisma.event.create.mockResolvedValue(eventRecord);

    await request(app.getHttpServer())
      .post('/api/events')
      .send(eventInput)
      .expect(401);

    await request(app.getHttpServer())
      .post('/api/events')
      .set('Authorization', `Bearer ${userToken}`)
      .send(eventInput)
      .expect(403);

    await request(app.getHttpServer())
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(eventInput)
      .expect(201, {
        ...eventRecord,
        startsAt: eventRecord.startsAt.toISOString(),
        createdAt: eventRecord.createdAt.toISOString(),
        updatedAt: eventRecord.updatedAt.toISOString(),
      });

    expect(prisma.event.create).toHaveBeenCalledWith({
      data: { ...eventInput, startsAt: new Date(eventInput.startsAt) },
    });
  });

  it.each([
    ['a negative ticket price', { ticketPrice: -1 }],
    ['a price with more than two decimals', { ticketPrice: 1.234 }],
    ['a null ticket price', { ticketPrice: null }],
    ['a blank ticket price', { ticketPrice: '   ' }],
    ['a negative seat count', { seatsAvailable: -1 }],
    ['a null seat count', { seatsAvailable: null }],
    ['an invalid event date', { startsAt: 'not-a-date' }],
    ['a blank event code', { eventCode: '   ' }],
  ])('rejects event creation with %s', async (_description, override) => {
    const adminToken = await tokenFor(UserRole.ADMIN);

    await request(app.getHttpServer())
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ ...eventInput, ...override })
      .expect(400);

    expect(prisma.event.create).not.toHaveBeenCalled();
  });

  it('returns a conflict when an event code is already in use', async () => {
    const adminToken = await tokenFor(UserRole.ADMIN);
    prisma.user.findUnique.mockResolvedValue({ role: UserRole.ADMIN });
    prisma.event.create.mockRejectedValue({ code: 'P2002' });

    const response = await request(app.getHttpServer())
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(eventInput)
      .expect(409);

    expect(response.body.message).toContain('event code');
  });

  it('allows only an admin to update an event', async () => {
    const adminToken = await tokenFor(UserRole.ADMIN);
    const userToken = await tokenFor(UserRole.USER);
    prisma.user.findUnique.mockResolvedValue({ role: UserRole.ADMIN });
    prisma.event.update.mockResolvedValue(eventRecord);

    await request(app.getHttpServer())
      .put('/api/events/00000000-0000-4000-8000-000000000001')
      .set('Authorization', `Bearer ${userToken}`)
      .send(eventInput)
      .expect(403);

    await request(app.getHttpServer())
      .put('/api/events/00000000-0000-4000-8000-000000000001')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(eventInput)
      .expect(200);

    expect(prisma.event.update).toHaveBeenCalledWith({
      where: {
        id: '00000000-0000-4000-8000-000000000001',
        deletedAt: null,
      },
      data: { ...eventInput, startsAt: new Date(eventInput.startsAt) },
    });
  });

  it('returns not found when updating an unknown or deleted event', async () => {
    const adminToken = await tokenFor(UserRole.ADMIN);
    prisma.user.findUnique.mockResolvedValue({ role: UserRole.ADMIN });
    prisma.event.update.mockRejectedValue({ code: 'P2025' });

    await request(app.getHttpServer())
      .put('/api/events/00000000-0000-4000-8000-000000000001')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(eventInput)
      .expect(404);
  });

  it('returns a conflict when updating to another event code', async () => {
    const adminToken = await tokenFor(UserRole.ADMIN);
    prisma.user.findUnique.mockResolvedValue({ role: UserRole.ADMIN });
    prisma.event.update.mockRejectedValue({ code: 'P2002' });

    await request(app.getHttpServer())
      .put('/api/events/00000000-0000-4000-8000-000000000001')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(eventInput)
      .expect(409);
  });

  it('rejects malformed event ids before querying the database', async () => {
    const adminToken = await tokenFor(UserRole.ADMIN);
    prisma.user.findUnique.mockResolvedValue({ role: UserRole.ADMIN });

    await request(app.getHttpServer())
      .put('/api/events/not-a-uuid')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(eventInput)
      .expect(400);

    expect(prisma.event.update).not.toHaveBeenCalled();
  });

  it('allows only an admin to delete an event and soft-deletes it', async () => {
    const adminToken = await tokenFor(UserRole.ADMIN);
    const userToken = await tokenFor(UserRole.USER);
    prisma.user.findUnique.mockResolvedValue({ role: UserRole.ADMIN });
    prisma.event.updateMany.mockResolvedValue({ count: 1 });

    await request(app.getHttpServer())
      .delete('/api/events/00000000-0000-4000-8000-000000000001')
      .set('Authorization', `Bearer ${userToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .delete('/api/events/00000000-0000-4000-8000-000000000001')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(204);

    expect(prisma.event.updateMany).toHaveBeenCalledWith({
      where: {
        id: '00000000-0000-4000-8000-000000000001',
        deletedAt: null,
      },
      data: { deletedAt: expect.any(Date) },
    });
  });

  it('returns not found when deleting an unknown or already deleted event', async () => {
    const adminToken = await tokenFor(UserRole.ADMIN);
    prisma.user.findUnique.mockResolvedValue({ role: UserRole.ADMIN });
    prisma.event.updateMany.mockResolvedValue({ count: 0 });

    await request(app.getHttpServer())
      .delete('/api/events/00000000-0000-4000-8000-000000000001')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(404);
  });

  it('allows only an admin to add seats and returns the updated event', async () => {
    const adminToken = await tokenFor(UserRole.ADMIN);
    const userToken = await tokenFor(UserRole.USER);
    prisma.user.findUnique.mockResolvedValue({ role: UserRole.ADMIN });
    prisma.event.updateMany.mockResolvedValue({ count: 1 });
    prisma.event.findFirst.mockResolvedValue({
      ...eventRecord,
      seatsAvailable: 25,
    });

    await request(app.getHttpServer())
      .post('/api/events/00000000-0000-4000-8000-000000000001/add-seats')
      .send({ seats: 5 })
      .expect(401);

    await request(app.getHttpServer())
      .post('/api/events/00000000-0000-4000-8000-000000000001/add-seats')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ seats: 5 })
      .expect(403);

    await request(app.getHttpServer())
      .post('/api/events/00000000-0000-4000-8000-000000000001/add-seats')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ seats: 5 })
      .expect(200, {
        ...eventRecord,
        startsAt: eventRecord.startsAt.toISOString(),
        createdAt: eventRecord.createdAt.toISOString(),
        updatedAt: eventRecord.updatedAt.toISOString(),
        seatsAvailable: 25,
      });

    expect(prisma.event.updateMany).toHaveBeenCalledWith({
      where: {
        id: '00000000-0000-4000-8000-000000000001',
        deletedAt: null,
        seatsAvailable: { lte: 2147483642 },
      },
      data: { seatsAvailable: { increment: 5 } },
    });
    expect(prisma.event.findFirst).toHaveBeenCalledWith({
      where: {
        id: '00000000-0000-4000-8000-000000000001',
        deletedAt: null,
      },
    });
  });

  it.each([
    ['zero', 0],
    ['a negative count', -1],
    ['a fractional count', 1.5],
    ['a count above the database integer limit', 2147483648],
    ['a non-numeric count', 'many'],
    ['a null count', null],
  ])('rejects adding seats with %s', async (_description, seats) => {
    const adminToken = await tokenFor(UserRole.ADMIN);

    await request(app.getHttpServer())
      .post('/api/events/00000000-0000-4000-8000-000000000001/add-seats')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ seats })
      .expect(400);

    expect(prisma.event.updateMany).not.toHaveBeenCalled();
  });

  it('returns not found when adding seats to an unknown or deleted event', async () => {
    const adminToken = await tokenFor(UserRole.ADMIN);
    prisma.user.findUnique.mockResolvedValue({ role: UserRole.ADMIN });
    prisma.event.updateMany.mockResolvedValue({ count: 0 });
    prisma.event.findFirst.mockResolvedValue(null);

    await request(app.getHttpServer())
      .post('/api/events/00000000-0000-4000-8000-000000000001/add-seats')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ seats: 5 })
      .expect(404);
  });

  it('rejects an atomic seat increment that would overflow the database integer', async () => {
    const adminToken = await tokenFor(UserRole.ADMIN);
    prisma.user.findUnique.mockResolvedValue({ role: UserRole.ADMIN });
    prisma.event.updateMany.mockResolvedValue({ count: 0 });
    prisma.event.findFirst.mockResolvedValue({ ...eventRecord });

    await request(app.getHttpServer())
      .post('/api/events/00000000-0000-4000-8000-000000000001/add-seats')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ seats: 5 })
      .expect(409);
  });
});
