import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { UserRole } from '../src/generated/prisma/enums';
import { compare, hash } from 'bcrypt';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

describe('Auth registration (e2e)', () => {
  let app: INestApplication;
  const prisma = {
    user: {
      create: jest.fn(),
      findUnique: jest.fn(),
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

  beforeEach(() => {
    prisma.user.create.mockReset();
    prisma.user.findUnique.mockReset();
    prisma.user.create.mockImplementation(
      async ({ data }: { data: { email: string; passwordHash: string } }) => ({
        id: '00000000-0000-4000-8000-000000000010',
        email: data.email,
        role: UserRole.USER,
        createdAt: new Date('2026-01-01T00:00:00.000Z'),
      }),
    );
  });

  afterAll(async () => {
    await app.close();
  });

  it('registers a user, hashes the password, and omits the hash from the response', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({ email: 'Person@Example.com', password: 'correct-horse-1' })
      .expect(201);

    expect(response.body).toEqual({
      id: '00000000-0000-4000-8000-000000000010',
      email: 'person@example.com',
      role: 'USER',
      createdAt: '2026-01-01T00:00:00.000Z',
    });
    const savedUser = prisma.user.create.mock.calls[0][0].data;
    expect(savedUser.passwordHash).not.toBe('correct-horse-1');
    expect(await compare('correct-horse-1', savedUser.passwordHash)).toBe(true);
  });

  it('rejects invalid registration data before writing a user', async () => {
    await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({ email: 'not-an-email', password: 'short' })
      .expect(400);

    expect(prisma.user.create).not.toHaveBeenCalled();
  });

  it('rejects duplicate email addresses with a conflict response', async () => {
    prisma.user.create.mockRejectedValueOnce({
      code: 'P2002',
      meta: { target: ['email'] },
    });

    await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({ email: 'person@example.com', password: 'correct-horse-1' })
      .expect(409);
  });

  it('does not allow public registration to assign an admin role', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({
        email: 'person@example.com',
        password: 'correct-horse-1',
        role: UserRole.ADMIN,
      })
      .expect(201);

    expect(response.body.role).toBe(UserRole.USER);
    expect(prisma.user.create.mock.calls[0][0].data).not.toHaveProperty('role');
  });

  it('returns a bearer JWT for valid login credentials', async () => {
    const password = 'correct-horse-1';
    const passwordHash = await hash(password, 4);
    prisma.user.findUnique.mockResolvedValueOnce({
      id: '00000000-0000-4000-8000-000000000010',
      email: 'person@example.com',
      passwordHash,
      role: UserRole.USER,
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
      updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    });

    const response = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: 'person@example.com', password })
      .expect(200);

    expect(response.body.tokenType).toBe('Bearer');
    expect(typeof response.body.accessToken).toBe('string');
    expect(response.body.accessToken.length).toBeGreaterThan(20);
    expect(response.body.user).toEqual({
      id: '00000000-0000-4000-8000-000000000010',
      email: 'person@example.com',
      role: 'USER',
      createdAt: '2026-01-01T00:00:00.000Z',
    });
    expect(response.body.user).not.toHaveProperty('passwordHash');
  });

  it('rejects invalid credentials without distinguishing unknown accounts', async () => {
    prisma.user.findUnique.mockResolvedValueOnce(null);

    await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: 'missing@example.com', password: 'correct-horse-1' })
      .expect(401);
  });
});
