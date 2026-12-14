import { ForbiddenException } from '@nestjs/common';
import { GlobalRole, TenantRole } from '@prisma/client';
import { TaskxAccessService } from './taskx-access.service';

describe('TaskxAccessService', () => {
  let service: TaskxAccessService;

  beforeEach(() => {
    service = new TaskxAccessService({} as any);
  });

  it('allows impersonated SUPER_ADMIN for tenant-wide manage access', () => {
    expect(
      service.hasTenantWideManageAccess({
        globalRole: GlobalRole.SUPER_ADMIN,
        isImpersonated: true,
      }),
    ).toBe(true);
  });

  it('denies non-impersonated SUPER_ADMIN for tenant-wide manage access', () => {
    expect(
      service.hasTenantWideManageAccess({
        globalRole: GlobalRole.SUPER_ADMIN,
        isImpersonated: false,
      }),
    ).toBe(false);
  });

  it('allows ADMIN for tenant-wide manage access', () => {
    expect(service.hasTenantWideManageAccess({ role: TenantRole.ADMIN })).toBe(
      true,
    );
  });

  it('does not allow SALES_EXECUTIVE for tenant-wide manage access', () => {
    expect(
      service.hasTenantWideManageAccess({ role: GlobalRole.SALES_EXECUTIVE }),
    ).toBe(false);
  });

  it('throws when tenant context is missing', () => {
    expect(() => service.getTenantIdOrThrow({})).toThrow(ForbiddenException);
  });
});
