import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  InternalServerErrorException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PrismaService } from '../prisma/prisma.service';
import { GlobalRole } from '@prisma/client';
import { REQUIRE_PERMISSION_KEY } from './require-permission.decorator';

@Injectable()
export class PermissionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredPermissions = this.reflector.getAllAndOverride<string[]>(
      REQUIRE_PERMISSION_KEY,
      [context.getHandler(), context.getClass()],
    );

    // 1. Opt-in strangler migration: allow if no metadata
    if (!requiredPermissions || requiredPermissions.length === 0) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const user = request.user;
    const resolvedProductId = request.resolvedProductId;
    const resolvedProductCode = request.resolvedProductCode;

    // 2. Canonical Context Integrity
    if (!user || !user.userId) {
      throw new InternalServerErrorException(
        'Pipeline failure: PermissionGuard executed without user context.',
      );
    }
    if (!user.tenantId) {
      throw new InternalServerErrorException(
        'Pipeline failure: PermissionGuard executed without canonical tenant context.',
      );
    }
    if (!resolvedProductId || !resolvedProductCode) {
      throw new InternalServerErrorException(
        'Pipeline failure: PermissionGuard executed without canonical product context.',
      );
    }

    // 3. Super Admin Policy
    // Non-impersonated SUPER_ADMIN cannot bypass tenant-resource permissions.
    // They must either use platform-level routes or impersonate a tenant.
    const globalRole = user.globalRole;
    if (globalRole === GlobalRole.SUPER_ADMIN && !user.isImpersonated) {
      throw new ForbiddenException(
        'Platform administrators must use impersonation to access tenant resources.',
      );
    }

    // 4. Authoritative Role Resolution
    let effectiveRole: string | null = null;

    // Primary: TenantProductRole
    const tpr = await this.prisma.tenantProductRole.findUnique({
      where: {
        tenantId_userId_productId: {
          tenantId: user.tenantId,
          userId: user.userId,
          productId: resolvedProductId,
        },
      },
      select: { role: true },
    });

    if (tpr) {
      // TPR exists -> use ONLY its role (never fall back if this role lacks permissions)
      effectiveRole = tpr.role;
    } else {
      // Fallback: DB-backed legacy TenantUser
      const legacyMembership = await this.prisma.tenantUser.findUnique({
        where: {
          tenantId_userId: {
            tenantId: user.tenantId,
            userId: user.userId,
          },
        },
        select: { role: true },
      });

      if (legacyMembership) {
        effectiveRole = legacyMembership.role;
      }
    }

    if (!effectiveRole) {
      throw new ForbiddenException(
        'You do not have a role assigned for this product in this tenant.',
      );
    }

    // 5. Permission Resolution (AND semantics)
    const namespacedPermissions = requiredPermissions.map(
      (perm) => `${resolvedProductCode}.${perm}`,
    );

    // Query for exactly how many of the requested permissions this role has
    // within the canonical product namespace.
    const matchedPermissionsCount = await this.prisma.rolePermission.count({
      where: {
        role: effectiveRole,
        permission: {
          productId: resolvedProductId,
          name: { in: namespacedPermissions },
        },
      },
    });

    if (matchedPermissionsCount !== namespacedPermissions.length) {
      throw new ForbiddenException(
        'You do not have the required permissions for this action.',
      );
    }

    return true;
  }
}
