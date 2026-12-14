/**
 * types.ts
 *
 * Canonical TypeScript interface for the authenticated user object
 * populated by JwtStrategy.validate() and stored on req.user.
 *
 * SCOPE MODEL
 * ─────────────────────────────────────────────────────────────────
 *  Platform Scope  — GlobalRole.SUPER_ADMIN, GlobalRole.SALES_EXECUTIVE
 *  Tenant Scope    — TenantRole.ADMIN | USER | CA | GUEST, with tenantId
 *  Branch Scope    — subset of Tenant Scope, with branchId
 * ─────────────────────────────────────────────────────────────────
 *
 * This interface is the single source of truth for what req.user
 * looks like throughout the backend. It must NOT be widened with
 * any product-specific fields here — use extension interfaces in
 * their respective modules.
 */

import { GlobalRole, TenantRole } from '@prisma/client';

// ─── Scope Identifiers ────────────────────────────────────────────

export const AUTH_SCOPE = {
  /** Full platform control. Only GlobalRole.SUPER_ADMIN. */
  PLATFORM: 'PLATFORM',
  /** Product-level management delegated by platform admin. */
  PRODUCT: 'PRODUCT',
  /** Tenant-scoped operations. Requires tenantId. */
  TENANT: 'TENANT',
  /** Branch-scoped operations. Requires tenantId + branchId. */
  BRANCH: 'BRANCH',
} as const;

export type AuthScopeValue = (typeof AUTH_SCOPE)[keyof typeof AUTH_SCOPE];

// ─── Core Authenticated User ───────────────────────────────────────

/**
 * The resolved user object placed on req.user after JWT validation.
 * All properties are read-only to prevent mutation during a request.
 */
export interface AuthenticatedUser {
  /** Prisma User.id */
  readonly id: string;
  /** Alias for id — populated by JwtStrategy for controller compatibility */
  readonly userId: string;
  readonly email: string;

  /**
   * The user's global role. For platform users (SUPER_ADMIN, SALES_EXECUTIVE)
   * this is the authoritative role. For tenant users this is still the
   * GlobalRole enum value stored on User.role (always USER for legacy tenants).
   */
  readonly role: GlobalRole | TenantRole;

  /**
   * The true global platform role from the JWT, preserved across tenant contexts.
   */
  readonly globalRole?: GlobalRole;

  /**
   * Active tenant context. null for SUPER_ADMIN and SALES_EXECUTIVE
   * operating outside a tenant impersonation session.
   */
  readonly tenantId: string | null;

  /**
   * Active branch context. null when not branch-scoped.
   */
  readonly branchId: string | null;

  /**
   * All tenant IDs the user has an active membership in.
   * Empty for platform-only users.
   */
  readonly tenantIds: string[];

  /**
   * Map of tenantId → TenantRole for the user's active memberships.
   * Used by RolesGuard to resolve the correct role per tenant.
   */
  readonly tenantRolesById: Record<string, string>;

  /**
   * Portal apps the user is allowed to access.
   * e.g. ['admin-panel'], ['vmbillx', 'vmtaskx'], ['sales-panel']
   */
  readonly appAccess: string[];

  /**
   * Product codes the active tenant has access to.
   * e.g. ['vmbillx'], ['vmtaskx'], ['vmbillx', 'vmtaskx']
   */
  readonly products: string[];

  /**
   * True if the JWT was issued by the platform admin impersonating
   * a tenant. Impersonated tokens skip DB membership re-resolution
   * in JwtStrategy (they are fully resolved at issuance time).
   */
  readonly isImpersonated?: boolean;

  /**
   * True if this token was issued via the global auth flow.
   * Used to distinguish from product-specific auth tokens in future.
   */
  readonly globalAuth?: boolean;
}

// ─── Scope Resolution Helpers ─────────────────────────────────────

/**
 * Returns true if the user is operating at platform scope.
 * Platform scope = SUPER_ADMIN OR SALES_EXECUTIVE.
 */
export function isPlatformUser(
  user: Pick<AuthenticatedUser, 'globalRole'>,
): boolean {
  return (
    user.globalRole === GlobalRole.SUPER_ADMIN ||
    user.globalRole === GlobalRole.SALES_EXECUTIVE
  );
}

/**
 * Returns true if the user is a Super Admin (full platform control).
 */
export function isSuperAdmin(
  user: Pick<AuthenticatedUser, 'globalRole'>,
): boolean {
  return user.globalRole === GlobalRole.SUPER_ADMIN;
}

/**
 * Returns true if the user is a Sales Executive.
 */
export function isSalesExecutive(
  user: Pick<AuthenticatedUser, 'globalRole'>,
): boolean {
  return user.globalRole === GlobalRole.SALES_EXECUTIVE;
}

/**
 * Returns the effective TenantRole for the user in the given tenant.
 * Returns null if the user has no membership in that tenant.
 */
export function getEffectiveTenantRole(
  user: Pick<AuthenticatedUser, 'tenantId' | 'tenantRolesById' | 'role'>,
  tenantId: string,
): TenantRole | null {
  const mapped = user.tenantRolesById[tenantId];
  if (mapped) return mapped as TenantRole;

  // Fallback: if the user's active tenantId matches, use their global role
  if (user.tenantId === tenantId) {
    const r = user.role as string;
    if (
      r === TenantRole.ADMIN ||
      r === TenantRole.USER ||
      r === TenantRole.CA ||
      r === TenantRole.GUEST
    ) {
      return r;
    }
  }

  return null;
}
