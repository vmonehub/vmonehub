/**
 * scope.guard.ts
 *
 * A declarative guard that enforces the AUTH_SCOPE model.
 *
 * Usage on a controller or handler:
 *
 *   @UseGuards(JwtAuthGuard, ScopeGuard)
 *   @RequireScope(AUTH_SCOPE.PLATFORM)
 *   async adminOnlyEndpoint() { ... }
 *
 *   @UseGuards(JwtAuthGuard, ScopeGuard)
 *   @RequireScope(AUTH_SCOPE.TENANT)
 *   async tenantEndpoint() { ... }
 *
 * SCOPE RULES
 * ──────────────────────────────────────────────────────────────────
 *  PLATFORM  → user.role must be SUPER_ADMIN
 *              (SALES_EXECUTIVE is NOT platform — they have their own scope)
 *
 *  PRODUCT   → user.role must be SUPER_ADMIN (platform manages products)
 *
 *  TENANT    → user must have a non-null tenantId and a valid membership
 *              in that tenant OR be SUPER_ADMIN/SALES_EXECUTIVE
 *
 *  BRANCH    → same as TENANT + user.branchId must be non-null
 * ──────────────────────────────────────────────────────────────────
 *
 * If no scope is declared on a handler the guard allows the request
 * through (opt-in pattern — existing @Roles() guards still handle
 * fine-grained role checks).
 */

import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { GlobalRole } from '@prisma/client';
import { AUTH_SCOPE, AuthScopeValue, AuthenticatedUser } from '../auth/types';
import { SCOPE_KEY } from '../decorators/scope.decorator';

@Injectable()
export class ScopeGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredScope = this.reflector.getAllAndOverride<
      AuthScopeValue | undefined
    >(SCOPE_KEY, [context.getHandler(), context.getClass()]);

    // No scope declared — allow through (other guards handle role checks)
    if (!requiredScope) return true;

    const request = context.switchToHttp().getRequest();
    const user = request.user as AuthenticatedUser | undefined;

    if (!user) {
      throw new ForbiddenException('Authentication required');
    }

    switch (requiredScope) {
      case AUTH_SCOPE.PLATFORM:
        return this.assertPlatform(user);

      case AUTH_SCOPE.PRODUCT:
        return this.assertProduct(user);

      case AUTH_SCOPE.TENANT:
        return this.assertTenant(user);

      case AUTH_SCOPE.BRANCH:
        return this.assertBranch(user);

      default:
        return true;
    }
  }

  // ─── Scope Assertions ────────────────────────────────────────────

  private assertPlatform(user: AuthenticatedUser): boolean {
    if (user.globalRole !== GlobalRole.SUPER_ADMIN) {
      throw new ForbiddenException(
        'This endpoint requires Platform Admin (Super Admin) access.',
      );
    }
    return true;
  }

  private assertProduct(user: AuthenticatedUser): boolean {
    // Product administration is exclusively a platform concern.
    if (user.globalRole !== GlobalRole.SUPER_ADMIN) {
      throw new ForbiddenException(
        'This endpoint requires Platform Admin access to manage products.',
      );
    }
    return true;
  }

  private assertTenant(user: AuthenticatedUser): boolean {
    // Platform users can operate across tenants without a specific tenantId
    if (
      user.globalRole === GlobalRole.SUPER_ADMIN ||
      user.globalRole === GlobalRole.SALES_EXECUTIVE
    ) {
      return true;
    }

    if (!user.tenantId) {
      throw new ForbiddenException(
        'A tenant context is required for this endpoint. ' +
          'Please ensure you have an active tenant session.',
      );
    }

    // Verify the user actually has membership in the claimed tenant
    const hasMembership =
      user.tenantIds.includes(user.tenantId) ||
      Object.prototype.hasOwnProperty.call(user.tenantRolesById, user.tenantId);

    if (!hasMembership) {
      throw new ForbiddenException(
        'You do not have access to the selected tenant.',
      );
    }

    return true;
  }

  private assertBranch(user: AuthenticatedUser): boolean {
    // First, ensure tenant scope is satisfied
    this.assertTenant(user);

    if (
      !user.branchId &&
      user.globalRole !== GlobalRole.SUPER_ADMIN &&
      user.globalRole !== GlobalRole.SALES_EXECUTIVE
    ) {
      throw new ForbiddenException(
        'A branch context is required for this endpoint. ' +
          'Please ensure you have an active branch session.',
      );
    }

    return true;
  }
}
