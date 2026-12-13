import {
  Controller,
  Get,
  INestApplication,
  ValidationPipe,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import { UserRole } from '../src/generated/prisma/enums';
import { hash } from 'bcrypt';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { AuthenticatedUser } from '../src/auth/auth.types';
import { CurrentUser } from '../src/auth/decorators/current-user.decorator';
import { Roles } from '../src/auth/decorators/roles.decorator';
import { PrismaService } from '../src/prisma/prisma.service';
import { getCorsOptions } from '../src/cors.config';

@Controller('test/authorization')
class AuthorizationTestController {
  @Get('me')
  getMe(@CurrentUser() user: AuthenticatedUser) {
    return { id: user.id, role: user.role };
  }

  @Get('admin')
  @Roles(UserRole.ADMIN)
  getAdmin() {
    return { allowed: true };
  }
}

describe('Authentication and authorization (e2e)', () => {
  let app: INestApplication;
  let jwtService: JwtService;
  const configuredOrigin = 'https://tickets.example.com';
  const previousCorsOrigin = process.env.CORS_ORIGIN;
  const prisma = { user: { create: jest.fn(), findUnique: jest.fn() } };

  beforeAll(async () => {
    process.env.CORS_ORIGIN = configuredOrigin;
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
      controllers: [AuthorizationTestController],
    })
      .overrideProvider(PrismaService)
      .useValue(prisma)
      .compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api');
    app.enableCors(getCorsOptions());
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, transform: true }),
    );
    jwtService = moduleFixture.get(JwtService);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
    if (previousCorsOrigin === undefined) delete process.env.CORS_ORIGIN;
    else process.env.CORS_ORIGIN = previousCorsOrigin;
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  async function tokenFor(role: UserRole): Promise<string> {
    return jwtService.signAsync({
      sub: '00000000-0000-4000-8000-000000000010',
      email: 'person@example.com',
      role,
    });
  }

  it('keeps the health route public', async () => {
    await request(app.getHttpServer()).get('/api').expect(200);
  });

  it('allows browser preflight requests from the Vite development origin', async () => {
    await request(app.getHttpServer())
      .options('/api/auth/login')
      .set('Origin', 'http://localhost:5173')
      .set('Access-Control-Request-Method', 'POST')
      .set('Access-Control-Request-Headers', 'content-type')
      .expect(204)
      .expect('access-control-allow-origin', 'http://localhost:5173');
  });

  it('allows browser preflight requests from the configured CORS origin', async () => {
    await request(app.getHttpServer())
      .options('/api/auth/login')
      .set('Origin', configuredOrigin)
      .set('Access-Control-Request-Method', 'POST')
      .set('Access-Control-Request-Headers', 'content-type')
      .expect(204)
      .expect('access-control-allow-origin', configuredOrigin);
  });

  it('does not grant CORS access to unconfigured origins', async () => {
    const response = await request(app.getHttpServer())
      .options('/api/auth/login')
      .set('Origin', 'https://untrusted.example.com')
      .set('Access-Control-Request-Method', 'POST')
      .set('Access-Control-Request-Headers', 'content-type')
      .expect(204);

    expect(response.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('requires a valid bearer token for protected routes', async () => {
    await request(app.getHttpServer())
      .get('/api/test/authorization/me')
      .expect(401);

    await request(app.getHttpServer())
      .get('/api/test/authorization/me')
      .set('Authorization', 'Bearer invalid-token')
      .expect(401);
  });

  it('attaches the authenticated user and enforces admin-only access', async () => {
    const userToken = await tokenFor(UserRole.USER);
    const adminToken = await tokenFor(UserRole.ADMIN);
    prisma.user.findUnique.mockResolvedValue({ role: UserRole.ADMIN });

    await request(app.getHttpServer())
      .get('/api/test/authorization/me')
      .set('Authorization', `Bearer ${userToken}`)
      .expect(200, {
        id: '00000000-0000-4000-8000-000000000010',
        role: 'USER',
      });

    await request(app.getHttpServer())
      .get('/api/test/authorization/admin')
      .set('Authorization', `Bearer ${userToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .get('/api/test/authorization/admin')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200, { allowed: true });
  });

  it('denies admin access when the database role no longer matches the token', async () => {
    const adminToken = await tokenFor(UserRole.ADMIN);
    prisma.user.findUnique.mockResolvedValue({ role: UserRole.USER });

    await request(app.getHttpServer())
      .get('/api/test/authorization/admin')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(403);
  });

  it('accepts the access token returned by login on a protected route', async () => {
    const password = 'correct-horse-1';
    prisma.user.findUnique.mockResolvedValueOnce({
      id: '00000000-0000-4000-8000-000000000010',
      email: 'person@example.com',
      passwordHash: await hash(password, 4),
      role: UserRole.USER,
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
    });

    const loginResponse = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: 'person@example.com', password })
      .expect(200);

    await request(app.getHttpServer())
      .get('/api/test/authorization/me')
      .set('Authorization', `Bearer ${loginResponse.body.accessToken}`)
      .expect(200, {
        id: '00000000-0000-4000-8000-000000000010',
        role: 'USER',
      });
  });
});
