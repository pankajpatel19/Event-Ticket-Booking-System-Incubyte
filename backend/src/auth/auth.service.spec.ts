import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { UserRole } from '../generated/prisma/enums';
import { compare, hash } from 'bcrypt';
import { PrismaService } from '../prisma/prisma.service';
import { AuthService } from './auth.service';

jest.mock('bcrypt', () => ({ hash: jest.fn(), compare: jest.fn() }));

describe('AuthService', () => {
  const createdAt = new Date('2026-01-01T00:00:00.000Z');
  const prisma = {
    user: {
      create: jest.fn(),
      findUnique: jest.fn(),
    },
  };
  const jwtServiceMock = { signAsync: jest.fn() };
  const jwtService = jwtServiceMock as unknown as JwtService;
  let authService: AuthService;

  beforeEach(() => {
    jest.clearAllMocks();
    authService = new AuthService(
      prisma as unknown as PrismaService,
      jwtService,
    );
    (hash as jest.MockedFunction<typeof hash>).mockResolvedValue('bcrypt-hash');
    (compare as jest.MockedFunction<typeof compare>).mockResolvedValue(true);
    jwtServiceMock.signAsync.mockResolvedValue('signed-access-token');
    prisma.user.create.mockResolvedValue({
      id: '00000000-0000-4000-8000-000000000010',
      email: 'person@example.com',
      role: UserRole.USER,
      createdAt,
    });
  });

  describe('registration', () => {
    it('normalizes email, stores a bcrypt hash, and returns a safe user', async () => {
      const result = await authService.register({
        email: ' Person@Example.com ',
        password: 'correct-horse-1',
      });

      expect(hash).toHaveBeenCalledWith('correct-horse-1', 12);
      expect(prisma.user.create).toHaveBeenCalledWith({
        data: { email: 'person@example.com', passwordHash: 'bcrypt-hash' },
        select: { id: true, email: true, role: true, createdAt: true },
      });
      expect(result).toEqual({
        id: '00000000-0000-4000-8000-000000000010',
        email: 'person@example.com',
        role: UserRole.USER,
        createdAt,
      });
      expect(result).not.toHaveProperty('passwordHash');
    });

    it("rejects passwords that exceed bcrypt's 72-byte input limit", async () => {
      await expect(
        authService.register({
          email: 'person@example.com',
          password: '\u{1F600}'.repeat(19),
        }),
      ).rejects.toThrow('Password must not exceed 72 UTF-8 bytes');
      expect(prisma.user.create).not.toHaveBeenCalled();
    });

    it('maps an existing email to a conflict response', async () => {
      prisma.user.create.mockRejectedValue({
        code: 'P2002',
        meta: { target: ['email'] },
      });

      await expect(
        authService.register({
          email: 'person@example.com',
          password: 'correct-horse-1',
        }),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('rejects insecure bcrypt rounds outside the test environment', async () => {
      const previousNodeEnv = process.env.NODE_ENV;
      const previousRounds = process.env.BCRYPT_ROUNDS;
      process.env.NODE_ENV = 'production';
      process.env.BCRYPT_ROUNDS = '4';

      try {
        await expect(
          authService.register({
            email: 'person@example.com',
            password: 'correct-horse-1',
          }),
        ).rejects.toThrow('BCRYPT_ROUNDS');
        expect(hash).not.toHaveBeenCalled();
        expect(prisma.user.create).not.toHaveBeenCalled();
      } finally {
        if (previousNodeEnv === undefined) delete process.env.NODE_ENV;
        else process.env.NODE_ENV = previousNodeEnv;
        if (previousRounds === undefined) delete process.env.BCRYPT_ROUNDS;
        else process.env.BCRYPT_ROUNDS = previousRounds;
      }
    });
  });

  describe('login', () => {
    it('validates credentials and signs a token with the user identity and role', async () => {
      prisma.user.findUnique.mockResolvedValue({
        id: '00000000-0000-4000-8000-000000000010',
        email: 'person@example.com',
        passwordHash: 'bcrypt-hash',
        role: UserRole.USER,
        createdAt,
        updatedAt: createdAt,
      });

      const result = await authService.login({
        email: 'PERSON@example.com',
        password: 'correct-horse-1',
      });

      expect(prisma.user.findUnique).toHaveBeenCalledWith({
        where: { email: 'person@example.com' },
        select: {
          id: true,
          email: true,
          passwordHash: true,
          role: true,
          createdAt: true,
        },
      });
      expect(compare).toHaveBeenCalledWith('correct-horse-1', 'bcrypt-hash');
      expect(jwtServiceMock.signAsync).toHaveBeenCalledWith({
        sub: '00000000-0000-4000-8000-000000000010',
        email: 'person@example.com',
        role: UserRole.USER,
      });
      expect(result).toEqual({
        accessToken: 'signed-access-token',
        tokenType: 'Bearer',
        user: {
          id: '00000000-0000-4000-8000-000000000010',
          email: 'person@example.com',
          role: UserRole.USER,
          createdAt,
        },
      });
      expect(result.user).not.toHaveProperty('passwordHash');
    });

    it('uses the same invalid-credentials error for unknown email and wrong password', async () => {
      prisma.user.findUnique.mockResolvedValueOnce(null).mockResolvedValueOnce({
        id: '00000000-0000-4000-8000-000000000010',
        email: 'person@example.com',
        passwordHash: 'bcrypt-hash',
        role: UserRole.USER,
        createdAt,
        updatedAt: createdAt,
      });
      (compare as jest.MockedFunction<typeof compare>).mockResolvedValue(false);

      const unknownEmail = authService.login({
        email: 'missing@example.com',
        password: 'correct-horse-1',
      });
      const wrongPassword = authService.login({
        email: 'person@example.com',
        password: 'wrong-password',
      });

      await expect(unknownEmail).rejects.toBeInstanceOf(UnauthorizedException);
      await expect(wrongPassword).rejects.toBeInstanceOf(UnauthorizedException);
      await expect(unknownEmail).rejects.toThrow('Invalid email or password');
      await expect(wrongPassword).rejects.toThrow('Invalid email or password');
      expect(jwtServiceMock.signAsync).not.toHaveBeenCalled();
    });
  });
});
