import { PrismaClient, TaskAccessRole } from '@prisma/client';
const prisma = new PrismaClient();
const ROLE_WEIGHT: Record<TaskAccessRole, number> = {
  OWNER: 5, ADMIN: 4, MANAGER: 3, MEMBER: 2, VIEWER: 1, GUEST: 0,
};
function highestRole(left: TaskAccessRole | null, right: TaskAccessRole | null) {
  if (!left) return right; if (!right) return left;
  return ROLE_WEIGHT[left] >= ROLE_WEIGHT[right] ? left : right;
}
console.log("F-3 Validation:");
console.log("MANAGER to OWNER allowed?", ROLE_WEIGHT['MANAGER'] >= ROLE_WEIGHT['OWNER']);
console.log("ADMIN to OWNER allowed? (The vulnerability)", ROLE_WEIGHT['ADMIN'] >= ROLE_WEIGHT['OWNER']);

// Test F-4
function isGlobalAdminRole(role: string) { return role === 'SUPER_ADMIN'; }
function isTenantAdminRole(role: string) { return role === 'ADMIN'; }
function hasTenantWideManageAccess(userRole: string) {
  return isGlobalAdminRole(userRole) || isTenantAdminRole(userRole);
}
console.log("\nF-4 Validation:");
console.log("User role = SUPER_ADMIN ->", hasTenantWideManageAccess('SUPER_ADMIN'));
console.log("User role = ADMIN (mutated by TenantContextGuard) ->", hasTenantWideManageAccess('ADMIN'));

