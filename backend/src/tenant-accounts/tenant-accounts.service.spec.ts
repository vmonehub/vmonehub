import { BadRequestException, ForbiddenException } from '@nestjs/common';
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
          gstin: '33AAAAA0000A1Z5',
          street: null,
          city: null,
          state: null,
          address: null,
        }),
      },
      user: {
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        findMany: jest.fn(),
        count: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
        create: jest.fn(),
      },
      branch: {
        findFirst: jest.fn(),
        findMany: jest.fn(),
        count: jest.fn(),
        updateMany: jest.fn(),
        create: jest.fn(),
      },
    };

    subscriptionsMock = {
      assertLimitAvailable: jest.fn(),
    };

    service = new TenantAccountsService(prismaMock, subscriptionsMock);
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

  it('allows creating branch when GSTIN matches tenant GSTIN', async () => {
    prismaMock.branch.findFirst.mockResolvedValue(null);
    prismaMock.branch.findMany
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([
        { id: 'branch-main', name: 'Main', gstin: '33AAAAA0000A1Z5' },
      ]);
    prismaMock.branch.count.mockResolvedValue(1);
    prismaMock.branch.create.mockResolvedValue({
      id: 'branch-2',
      name: 'Branch 2',
      code: 'BRANCH2',
      gstin: '33AAAAA0000A1Z5',
    });

    await expect(
      service.createBranch('tenant-1', {
        name: 'Branch 2',
        gstin: '33aaaaa0000a1z5',
      } as any),
    ).resolves.toMatchObject({
      id: 'branch-2',
      gstin: '33AAAAA0000A1Z5',
    });

    expect(prismaMock.branch.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          gstin: '33AAAAA0000A1Z5',
        }),
      }),
    );
  });

  it('blocks creating branch with a different GSTIN', async () => {
    prismaMock.branch.findFirst.mockResolvedValue(null);
    prismaMock.branch.findMany.mockResolvedValueOnce([]);

    await expect(
      service.createBranch('tenant-1', {
        name: 'Branch 2',
        gstin: '29BBBBB1111B1Z6',
      } as any),
    ).rejects.toThrow(BadRequestException);
  });

  it('returns only assigned branch for tenant user branch listing', async () => {
    prismaMock.branch.findFirst.mockResolvedValue({
      id: 'branch-1',
      name: 'Branch 1',
      code: 'BR1',
    });

    await expect(
      service.listBranches('tenant-1', {
        actorRole: UserRole.TENANT_USER,
        actorBranchId: 'branch-1',
      }),
    ).resolves.toEqual([
      expect.objectContaining({ id: 'branch-1', name: 'Branch 1' }),
    ]);
  });

  it('allows tenant admin to pause tenant user', async () => {
    prismaMock.user.findFirst.mockResolvedValue({
      id: 'user-2',
      tenantId: 'tenant-1',
      role: UserRole.TENANT_USER,
      email: 'u@example.com',
      phone: null,
      branchId: 'branch-1',
    });
    prismaMock.user.update.mockResolvedValue({
      id: 'user-2',
      role: UserRole.TENANT_USER,
      email: 'u@example.com',
      isActive: false,
      branch: null,
    });

    await expect(
      service.updateTenantUser(
        'tenant-1',
        'user-2',
        { isActive: false } as any,
        {
          actorRole: UserRole.TENANT_ADMIN,
          actorUserId: 'admin-1',
        },
      ),
    ).resolves.toMatchObject({
      id: 'user-2',
      isActive: false,
    });
  });

  it('allows tenant admin to delete tenant user', async () => {
    prismaMock.user.findFirst.mockResolvedValue({
      id: 'user-2',
      tenantId: 'tenant-1',
      role: UserRole.TENANT_USER,
      email: 'u@example.com',
    });
    prismaMock.user.delete.mockResolvedValue({ id: 'user-2' });

    await expect(
      service.deleteTenantUser('tenant-1', 'user-2', {
        actorRole: UserRole.TENANT_ADMIN,
        actorUserId: 'admin-1',
      }),
    ).resolves.toMatchObject({
      success: true,
      userId: 'user-2',
    });
  });
});
