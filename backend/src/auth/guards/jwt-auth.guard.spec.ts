import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Reflector } from '@nestjs/core';
import { UserRole } from '../../generated/prisma/enums';
import { JwtAuthGuard } from './jwt-auth.guard';

describe('JwtAuthGuard', () => {
  const request: { headers: { authorization?: string }; user?: unknown } = {
    headers: {},
  };
  const reflectorMock = { getAllAndOverride: jest.fn() };
  const jwtServiceMock = { verifyAsync: jest.fn() };
  let guard: JwtAuthGuard;

  const createContext = (): ExecutionContext =>
    ({
      getHandler: jest.fn(),
      getClass: jest.fn(),
      switchToHttp: () => ({ getRequest: () => request }),
    }) as unknown as ExecutionContext;

  beforeEach(() => {
    jest.clearAllMocks();
    request.headers.authorization = undefined;
    request.user = undefined;
    reflectorMock.getAllAndOverride.mockReturnValue(false);
    guard = new JwtAuthGuard(
      reflectorMock as unknown as Reflector,
      jwtServiceMock as unknown as JwtService,
    );
  });

  it('allows public handlers without a token', async () => {
    reflectorMock.getAllAndOverride.mockReturnValue(true);

    await expect(guard.canActivate(createContext())).resolves.toBe(true);
    expect(jwtServiceMock.verifyAsync).not.toHaveBeenCalled();
  });

  it('rejects a missing or malformed bearer token', async () => {
    await expect(guard.canActivate(createContext())).rejects.toBeInstanceOf(
      UnauthorizedException,
    );

    request.headers.authorization = 'Basic abc123';
    await expect(guard.canActivate(createContext())).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('rejects invalid or expired tokens', async () => {
    request.headers.authorization = 'Bearer expired-token';
    jwtServiceMock.verifyAsync.mockRejectedValue(new Error('jwt expired'));

    await expect(guard.canActivate(createContext())).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('attaches a verified user to the request', async () => {
    request.headers.authorization = 'Bearer valid-token';
    jwtServiceMock.verifyAsync.mockResolvedValue({
      sub: 'user-id',
      email: 'person@example.com',
      role: UserRole.USER,
    });

    await expect(guard.canActivate(createContext())).resolves.toBe(true);
    expect(request.user).toEqual({
      id: 'user-id',
      email: 'person@example.com',
      role: UserRole.USER,
    });
  });

  it('rejects tokens without the required identity and role claims', async () => {
    request.headers.authorization = 'Bearer malformed-claims';
    jwtServiceMock.verifyAsync.mockResolvedValue({
      sub: 'user-id',
      role: 'ROOT',
    });

    await expect(guard.canActivate(createContext())).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });
});
