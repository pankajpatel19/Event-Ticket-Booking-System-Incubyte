import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { UserRole } from '../../generated/prisma/enums';
import { PrismaService } from '../../prisma/prisma.service';
import { RolesGuard } from './roles.guard';

describe('RolesGuard', () => {
  const request: { user?: { id: string; role: UserRole } } = {};
  const reflectorMock = { getAllAndOverride: jest.fn() };
  const prismaMock = { user: { findUnique: jest.fn() } };
  let guard: RolesGuard;

  const createContext = (): ExecutionContext =>
    ({
      getHandler: jest.fn(),
      getClass: jest.fn(),
      switchToHttp: () => ({ getRequest: () => request }),
    }) as unknown as ExecutionContext;

  beforeEach(() => {
    jest.clearAllMocks();
    request.user = undefined;
    prismaMock.user.findUnique.mockResolvedValue({ role: UserRole.USER });
    guard = new RolesGuard(
      reflectorMock as unknown as Reflector,
      prismaMock as unknown as PrismaService,
    );
  });

  it('allows routes that do not declare required roles without a database lookup', async () => {
    reflectorMock.getAllAndOverride.mockReturnValue(undefined);

    await expect(guard.canActivate(createContext())).resolves.toBe(true);
    expect(prismaMock.user.findUnique).not.toHaveBeenCalled();
  });

  it('allows a user when the request role and current database role match', async () => {
    reflectorMock.getAllAndOverride.mockReturnValue([UserRole.USER]);
    request.user = { id: 'user-id', role: UserRole.USER };

    await expect(guard.canActivate(createContext())).resolves.toBe(true);
    expect(prismaMock.user.findUnique).toHaveBeenCalledWith({
      where: { id: 'user-id' },
      select: { role: true },
    });
  });

  it('forbids a user without the required request role', async () => {
    reflectorMock.getAllAndOverride.mockReturnValue([UserRole.ADMIN]);
    request.user = { id: 'user-id', role: UserRole.USER };

    await expect(guard.canActivate(createContext())).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('forbids a stale elevated role after it changes in the database', async () => {
    reflectorMock.getAllAndOverride.mockReturnValue([UserRole.ADMIN]);
    request.user = { id: 'user-id', role: UserRole.ADMIN };
    prismaMock.user.findUnique.mockResolvedValue({ role: UserRole.USER });

    await expect(guard.canActivate(createContext())).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('forbids a user that no longer exists in the database', async () => {
    reflectorMock.getAllAndOverride.mockReturnValue([UserRole.ADMIN]);
    request.user = { id: 'user-id', role: UserRole.ADMIN };
    prismaMock.user.findUnique.mockResolvedValue(null);

    await expect(guard.canActivate(createContext())).rejects.toThrow(
      ForbiddenException,
    );
  });
});
