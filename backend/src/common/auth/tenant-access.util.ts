import { ForbiddenException } from '@nestjs/common';
import { GlobalRole, TenantRole } from '@prisma/client';

type TenantScopedUser = {
  role?: string | null;
  tenantId?: string | null;
  tenantIds?: unknown;
  tenantRolesById?: unknown;
};

const normalizeTenantId = (value: unknown) => String(value || '').trim();

export const hasGlobalTenantAccessRole = (role?: string | null) =>
  role === GlobalRole.SUPER_ADMIN || role === GlobalRole.SALES_EXECUTIVE;

export const getTenantIdsFromUser = (user?: TenantScopedUser | null) => {
  const ids = new Set<string>();

  const primary = normalizeTenantId(user?.tenantId);
  if (primary) ids.add(primary);

  const fromClaim = Array.isArray(user?.tenantIds) ? user?.tenantIds : [];
  for (const raw of fromClaim) {
    const tenantId = normalizeTenantId(raw);
    if (tenantId) ids.add(tenantId);
  }

  return Array.from(ids);
};

export const getTenantRoleForId = (
  user: TenantScopedUser | null | undefined,
  tenantId: string,
) => {
  const targetTenantId = normalizeTenantId(tenantId);
  if (!targetTenantId) return null;

  const roleMapRaw =
    user?.tenantRolesById && typeof user.tenantRolesById === 'object'
      ? (user.tenantRolesById as Record<string, unknown>)
      : {};
  const mappedRole = String(roleMapRaw[targetTenantId] || '').trim();
  if (mappedRole) return mappedRole;

  const primaryTenantId = normalizeTenantId(user?.tenantId);
  if (primaryTenantId && primaryTenantId === targetTenantId) {
    const primaryRole = String(user?.role || '').trim();
    return primaryRole || null;
  }

  return null;
};

export const hasTenantAccess = (
  user: TenantScopedUser | null | undefined,
  tenantId: string,
) => {
  const role = String(user?.role || '').trim();
  if (hasGlobalTenantAccessRole(role)) return true;

  const targetTenantId = normalizeTenantId(tenantId);
  if (!targetTenantId) return false;

  return getTenantIdsFromUser(user).includes(targetTenantId);
};

export const assertTenantAccess = (
  user: TenantScopedUser | null | undefined,
  tenantId: string,
  options?: { adminOnly?: boolean },
) => {
  const role = String(user?.role || '').trim();
  if (!hasTenantAccess(user, tenantId)) {
    throw new ForbiddenException('You are not allowed to access this tenant');
  }

  if (!options?.adminOnly || hasGlobalTenantAccessRole(role)) {
    return;
  }

  const tenantRole = getTenantRoleForId(user, tenantId);
  if (tenantRole !== TenantRole.ADMIN) {
    throw new ForbiddenException(
      'Tenant admin access is required for this operation',
    );
  }
};
