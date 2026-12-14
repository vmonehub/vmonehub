import { PermissionGuard } from './permission.guard';
import {
  ExecutionContext,
  ForbiddenException,
  InternalServerErrorException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PrismaService } from '../prisma/prisma.service';
import { REQUIRE_PERMISSION_KEY } from './require-permission.decorator';
import { GlobalRole } from '@prisma/client';

describe('PermissionGuard', () => {
  let guard: PermissionGuard;
  let reflector: jest.Mocked<Reflector>;
  let prisma: any;

  beforeEach(() => {
    reflector = {
      getAllAndOverride: jest.fn(),
    } as unknown as jest.Mocked<Reflector>;

    prisma = {
      tenantProductRole: {
        findUnique: jest.fn(),
      },
      tenantUser: {
        findUnique: jest.fn(),
      },
      rolePermission: {
        count: jest.fn(),
      },
    };

    guard = new PermissionGuard(reflector, prisma as PrismaService);
  });

  const createMockContext = (
    user: any,
    resolvedProductId?: string,
    resolvedProductCode?: string,
  ): ExecutionContext => {
    return {
      getHandler: jest.fn(),
      getClass: jest.fn(),
      switchToHttp: () => ({
        getRequest: () => ({
          user,
          resolvedProductId,
          resolvedProductCode,
        }),
      }),
    } as unknown as ExecutionContext;
  };

  describe('Opt-in behavior', () => {
    it('22. should allow request if no @RequirePermission metadata is present', async () => {
      reflector.getAllAndOverride.mockReturnValue(undefined);
      const ctx = createMockContext({});

      const result = await guard.canActivate(ctx);

      expect(result).toBe(true);
      expect(prisma.tenantProductRole.findUnique).not.toHaveBeenCalled();
    });
  });

  describe('Context integrity', () => {
    beforeEach(() => {
      reflector.getAllAndOverride.mockReturnValue(['customers.read']);
    });

    it('17. should throw pipeline failure if canonical tenant context is missing', async () => {
      const ctx = createMockContext({ userId: 'u1' }, 'p1', 'VMBILLX');

      await expect(guard.canActivate(ctx)).rejects.toThrow(
        InternalServerErrorException,
      );
    });

    it('18. should throw pipeline failure if canonical product context is missing', async () => {
      const ctx = createMockContext({ userId: 'u1', tenantId: 't1' });

      await expect(guard.canActivate(ctx)).rejects.toThrow(
        InternalServerErrorException,
      );
    });

    it('19-21. guard only uses req.user.tenantId, ignoring body/query/headers implicitly', async () => {
      // The guard reads directly from req.user.tenantId, meaning body/query are bypassed by design.
      const ctx = createMockContext(
        { userId: 'u1', tenantId: 't1' },
        'p1',
        'VMBILLX',
      );
      prisma.tenantProductRole.findUnique.mockResolvedValue({ role: 'ADMIN' });
      prisma.rolePermission.count.mockResolvedValue(1);

      await guard.canActivate(ctx);

      expect(prisma.tenantProductRole.findUnique).toHaveBeenCalledWith({
        where: {
          tenantId_userId_productId: {
            tenantId: 't1',
            userId: 'u1',
            productId: 'p1',
          },
        },
        select: { role: true },
      });
    });
  });

  describe('Super Admin', () => {
    beforeEach(() => {
      reflector.getAllAndOverride.mockReturnValue(['customers.read']);
    });

    it('11. should DENY non-impersonated SUPER_ADMIN on protected route', async () => {
      const ctx = createMockContext(
        {
          userId: 'u1',
          tenantId: 't1',
          globalRole: GlobalRole.SUPER_ADMIN,
          isImpersonated: false,
        },
        'p1',
        'VMBILLX',
      );

      await expect(guard.canActivate(ctx)).rejects.toThrow(ForbiddenException);
    });

    it('12. should ALLOW impersonated SUPER_ADMIN with proper tenant role permission', async () => {
      const ctx = createMockContext(
        {
          userId: 'u1',
          tenantId: 't1',
          globalRole: GlobalRole.SUPER_ADMIN,
          isImpersonated: true,
        },
        'p1',
        'VMBILLX',
      );

      prisma.tenantProductRole.findUnique.mockResolvedValue({ role: 'ADMIN' });
      prisma.rolePermission.count.mockResolvedValue(1); // 1 requested permission

      const result = await guard.canActivate(ctx);
      expect(result).toBe(true);
    });

    it('13. should DENY impersonated SUPER_ADMIN without proper permissions', async () => {
      const ctx = createMockContext(
        {
          userId: 'u1',
          tenantId: 't1',
          globalRole: GlobalRole.SUPER_ADMIN,
          isImpersonated: true,
        },
        'p1',
        'VMBILLX',
      );

      prisma.tenantProductRole.findUnique.mockResolvedValue({ role: 'GUEST' });
      prisma.rolePermission.count.mockResolvedValue(0);

      await expect(guard.canActivate(ctx)).rejects.toThrow(ForbiddenException);
    });
  });

  describe('Authorization Rules', () => {
    beforeEach(() => {
      reflector.getAllAndOverride.mockReturnValue(['customers.read']);
    });

    const standardUser = { userId: 'u1', tenantId: 't1' };

    it('1. should ALLOW if TPR role has permission', async () => {
      const ctx = createMockContext(standardUser, 'p1', 'VMBILLX');
      prisma.tenantProductRole.findUnique.mockResolvedValue({ role: 'ADMIN' });
      prisma.rolePermission.count.mockResolvedValue(1);

      const result = await guard.canActivate(ctx);
      expect(result).toBe(true);
      expect(prisma.tenantUser.findUnique).not.toHaveBeenCalled();
    });

    it('2. should DENY if TPR role lacks permission', async () => {
      const ctx = createMockContext(standardUser, 'p1', 'VMBILLX');
      prisma.tenantProductRole.findUnique.mockResolvedValue({ role: 'VIEWER' });
      prisma.rolePermission.count.mockResolvedValue(0);

      await expect(guard.canActivate(ctx)).rejects.toThrow(ForbiddenException);
    });

    it('3. should STILL DENY if TPR exists but legacy TenantUser.role has permission (MANDATORY TEST)', async () => {
      const ctx = createMockContext(standardUser, 'p1', 'VMBILLX');
      // TPR exists but lacks permission
      prisma.tenantProductRole.findUnique.mockResolvedValue({ role: 'VIEWER' });
      prisma.rolePermission.count.mockResolvedValue(0);

      // We shouldn't even query TenantUser
      await expect(guard.canActivate(ctx)).rejects.toThrow(ForbiddenException);
      expect(prisma.tenantUser.findUnique).not.toHaveBeenCalled();
    });

    it('4. should ALLOW if no TPR exists but legacy TenantUser.role has permission (MANDATORY TEST)', async () => {
      const ctx = createMockContext(standardUser, 'p1', 'VMBILLX');
      // No TPR
      prisma.tenantProductRole.findUnique.mockResolvedValue(null);
      // Legacy exists
      prisma.tenantUser.findUnique.mockResolvedValue({ role: 'ADMIN' });
      prisma.rolePermission.count.mockResolvedValue(1);

      const result = await guard.canActivate(ctx);
      expect(result).toBe(true);
      expect(prisma.tenantUser.findUnique).toHaveBeenCalled();
      expect(prisma.rolePermission.count).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ role: 'ADMIN' }),
        }),
      );
    });

    it('5. should DENY if no TPR and no legacy membership', async () => {
      const ctx = createMockContext(standardUser, 'p1', 'VMBILLX');
      prisma.tenantProductRole.findUnique.mockResolvedValue(null);
      prisma.tenantUser.findUnique.mockResolvedValue(null);

      await expect(guard.canActivate(ctx)).rejects.toThrow(ForbiddenException);
    });

    it('6. Product A TPR cannot grant Product B permission (isolated by productId check)', async () => {
      const ctx = createMockContext(standardUser, 'p1', 'VMBILLX');
      prisma.tenantProductRole.findUnique.mockResolvedValue({ role: 'ADMIN' });
      prisma.rolePermission.count.mockResolvedValue(1);

      await guard.canActivate(ctx);

      // Verify isolation in count query
      expect(prisma.rolePermission.count).toHaveBeenCalledWith({
        where: {
          role: 'ADMIN',
          permission: {
            productId: 'p1', // explicitly checked
            name: { in: ['VMBILLX.customers.read'] },
          },
        },
      });
    });

    it('7. Tenant A TPR cannot grant Tenant B permission (isolated by tenantId query)', async () => {
      const ctx = createMockContext(
        { userId: 'u1', tenantId: 't1' },
        'p1',
        'VMBILLX',
      );
      prisma.tenantProductRole.findUnique.mockResolvedValue({ role: 'ADMIN' });
      prisma.rolePermission.count.mockResolvedValue(1);

      await guard.canActivate(ctx);

      expect(prisma.tenantProductRole.findUnique).toHaveBeenCalledWith({
        where: {
          tenantId_userId_productId: {
            tenantId: 't1',
            userId: 'u1',
            productId: 'p1',
          },
        },
        select: { role: true },
      });
    });

    it('8. VMBILLX permission cannot satisfy VMTASKX permission (namespace isolation)', async () => {
      // Setup product context as VMTASKX
      const ctx = createMockContext(standardUser, 'p2', 'VMTASKX');
      prisma.tenantProductRole.findUnique.mockResolvedValue({ role: 'ADMIN' });
      prisma.rolePermission.count.mockResolvedValue(1);

      await guard.canActivate(ctx);

      // Verify namespace prepended correctly
      expect(prisma.rolePermission.count).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            permission: expect.objectContaining({
              name: { in: ['VMTASKX.customers.read'] },
            }),
          }),
        }),
      );
    });
  });

  describe('Multiple permissions (AND semantics)', () => {
    const standardUser = { userId: 'u1', tenantId: 't1' };

    beforeEach(() => {
      reflector.getAllAndOverride.mockReturnValue([
        'customers.read',
        'customers.update',
      ]);
    });

    it('9. should ALLOW if ALL requested permissions are present', async () => {
      const ctx = createMockContext(standardUser, 'p1', 'VMBILLX');
      prisma.tenantProductRole.findUnique.mockResolvedValue({ role: 'ADMIN' });
      // Both permissions found
      prisma.rolePermission.count.mockResolvedValue(2);

      const result = await guard.canActivate(ctx);
      expect(result).toBe(true);
    });

    it('10. should DENY if any requested permission is missing', async () => {
      const ctx = createMockContext(standardUser, 'p1', 'VMBILLX');
      prisma.tenantProductRole.findUnique.mockResolvedValue({ role: 'ADMIN' });
      // Only 1 permission found, but 2 requested
      prisma.rolePermission.count.mockResolvedValue(1);

      await expect(guard.canActivate(ctx)).rejects.toThrow(ForbiddenException);
    });
  });

  describe('Legacy/JWT protection', () => {
    it('14-16. DB role is authoritative and fresh, ignoring tenantRolesById entirely', async () => {
      reflector.getAllAndOverride.mockReturnValue(['customers.read']);
      // We explicitly pass tenantRolesById on the user object (simulating legacy/ScopeGuard injection)
      const user = {
        userId: 'u1',
        tenantId: 't1',
        tenantRolesById: { t1: 'ADMIN' },
        role: 'ADMIN',
      };
      const ctx = createMockContext(user, 'p1', 'VMBILLX');

      // But the DB returns 'GUEST'
      prisma.tenantProductRole.findUnique.mockResolvedValue({ role: 'GUEST' });
      prisma.rolePermission.count.mockResolvedValue(0);

      // It must throw Forbidden, ignoring the 'ADMIN' role in tenantRolesById/role
      await expect(guard.canActivate(ctx)).rejects.toThrow(ForbiddenException);
    });
  });
});
