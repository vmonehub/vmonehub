import { ForbiddenException } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { TenantAccountsService } from './tenant-accounts.service';

describe('TenantAccountsService', () => {
  let prismaMock: any;
  let subscriptionsMock: any;
  let service: TenantAccountsService;

  beforeEach(() => {
    prismaMock = {
      tenant: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'tenant-1',
          name: 'Tenant',
          street: null,
          city: null,
          state: null,
          address: null,
        }),
      },
      user: {
        findUnique: jest.fn(),
        create: jest.fn(),
      },
      branch: {
        findFirst: jest.fn(),
      },
    };

    subscriptionsMock = {
      assertLimitAvailable: jest.fn(),
    };

    service = new TenantAccountsService(
      prismaMock as any,
      subscriptionsMock as any,
    );
  });

  it('blocks tenant users from billing with another branch', async () => {
    prismaMock.user.findUnique.mockResolvedValue({
      id: 'user-1',
      role: UserRole.TENANT_USER,
      tenantId: 'tenant-1',
      branchId: 'branch-1',
    });
    prismaMock.branch.findFirst.mockResolvedValue({ id: 'branch-2' });

    jest
      .spyOn(service, 'ensureMainBranch')
      .mockResolvedValue({ id: 'main-branch' } as any);

    await expect(
      service.resolveBranchForBilling('tenant-1', 'user-1', 'branch-2'),
    ).rejects.toThrow(ForbiddenException);
  });

  it('returns requested branch for tenant admin when branch belongs to tenant', async () => {
    prismaMock.user.findUnique.mockResolvedValue({
      id: 'admin-1',
      role: UserRole.TENANT_ADMIN,
      tenantId: 'tenant-1',
      branchId: null,
    });
    prismaMock.branch.findFirst.mockResolvedValue({ id: 'branch-2' });

    jest
      .spyOn(service, 'ensureMainBranch')
      .mockResolvedValue({ id: 'main-branch' } as any);

    await expect(
      service.resolveBranchForBilling('tenant-1', 'admin-1', 'branch-2'),
    ).resolves.toBe('branch-2');
  });

  it('prevents tenant admin from creating another tenant admin', async () => {
    await expect(
      service.createTenantUser(
        'tenant-1',
        {
          email: 'admin2@example.com',
          password: 'secret123',
          role: 'TENANT_ADMIN',
        },
        {
          skipLimitCheck: true,
          actorRole: UserRole.TENANT_ADMIN,
          actorUserId: 'admin-1',
          allowAdminCreation: false,
        },
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('allows sales executive to create a tenant admin', async () => {
    prismaMock.user.findUnique.mockResolvedValue(null);
    prismaMock.user.create.mockResolvedValue({
      id: 'new-admin-1',
      email: 'admin2@example.com',
      role: UserRole.TENANT_ADMIN,
      tenantId: 'tenant-1',
      branchId: null,
      passwordHash: 'hashed',
      branch: null,
    });

    await expect(
      service.createTenantUser(
        'tenant-1',
        {
          email: 'admin2@example.com',
          password: 'secret123',
          role: 'TENANT_ADMIN',
        },
        {
          skipLimitCheck: true,
          actorRole: UserRole.SALES_EXECUTIVE,
          actorUserId: 'sales-1',
          allowAdminCreation: false,
        },
      ),
    ).resolves.toMatchObject({
      id: 'new-admin-1',
      role: UserRole.TENANT_ADMIN,
    });
  });
});
