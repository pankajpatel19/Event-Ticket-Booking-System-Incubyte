import { ConflictException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { UserRole } from '@prisma/client';
import { hash } from 'bcrypt';
import { PrismaService } from '../prisma/prisma.service';
import { AuthService } from './auth.service';

jest.mock('bcrypt', () => ({ hash: jest.fn(), compare: jest.fn() }));

describe('AuthService registration', () => {
  const createdAt = new Date('2026-01-01T00:00:00.000Z');
  const prisma = {
    user: {
      create: jest.fn(),
    },
  };
  const jwtService = {} as JwtService;
  let authService: AuthService;

  beforeEach(() => {
    jest.clearAllMocks();
    authService = new AuthService(
      prisma as unknown as PrismaService,
      jwtService,
    );
    (hash as jest.MockedFunction<typeof hash>).mockResolvedValue('bcrypt-hash');
    prisma.user.create.mockResolvedValue({
      id: 'user-id',
      email: 'person@example.com',
      role: UserRole.USER,
      createdAt,
    });
  });

  it('normalizes email, stores only a bcrypt hash, and returns a safe user', async () => {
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
      id: 'user-id',
      email: 'person@example.com',
      role: UserRole.USER,
      createdAt,
    });
    expect(result).not.toHaveProperty('passwordHash');
  });

  it('rejects passwords that exceed bcrypt’s 72-byte input limit', async () => {
    await expect(
      authService.register({
        email: 'person@example.com',
        password: '😀'.repeat(19),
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
});
