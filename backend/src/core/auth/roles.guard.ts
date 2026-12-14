import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { GlobalRole, TenantRole } from '@prisma/client';
import { ROLES_KEY } from './roles.decorator';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<
      (GlobalRole | TenantRole)[]
    >(ROLES_KEY, [context.getHandler(), context.getClass()]);

    if (!requiredRoles || requiredRoles.length === 0) {
      return true;
    }

    const { user } = context.switchToHttp().getRequest();

    if (!user) {
      throw new ForbiddenException('Authenticated user context is missing');
    }

    // Resolve the effective role for this request.
    //
    // In a multi-tenant system a user may have different roles across tenants
    // (e.g. ADMIN in Tenant A but USER in Tenant B).
    // The JWT strategy sets `req.user.tenantId` to the active tenant and
    // `tenantRolesById` to the per-tenant role map.
    //
    // Priority:
    //   1. The active tenant's membership role (most specific)
    //   2. The user's global role on the User table (fallback for SUPER_ADMIN
    //      and roles that are not membership-based like SALES_EXECUTIVE)
    const activeTenantId = user.tenantId as string | null;
    const tenantRolesById = (user.tenantRolesById ?? {}) as Record<
      string,
      string
    >;
    const tenantSpecificRole = activeTenantId
      ? tenantRolesById[activeTenantId]
      : null;
    // Preferred semantic resolution: tenant-specific role takes precedence for tenant resources,
    // otherwise fallback to globalRole (platform authority).
    const roleToValidate = (tenantSpecificRole ||
      user.globalRole ||
      user.role) as GlobalRole | TenantRole;

    if (!roleToValidate) {
      throw new ForbiddenException('User role could not be determined');
    }

    if (!requiredRoles.includes(roleToValidate)) {
      throw new ForbiddenException(
        `Access restricted to roles: ${requiredRoles.join(', ')}`,
      );
    }

    return true;
  }
}
