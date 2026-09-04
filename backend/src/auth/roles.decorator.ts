import { SetMetadata } from '@nestjs/common';
import { GlobalRole, TenantRole } from '@prisma/client';

export const ROLES_KEY = 'roles';
export const Roles = (...roles: (GlobalRole | TenantRole)[]) =>
  SetMetadata(ROLES_KEY, roles);
