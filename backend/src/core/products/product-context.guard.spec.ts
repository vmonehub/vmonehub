import {
  ExecutionContext,
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { Reflector } from '@nestjs/core';
import { ProductContextGuard } from './product-context.guard';
import { PrismaService } from '../prisma/prisma.service';
import { ProductRegistryService } from './product-registry.service';
import { REQUIRE_PRODUCT_CONTEXT_KEY } from './require-product-context.decorator';
import { ProductContextStorage } from './product-context.storage';

/**
 * ProductContextGuard unit tests — Phase 7B-3
 *
 * Coverage areas:
 *  1–7.   Product resolution (URL, decorator, normalization, 404, 403 inactive, 400, body/query ignored)
 *  8–10.  Tenant dependency
 *  11–20. Entitlement (active, expired, inactive status, cancelled, no item, legacy fallback, isolation)
 *  21–23. SUPER_ADMIN bypass
 *  24–27. Impersonation security
 *  28–31. Context propagation
 *  32.    Opt-in behaviour
 */

// ─── Test helpers ─────────────────────────────────────────────────────────────

const PRODUCT_A = {
  id: 'prod-id-A',
  code: 'VMBILLX',
  name: 'VM BillX',
  isActive: true,
};

const PRODUCT_B = {
  id: 'prod-id-B',
  code: 'VMTASKX',
  name: 'VM TaskX',
  isActive: true,
};

const PRODUCT_INACTIVE = {
  id: 'prod-id-C',
  code: 'VMLEGACY',
  name: 'VM Legacy',
  isActive: false,
};

/** Active SubscriptionItem with a future endDate */
const activeItem = {
  id: 'item-1',
  status: 'ACTIVE',
  endDate: new Date(Date.now() + 1000 * 60 * 60 * 24 * 30), // 30 days from now
};

/** Active SubscriptionItem expiring exactly today (edge: >= now passes) */
const activeItemToday = {
  id: 'item-2',
  status: 'ACTIVE',
  endDate: new Date(Date.now() + 1000), // 1 second from now (within "today")
};

/** Expired SubscriptionItem (endDate in the past) */
const expiredItem = {
  id: 'item-3',
  status: 'ACTIVE',
  endDate: new Date(Date.now() - 1000 * 60 * 60 * 24), // yesterday
};

function buildUser(overrides: Record<string, any> = {}) {
  return {
    userId: 'user-1',
    tenantId: 'tenant-A', // set by TenantContextGuard
    tenantIds: ['tenant-A'],
    globalRole: 'USER',
    isImpersonated: false,
    appAccess: null,
    ...overrides,
  };
}

function buildContext(options: {
  params?: Record<string, string>;
  body?: Record<string, any>;
  query?: Record<string, any>;
  user?: Record<string, any>;
  hasMetadata?: boolean;
  metadataValue?: string | true;
}): ExecutionContext {
  const request = {
    params: options.params ?? {},
    body: options.body ?? {},
    query: options.query ?? {},
    user: options.user ?? buildUser(),
  };

  return {
    switchToHttp: () => ({
      getRequest: () => request,
    }),
    getHandler: () => ({}),
    getClass: () => ({}),
    _request: request,
  } as any;
}

// ─── Spec ─────────────────────────────────────────────────────────────────────

describe('ProductContextGuard', () => {
  let guard: ProductContextGuard;
  let prisma: jest.Mocked<Pick<PrismaService, 'subscriptionItem'>>;
  let reflector: { getAllAndOverride: jest.Mock };
  let registry: { getProductByCode: jest.Mock };

  beforeEach(async () => {
    prisma = {
      subscriptionItem: {
        findFirst: jest.fn(),
      },
    } as any;

    reflector = { getAllAndOverride: jest.fn() };

    registry = { getProductByCode: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ProductContextGuard,
        { provide: Reflector, useValue: reflector },
        { provide: PrismaService, useValue: prisma },
        { provide: ProductRegistryService, useValue: registry },
      ],
    }).compile();

    guard = module.get<ProductContextGuard>(ProductContextGuard);
  });

  // Helper to activate the guard (simulate @RequireProductContext())
  const requireProduct = (code?: string) => {
    reflector.getAllAndOverride.mockReturnValue(code ?? true);
  };

  // ─── 1. Product resolution — valid URL productCode ───────────────────────

  it('1: should allow when URL productCode is valid and tenant is entitled', async () => {
    requireProduct();
    registry.getProductByCode.mockReturnValue(PRODUCT_A);
    (prisma.subscriptionItem.findFirst as jest.Mock).mockResolvedValue(
      activeItem,
    );

    const ctx = buildContext({ params: { productCode: 'VMBILLX' } });
    const result = await guard.canActivate(ctx);

    expect(result).toBe(true);
    expect(registry.getProductByCode).toHaveBeenCalledWith('VMBILLX');
  });

  it('2: should normalize lowercase productCode from URL to uppercase', async () => {
    requireProduct();
    registry.getProductByCode.mockReturnValue(PRODUCT_A);
    (prisma.subscriptionItem.findFirst as jest.Mock).mockResolvedValue(
      activeItem,
    );

    const ctx = buildContext({ params: { productCode: 'vmbillx' } });
    await guard.canActivate(ctx);

    expect(registry.getProductByCode).toHaveBeenCalledWith('VMBILLX');
  });

  it('3: should throw NotFoundException for unknown product code', async () => {
    requireProduct();
    registry.getProductByCode.mockReturnValue(undefined);

    const ctx = buildContext({ params: { productCode: 'UNKNOWN' } });
    await expect(guard.canActivate(ctx)).rejects.toThrow(NotFoundException);
    expect(prisma.subscriptionItem.findFirst).not.toHaveBeenCalled();
  });

  it('4: should throw ForbiddenException for inactive product (before entitlement check)', async () => {
    requireProduct();
    registry.getProductByCode.mockReturnValue(PRODUCT_INACTIVE);

    const ctx = buildContext({ params: { productCode: 'VMLEGACY' } });
    await expect(guard.canActivate(ctx)).rejects.toThrow(ForbiddenException);
    expect(prisma.subscriptionItem.findFirst).not.toHaveBeenCalled();
  });

  it('5: should throw BadRequestException when no productCode in URL and no decorator code', async () => {
    requireProduct(); // true (no specific code)
    registry.getProductByCode.mockReturnValue(undefined);

    // No :productCode in URL, decorator has no specific code
    const ctx = buildContext({ params: {} });
    await expect(guard.canActivate(ctx)).rejects.toThrow(BadRequestException);
    expect(registry.getProductByCode).not.toHaveBeenCalled();
  });

  it('6: should NOT accept productCode from request body', async () => {
    requireProduct(); // no URL, no decorator code
    registry.getProductByCode.mockReturnValue(undefined);

    const ctx = buildContext({ body: { productCode: 'VMBILLX' } });
    // No URL param — should 400, ignoring body
    await expect(guard.canActivate(ctx)).rejects.toThrow(BadRequestException);
  });

  it('7: should NOT accept productCode from query string', async () => {
    requireProduct();
    registry.getProductByCode.mockReturnValue(undefined);

    const ctx = buildContext({ query: { productCode: 'VMBILLX' } });
    await expect(guard.canActivate(ctx)).rejects.toThrow(BadRequestException);
  });

  // ─── 8–10. Tenant context dependency ────────────────────────────────────

  it('8: should allow when canonical tenant context exists (req.user.tenantId)', async () => {
    requireProduct();
    registry.getProductByCode.mockReturnValue(PRODUCT_A);
    (prisma.subscriptionItem.findFirst as jest.Mock).mockResolvedValue(
      activeItem,
    );

    const ctx = buildContext({
      params: { productCode: 'VMBILLX' },
      user: buildUser({ tenantId: 'tenant-A' }),
    });
    const result = await guard.canActivate(ctx);
    expect(result).toBe(true);
  });

  it('9: should throw BadRequestException when req.user.tenantId is missing (TenantContextGuard not run)', async () => {
    requireProduct();
    registry.getProductByCode.mockReturnValue(PRODUCT_A);

    const ctx = buildContext({
      params: { productCode: 'VMBILLX' },
      user: buildUser({ tenantId: undefined }), // TenantContextGuard not in pipeline
    });
    await expect(guard.canActivate(ctx)).rejects.toThrow(BadRequestException);
    expect(prisma.subscriptionItem.findFirst).not.toHaveBeenCalled();
  });

  it('10: cross-tenant: entitlement query uses req.user.tenantId, not body/query tenant', async () => {
    requireProduct();
    registry.getProductByCode.mockReturnValue(PRODUCT_A);
    (prisma.subscriptionItem.findFirst as jest.Mock).mockResolvedValue(null);

    const ctx = buildContext({
      params: { productCode: 'VMBILLX' },
      body: { tenantId: 'tenant-B-from-body' }, // must be ignored
      query: { tenantId: 'tenant-B-from-query' }, // must be ignored
      user: buildUser({ tenantId: 'tenant-A', appAccess: ['vmbillx'] }),
    });
    // Falls through to legacy appAccess since no SubscriptionItem
    await guard.canActivate(ctx);

    // Verify the DB query used tenant-A (from user.tenantId), not tenant-B
    expect(prisma.subscriptionItem.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          platformSubscription: { tenantId: 'tenant-A' },
        }),
      }),
    );
  });

  // ─── 11–20. Entitlement ──────────────────────────────────────────────────

  it('11: active item with future endDate → allowed', async () => {
    requireProduct();
    registry.getProductByCode.mockReturnValue(PRODUCT_A);
    (prisma.subscriptionItem.findFirst as jest.Mock).mockResolvedValue(
      activeItem,
    );

    const ctx = buildContext({ params: { productCode: 'VMBILLX' } });
    expect(await guard.canActivate(ctx)).toBe(true);
  });

  it('12: active item with endDate just in the future (today boundary) → allowed', async () => {
    requireProduct();
    registry.getProductByCode.mockReturnValue(PRODUCT_A);
    (prisma.subscriptionItem.findFirst as jest.Mock).mockResolvedValue(
      activeItemToday,
    );

    const ctx = buildContext({ params: { productCode: 'VMBILLX' } });
    expect(await guard.canActivate(ctx)).toBe(true);
  });

  it('13: active item but endDate in the past → denied (guard passes endDate gte filter, DB returns null)', async () => {
    requireProduct();
    registry.getProductByCode.mockReturnValue(PRODUCT_A);
    // DB respects the endDate: { gte: now } filter and returns null for expired items
    (prisma.subscriptionItem.findFirst as jest.Mock).mockResolvedValue(null);

    const ctx = buildContext({
      params: { productCode: 'VMBILLX' },
      user: buildUser({ appAccess: null }),
    });
    await expect(guard.canActivate(ctx)).rejects.toThrow(ForbiddenException);
  });

  it('14: inactive SubscriptionItem status → guard sends status=ACTIVE filter, DB returns null → denied', async () => {
    requireProduct();
    registry.getProductByCode.mockReturnValue(PRODUCT_A);
    (prisma.subscriptionItem.findFirst as jest.Mock).mockResolvedValue(null);

    const ctx = buildContext({
      params: { productCode: 'VMBILLX' },
      user: buildUser({ appAccess: null }),
    });
    await expect(guard.canActivate(ctx)).rejects.toThrow(ForbiddenException);

    // Verify guard sends status: 'ACTIVE' filter — DB is responsible for filtering
    expect(prisma.subscriptionItem.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ status: 'ACTIVE' }),
      }),
    );
  });

  it('15: cancelled item → same as inactive: guard queries status=ACTIVE, DB returns null → denied', async () => {
    requireProduct();
    registry.getProductByCode.mockReturnValue(PRODUCT_A);
    (prisma.subscriptionItem.findFirst as jest.Mock).mockResolvedValue(null);

    const ctx = buildContext({
      params: { productCode: 'VMBILLX' },
      user: buildUser({ appAccess: null }),
    });
    await expect(guard.canActivate(ctx)).rejects.toThrow(ForbiddenException);
  });

  it('16: no SubscriptionItem → legacy fallback is evaluated', async () => {
    requireProduct();
    registry.getProductByCode.mockReturnValue(PRODUCT_A);
    (prisma.subscriptionItem.findFirst as jest.Mock).mockResolvedValue(null);

    const ctx = buildContext({
      params: { productCode: 'VMBILLX' },
      user: buildUser({ appAccess: ['vmbillx'] }),
    });
    const result = await guard.canActivate(ctx);
    expect(result).toBe(true); // legacy appAccess saves it
  });

  it('17: no SubscriptionItem but legacy appAccess contains product → allowed', async () => {
    requireProduct();
    registry.getProductByCode.mockReturnValue(PRODUCT_A);
    (prisma.subscriptionItem.findFirst as jest.Mock).mockResolvedValue(null);

    const ctx = buildContext({
      params: { productCode: 'VMBILLX' },
      user: buildUser({ appAccess: ['vmbillx', 'vmtaskx'] }),
    });
    expect(await guard.canActivate(ctx)).toBe(true);
  });

  it('18: no SubscriptionItem and legacy appAccess does not contain product → denied 403', async () => {
    requireProduct();
    registry.getProductByCode.mockReturnValue(PRODUCT_B);
    (prisma.subscriptionItem.findFirst as jest.Mock).mockResolvedValue(null);

    const ctx = buildContext({
      params: { productCode: 'VMTASKX' },
      user: buildUser({ appAccess: ['vmbillx'] }), // only billx, not taskx
    });
    await expect(guard.canActivate(ctx)).rejects.toThrow(ForbiddenException);
  });

  it('19: [SECURITY] Tenant A entitlement does NOT grant Tenant B access', async () => {
    requireProduct();
    registry.getProductByCode.mockReturnValue(PRODUCT_A);
    // DB correctly scopes by tenantId; simulate Tenant B having no entitlement
    (prisma.subscriptionItem.findFirst as jest.Mock).mockResolvedValue(null);

    const ctx = buildContext({
      params: { productCode: 'VMBILLX' },
      user: buildUser({ tenantId: 'tenant-B', appAccess: null }),
    });
    await expect(guard.canActivate(ctx)).rejects.toThrow(ForbiddenException);

    // Confirm query scoped to tenant-B, not tenant-A
    expect(prisma.subscriptionItem.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          platformSubscription: { tenantId: 'tenant-B' },
        }),
      }),
    );
  });

  it('20: [SECURITY] Product A entitlement does NOT grant Product B access', async () => {
    requireProduct();
    registry.getProductByCode.mockReturnValue(PRODUCT_B);
    // No SubscriptionItem for product B
    (prisma.subscriptionItem.findFirst as jest.Mock).mockResolvedValue(null);

    const ctx = buildContext({
      params: { productCode: 'VMTASKX' },
      user: buildUser({ appAccess: null }),
    });
    await expect(guard.canActivate(ctx)).rejects.toThrow(ForbiddenException);
  });

  // ─── 21–23. SUPER_ADMIN bypass ───────────────────────────────────────────

  it('21: non-impersonated SUPER_ADMIN bypasses entitlement DB lookup', async () => {
    requireProduct();
    registry.getProductByCode.mockReturnValue(PRODUCT_A);

    const ctx = buildContext({
      params: { productCode: 'VMBILLX' },
      user: buildUser({ globalRole: 'SUPER_ADMIN', isImpersonated: false }),
    });
    const result = await guard.canActivate(ctx);

    expect(result).toBe(true);
    expect(prisma.subscriptionItem.findFirst).not.toHaveBeenCalled();
  });

  it('22: SUPER_ADMIN is still denied for inactive product', async () => {
    requireProduct();
    registry.getProductByCode.mockReturnValue(PRODUCT_INACTIVE);

    const ctx = buildContext({
      params: { productCode: 'VMLEGACY' },
      user: buildUser({ globalRole: 'SUPER_ADMIN', isImpersonated: false }),
    });
    await expect(guard.canActivate(ctx)).rejects.toThrow(ForbiddenException);
    expect(prisma.subscriptionItem.findFirst).not.toHaveBeenCalled();
  });

  it('23: SUPER_ADMIN still requires a valid canonical tenant context', async () => {
    requireProduct();
    registry.getProductByCode.mockReturnValue(PRODUCT_A);

    const ctx = buildContext({
      params: { productCode: 'VMBILLX' },
      user: buildUser({ globalRole: 'SUPER_ADMIN', tenantId: undefined }),
    });
    await expect(guard.canActivate(ctx)).rejects.toThrow(BadRequestException);
  });

  // ─── 24–27. Impersonation security ──────────────────────────────────────

  it('24: impersonated session with entitled product → allowed', async () => {
    requireProduct();
    registry.getProductByCode.mockReturnValue(PRODUCT_A);
    (prisma.subscriptionItem.findFirst as jest.Mock).mockResolvedValue(
      activeItem,
    );

    const ctx = buildContext({
      params: { productCode: 'VMBILLX' },
      user: buildUser({
        globalRole: 'SUPER_ADMIN',
        isImpersonated: true,
        tenantId: 'tenant-A',
        tenantIds: ['tenant-A'],
      }),
    });
    const result = await guard.canActivate(ctx);
    expect(result).toBe(true);
    // DB WAS called — impersonation does not bypass entitlement
    expect(prisma.subscriptionItem.findFirst).toHaveBeenCalled();
  });

  it('25: impersonated session without product entitlement → denied 403', async () => {
    requireProduct();
    registry.getProductByCode.mockReturnValue(PRODUCT_B);
    (prisma.subscriptionItem.findFirst as jest.Mock).mockResolvedValue(null);

    const ctx = buildContext({
      params: { productCode: 'VMTASKX' },
      user: buildUser({
        globalRole: 'SUPER_ADMIN',
        isImpersonated: true,
        tenantId: 'tenant-A',
        tenantIds: ['tenant-A'],
        appAccess: null,
      }),
    });
    await expect(guard.canActivate(ctx)).rejects.toThrow(ForbiddenException);
    expect(prisma.subscriptionItem.findFirst).toHaveBeenCalled();
  });

  it("26: [SECURITY] impersonation cannot use another tenant's product entitlement", async () => {
    requireProduct();
    registry.getProductByCode.mockReturnValue(PRODUCT_A);
    // Only Tenant-B has VMBILLX, but the session is impersonating Tenant-A
    (prisma.subscriptionItem.findFirst as jest.Mock).mockResolvedValue(null);

    const ctx = buildContext({
      params: { productCode: 'VMBILLX' },
      user: buildUser({
        globalRole: 'SUPER_ADMIN',
        isImpersonated: true,
        tenantId: 'tenant-A', // canonical from TenantContextGuard
        appAccess: null,
      }),
    });
    await expect(guard.canActivate(ctx)).rejects.toThrow(ForbiddenException);

    // Confirm query used tenant-A, not any other tenant
    expect(prisma.subscriptionItem.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          platformSubscription: { tenantId: 'tenant-A' },
        }),
      }),
    );
  });

  it('27: [SECURITY] impersonated session does NOT receive SUPER_ADMIN product bypass', async () => {
    requireProduct();
    registry.getProductByCode.mockReturnValue(PRODUCT_A);
    // Simulate no entitlement
    (prisma.subscriptionItem.findFirst as jest.Mock).mockResolvedValue(null);

    const ctx = buildContext({
      params: { productCode: 'VMBILLX' },
      user: buildUser({
        globalRole: 'SUPER_ADMIN', // has SUPER_ADMIN role but IS impersonated
        isImpersonated: true,
        appAccess: null,
      }),
    });
    // Must NOT bypass — must hit the DB
    await expect(guard.canActivate(ctx)).rejects.toThrow(ForbiddenException);
    expect(prisma.subscriptionItem.findFirst).toHaveBeenCalled();
  });

  // ─── 28–31. Context propagation ─────────────────────────────────────────

  it('28: req.resolvedProductCode is set to normalized uppercase after success', async () => {
    requireProduct();
    registry.getProductByCode.mockReturnValue(PRODUCT_A);
    (prisma.subscriptionItem.findFirst as jest.Mock).mockResolvedValue(
      activeItem,
    );

    const ctx = buildContext({ params: { productCode: 'vmbillx' } });
    await guard.canActivate(ctx);

    const req = ctx.switchToHttp().getRequest();
    expect(req.resolvedProductCode).toBe('VMBILLX');
  });

  it('29: req.resolvedProductId is set to the DB Product.id after success', async () => {
    requireProduct();
    registry.getProductByCode.mockReturnValue(PRODUCT_A);
    (prisma.subscriptionItem.findFirst as jest.Mock).mockResolvedValue(
      activeItem,
    );

    const ctx = buildContext({ params: { productCode: 'VMBILLX' } });
    await guard.canActivate(ctx);

    const req = ctx.switchToHttp().getRequest();
    expect(req.resolvedProductId).toBe('prod-id-A');
  });

  it('30: context is not set on the request when guard denies', async () => {
    requireProduct();
    registry.getProductByCode.mockReturnValue(PRODUCT_A);
    (prisma.subscriptionItem.findFirst as jest.Mock).mockResolvedValue(null);

    const ctx = buildContext({
      params: { productCode: 'VMBILLX' },
      user: buildUser({ appAccess: null }),
    });
    try {
      await guard.canActivate(ctx);
    } catch {
      // expected denial
    }
    const req = ctx.switchToHttp().getRequest();
    expect(req.resolvedProductCode).toBeUndefined();
    expect(req.resolvedProductId).toBeUndefined();
  });

  it('31: ProductContextStorage.get() returns null outside of run() scope (guard ALS limitation)', () => {
    // Outside any request context, storage should return null
    expect(ProductContextStorage.get()).toBeNull();
    expect(ProductContextStorage.getProductCode()).toBeNull();
    expect(ProductContextStorage.getProductId()).toBeNull();
  });

  // ─── 32. Opt-in behaviour ────────────────────────────────────────────────

  it('32: no @RequireProductContext metadata → guard passes through without any checks', async () => {
    // No metadata — reflector returns undefined
    reflector.getAllAndOverride.mockReturnValue(undefined);

    const ctx = buildContext({ params: {} });
    const result = await guard.canActivate(ctx);

    expect(result).toBe(true);
    expect(registry.getProductByCode).not.toHaveBeenCalled();
    expect(prisma.subscriptionItem.findFirst).not.toHaveBeenCalled();
  });

  // ─── Decorator-code fallback (bonus) ────────────────────────────────────

  it('bonus: decorator product code used when no URL :productCode param', async () => {
    // Decorator specifies 'VMBILLX'
    reflector.getAllAndOverride.mockReturnValue('VMBILLX');
    registry.getProductByCode.mockReturnValue(PRODUCT_A);
    (prisma.subscriptionItem.findFirst as jest.Mock).mockResolvedValue(
      activeItem,
    );

    const ctx = buildContext({ params: {} }); // no URL productCode
    const result = await guard.canActivate(ctx);

    expect(result).toBe(true);
    expect(registry.getProductByCode).toHaveBeenCalledWith('VMBILLX');
  });

  it('bonus: URL :productCode takes precedence over decorator code', async () => {
    // Decorator says VMTASKX, URL says VMBILLX
    reflector.getAllAndOverride.mockReturnValue('VMTASKX');
    registry.getProductByCode.mockReturnValue(PRODUCT_A);
    (prisma.subscriptionItem.findFirst as jest.Mock).mockResolvedValue(
      activeItem,
    );

    const ctx = buildContext({ params: { productCode: 'VMBILLX' } }); // URL wins
    await guard.canActivate(ctx);

    expect(registry.getProductByCode).toHaveBeenCalledWith('VMBILLX');
  });
});
