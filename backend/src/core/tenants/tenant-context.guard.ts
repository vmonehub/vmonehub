import {
  Injectable,
  CanActivate,
  ExecutionContext,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PrismaService } from '../prisma/prisma.service';
import { GlobalRole } from '@prisma/client';
import { REQUIRE_TENANT_CONTEXT_KEY } from './require-tenant-context.decorator';
import { TenantContextStorage } from './tenant-context.storage';

/**
 * TenantContextGuard
 *
 * Phase 7B-2: Canonical, server-authoritative tenant context resolution.
 *
 * RESOLUTION ORDER (highest priority first):
 *   1. URL param  :tenantId  — authoritative
 *   2. X-Tenant-Id header   — transitional compatibility bridge
 *   3. No context            — 400 if tenant context is required
 *
 * CONFLICT RULE:
 *   If both URL param and X-Tenant-Id header are present and differ → 400.
 *
 * MEMBERSHIP RULE:
 *   After resolving canonical tenantId, the guard verifies via the database
 *   that the authenticated user is a member of that tenant.
 *   JWT `tenantIds[]` is used as a fast-path early rejection only.
 *   The DB `TenantUser` row is the authoritative source.
 *
 * PLATFORM USERS:
 *   SUPER_ADMIN: bypasses the DB TenantUser membership check — they have
 *     genuine platform-wide administrative access. This bypass does NOT grant
 *     product permissions or resource ownership (Phase 7B-3+ scope).
 *
 *   IMPERSONATED sessions: scoped at issuance time to exactly one tenant
 *     (tenantIds: [targetTenant.id]). The guard verifies the requested tenant
 *     is within that scope. An impersonation token for Tenant-A CANNOT access
 *     Tenant-B. The DB membership check is bypassed (super-admin is the actor)
 *     but the tenant scope boundary is enforced from the JWT tenantIds list.
 *
 * OUTPUT:
 *   - Sets `req.user.tenantId` to the canonical tenant ID.
 *   - Sets `req.user.role` to the user's TenantRole within the tenant.
 *   - Sets `req.user.tenantRolesById` for ScopeGuard compatibility.
 *   - Populates TenantContextStorage (AsyncLocalStorage) for downstream services.
 *
 * NOT IN SCOPE FOR PHASE 7B-2:
 *   - ProductContextGuard
 *   - PermissionGuard
 *   - Resource ownership checks
 */
@Injectable()
export class TenantContextGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    // ── 1. Check if this handler requires tenant context ──────────────────────
    const requiresTenant = this.reflector.getAllAndOverride<boolean>(
      REQUIRE_TENANT_CONTEXT_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!requiresTenant) {
      // Opt-in guard — let through without any tenant checks
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const user = request.user;

    if (!user) {
      // JwtAuthGuard should have already run; this is a safety net.
      throw new ForbiddenException('Authentication is required.');
    }

    // ── 2. Resolve canonical tenantId ─────────────────────────────────────────
    const urlTenantId = this.normalize(request.params?.tenantId);
    const headerTenantId = this.normalize(request.headers?.['x-tenant-id']);

    let canonicalTenantId: string | null = null;

    if (urlTenantId && headerTenantId) {
      // Both present — they MUST match. Mismatch is an explicit conflict.
      if (urlTenantId !== headerTenantId) {
        throw new BadRequestException(
          'Tenant context conflict: URL tenant ID and X-Tenant-Id header do not match. ' +
            `URL: "${urlTenantId}", Header: "${headerTenantId}".`,
        );
      }
      canonicalTenantId = urlTenantId;
    } else if (urlTenantId) {
      canonicalTenantId = urlTenantId;
    } else if (headerTenantId) {
      // Compatibility bridge — header only (legacy route without :tenantId param).
      // This path is explicitly transitional. Mark it in logs so it can be tracked.
      if (process.env.DEBUG_AUTH_LOGS === 'true') {
        console.warn(
          `[TenantContextGuard] Using X-Tenant-Id header as fallback (transitional). ` +
            `tenantId=${headerTenantId}, userId=${user.userId ?? user.id}`,
        );
      }
      canonicalTenantId = headerTenantId;
    }

    if (!canonicalTenantId) {
      throw new BadRequestException(
        'Tenant context is required for this endpoint. ' +
          'Provide a tenant ID in the URL path (/:tenantId/...) or the X-Tenant-Id header.',
      );
    }

    // ── 3. Body/query cannot override canonical context ───────────────────────
    // We do NOT read tenantId from body or query for context resolution.
    // Domain fields in the body (e.g., invoice.tenantId) are handled by
    // TenantPrismaService which auto-injects the canonical tenant; they
    // cannot escalate context here.

    // ── 4. Platform users and impersonated sessions ──────────────────────────
    const globalRole = user.globalRole ?? user.role;

    if (user.isImpersonated) {
      // Impersonation sessions are scoped at issuance time to exactly one tenant
      // (tenantIds: [targetTenant.id]). The requested URL tenant MUST be within
      // that scope. This prevents an impersonation token for Tenant-A from
      // accessing Tenant-B merely because the session is flagged as impersonated.
      //
      // IMPORTANT: This check runs BEFORE the SUPER_ADMIN bypass. Even though
      // the impersonation JWT carries globalRole=SUPER_ADMIN, the impersonated
      // session is explicitly scoped to a specific tenant and must not be treated
      // as platform-wide access.
      const impersonatedTenants: string[] = Array.isArray(user.tenantIds)
        ? user.tenantIds
        : [];

      if (!impersonatedTenants.includes(canonicalTenantId)) {
        throw new ForbiddenException(
          'Impersonation session is not authorized for this tenant.',
        );
      }

      // Tenant is within scope — bypass DB membership (super-admin is the actor).
      this.applyContext(request, canonicalTenantId, 'ADMIN', user);
      return true;
    }

    if (globalRole === GlobalRole.SUPER_ADMIN) {
      // Non-impersonated SUPER_ADMIN has genuine platform-wide access — they may
      // administer any tenant. This bypass ONLY affects tenant membership; it does
      // NOT grant product permissions, resource ownership, or arbitrary product
      // access. Those belong to ProductContextGuard and PermissionGuard (7B-3+).
      this.applyContext(request, canonicalTenantId, 'ADMIN', user);
      return true;
    }

    // ── 5. Fast-path early rejection from JWT tenantIds ───────────────────────
    // The JWT tenantIds list is a hint. If the tenant is not even in the JWT
    // claim, we can skip the DB call and reject early.
    const jwtTenantIds: string[] = Array.isArray(user.tenantIds)
      ? user.tenantIds
      : [];

    if (jwtTenantIds.length > 0 && !jwtTenantIds.includes(canonicalTenantId)) {
      throw new ForbiddenException('You do not have access to this tenant.');
    }

    // ── 6. Authoritative DB membership check ─────────────────────────────────
    const userId = user.userId ?? user.id;
    const membership = await this.prisma.tenantUser.findUnique({
      where: {
        tenantId_userId: {
          tenantId: canonicalTenantId,
          userId,
        },
      },
      select: {
        role: true,
      },
    });

    if (!membership) {
      throw new ForbiddenException('You do not have access to this tenant.');
    }

    // ── 7. Propagate canonical context to request and AsyncLocalStorage ────────
    this.applyContext(request, canonicalTenantId, membership.role, user);
    return true;
  }

  // ─── Helpers ────────────────────────────────────────────────────────────────

  private normalize(value: unknown): string | null {
    const s = String(value ?? '').trim();
    return s || null;
  }

  /**
   * Sets the canonical tenant context on req.user and the request object.
   *
   * NOTE ON AsyncLocalStorage:
   * TenantContextStorage.run() cannot be used in a guard because the ALS
   * context ends when the closure returns. Instead, we store the resolved
   * tenant context on the request itself (req.resolvedTenantId, req.user.tenantId).
   * TenantContextStorage.get() works when called from within an ALS scope;
   * for request-scoped access, use req.user.tenantId or req.resolvedTenantId.
   *
   * This makes the tenantId available to:
   *   - Controllers via req.user.tenantId (existing pattern)
   *   - Controllers via req.resolvedTenantId (alternative)
   *   - ScopeGuard via req.user.tenantRolesById
   *   - TenantPrismaService via req.user.tenantId
   */
  private applyContext(
    request: any,
    tenantId: string,
    tenantRole: string,
    user: any,
  ): void {
    // Mutate req.user to add the canonical tenant context.
    // This is the single authoritative point where tenantId is set
    // post-JWT-validation, as the canonical JWT does not contain tenantId.
    request.user = {
      ...user,
      tenantId,
      tenantRole,
      role: tenantRole, // Preserved for legacy consumers, but globalRole takes precedence where explicit
      tenantRolesById: {
        ...(user.tenantRolesById ?? {}),
        [tenantId]: tenantRole,
      },
    };

    // Also expose on the raw request for any middleware or interceptors.
    request.resolvedTenantId = tenantId;
  }
}
