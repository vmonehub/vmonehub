import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { UserRole } from '@prisma/client';
import { PERMISSIONS_KEY } from './permissions.decorator';

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredPermissions = this.reflector.getAllAndOverride<string[]>(
      PERMISSIONS_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!requiredPermissions || requiredPermissions.length === 0) {
      return true; // No specific permissions required
    }

    const { user } = context.switchToHttp().getRequest();

    if (!user || (!user.role && !user.activeTenantRole)) {
      throw new ForbiddenException('User missing roles/permissions');
    }

    const roleToValidate = user.activeTenantRole || user.role;

    // SUPER_ADMIN and TENANT_ADMIN bypass granular permission checks
    if (
      roleToValidate === UserRole.SUPER_ADMIN ||
      roleToValidate === UserRole.TENANT_ADMIN
    ) {
      return true;
    }

    // Check granular permissions for other roles (e.g., TENANT_USER, TENANT_CA)
    const userPermissions: string[] = user.activeTenantPermissions || [];

    const hasPermission = requiredPermissions.some((permission) =>
      userPermissions.includes(permission),
    );

    if (!hasPermission) {
      throw new ForbiddenException(
        `Access restricted. Missing one of these permissions: ${requiredPermissions.join(
          ', ',
        )}`,
      );
    }

    return true;
  }
}
