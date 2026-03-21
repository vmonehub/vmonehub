import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { UserRole } from '@prisma/client';
import { ROLES_KEY } from './roles.decorator';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<UserRole[]>(
      ROLES_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!requiredRoles || requiredRoles.length === 0) {
      return true;
    }

    const { user } = context.switchToHttp().getRequest();

    if (!user || (!user.role && !user.activeTenantRole)) {
      throw new ForbiddenException('User missing roles');
    }

    const roleToValidate = user.role;

    if (!requiredRoles.includes(roleToValidate as UserRole)) {
      throw new ForbiddenException(
        `Access restricted to roles: ${requiredRoles.join(', ')}`,
      );
    }

    return true;
  }
}
