import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { UserRole } from '../../generated/prisma/enums';
import { Request } from 'express';
import { AuthenticatedUser } from '../auth.types';
import { REQUIRED_ROLES_KEY } from '../decorators/roles.decorator';
import { PrismaService } from '../../prisma/prisma.service';

type AuthenticatedRequest = Request & { user?: AuthenticatedUser };

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredRoles = this.reflector.getAllAndOverride<UserRole[]>(
      REQUIRED_ROLES_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (!requiredRoles?.length) return true;

    const { user } = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (!user || !requiredRoles.includes(user.role)) {
      throw this.forbidden();
    }

    const currentUser = await this.prisma.user.findUnique({
      where: { id: user.id },
      select: { role: true },
    });
    if (
      !currentUser ||
      currentUser.role !== user.role ||
      !requiredRoles.includes(currentUser.role)
    ) {
      throw this.forbidden();
    }
    return true;
  }

  private forbidden(): ForbiddenException {
    return new ForbiddenException(
      'You do not have permission to access this resource',
    );
  }
}
