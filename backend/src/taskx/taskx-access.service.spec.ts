import { ForbiddenException } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { TaskxAccessService } from './taskx-access.service';

describe('TaskxAccessService', () => {
  let service: TaskxAccessService;

  beforeEach(() => {
    service = new TaskxAccessService({} as any);
  });

  it('allows SUPER_ADMIN for tenant-wide manage access', () => {
    expect(
      service.hasTenantWideManageAccess({ role: UserRole.SUPER_ADMIN }),
    ).toBe(true);
  });

  it('allows TENANT_ADMIN for tenant-wide manage access', () => {
    expect(
      service.hasTenantWideManageAccess({ role: UserRole.TENANT_ADMIN }),
    ).toBe(true);
  });

  it('does not allow SALES_EXECUTIVE for tenant-wide manage access', () => {
    expect(
      service.hasTenantWideManageAccess({ role: UserRole.SALES_EXECUTIVE }),
    ).toBe(false);
  });

  it('throws when tenant context is missing', () => {
    expect(() => service.getTenantIdOrThrow({})).toThrow(ForbiddenException);
  });
});
