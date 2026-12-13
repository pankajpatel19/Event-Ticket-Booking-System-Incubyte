import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { UserRole } from '../../generated/prisma/enums';
import { RolesGuard } from './roles.guard';

describe('RolesGuard', () => {
  const request: { user?: { id: string; role: UserRole } } = {};
  const reflectorMock = { getAllAndOverride: jest.fn() };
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
    guard = new RolesGuard(reflectorMock as unknown as Reflector);
  });

  it('allows routes that do not declare required roles', () => {
    reflectorMock.getAllAndOverride.mockReturnValue(undefined);

    expect(guard.canActivate(createContext())).toBe(true);
  });

  it('allows a user whose role is required', () => {
    reflectorMock.getAllAndOverride.mockReturnValue([UserRole.USER]);
    request.user = { id: 'user-id', role: UserRole.USER };

    expect(guard.canActivate(createContext())).toBe(true);
  });

  it('forbids a user without the required role', () => {
    reflectorMock.getAllAndOverride.mockReturnValue([UserRole.ADMIN]);
    request.user = { id: 'user-id', role: UserRole.USER };

    expect(() => guard.canActivate(createContext())).toThrow(
      ForbiddenException,
    );
  });
});
