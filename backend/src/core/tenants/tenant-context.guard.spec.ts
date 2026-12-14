import { Test, TestingModule } from '@nestjs/testing';
import {
  ExecutionContext,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { TenantContextGuard } from './tenant-context.guard';
import { PrismaService } from '../prisma/prisma.service';
import { REQUIRE_TENANT_CONTEXT_KEY } from './require-tenant-context.decorator';

/**
 * TenantContextGuard unit tests.
 *
 * Tests cover Phase 7B-2 requirements:
 *  1.  Valid URL tenant — allowed
 *  2.  Unauthorized tenant — 403
 *  3.  Matching URL + header — allowed
 *  4.  Mismatching URL + header — 400
 *  5.  Missing tenant context — 400
 *  6.  Body tenant cannot override URL (canonical tenantId = URL)
 *  7.  Query tenant cannot override URL (canonical tenantId = URL)
 *  8.  Cross-tenant isolation — URL and header manipulation rejected
 *  9.  Context propagation — req.user.tenantId and req.resolvedTenantId set
 * 10.  Public endpoint (no @RequireTenantContext) — passes through
 * 11.  SUPER_ADMIN bypasses membership check
 * 12.  Impersonated session bypasses membership check
 */

// Helper to build a minimal mock ExecutionContext
function buildContext(options: {
  params?: Record<string, string>;
  headers?: Record<string, string>;
  body?: Record<string, string>;
  query?: Record<string, string>;
  user?: Record<string, any>;
  requireTenant?: boolean;
}): ExecutionContext {
  const request = {
    params: options.params ?? {},
    headers: options.headers ?? {},
    body: options.body ?? {},
    query: options.query ?? {},
    user: options.user ?? {
      userId: 'user-1',
      tenantIds: ['tenant-A'],
      globalRole: 'USER',
    },
  };

  return {
    switchToHttp: () => ({
      getRequest: () => request,
    }),
    getHandler: () => ({}),
    getClass: () => ({}),
    _request: request, // for inspection after guard runs
  } as any;
}

describe('TenantContextGuard', () => {
  let guard: TenantContextGuard;
  let prisma: PrismaService;
  let reflector: Reflector;

  // Standard membership response for tenant-A / user-1
  const membershipAdmin = { role: 'ADMIN' };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TenantContextGuard,
        {
          provide: Reflector,
          useValue: {
            getAllAndOverride: jest.fn(),
          },
        },
        {
          provide: PrismaService,
          useValue: {
            tenantUser: {
              findUnique: jest.fn(),
            },
          },
        },
      ],
    }).compile();

    guard = module.get<TenantContextGuard>(TenantContextGuard);
    prisma = module.get<PrismaService>(PrismaService);
    reflector = module.get<Reflector>(Reflector);
  });

  // ─── Helper: set reflector to require tenant context ─────────────────────
  const requireTenant = () =>
    (reflector.getAllAndOverride as jest.Mock).mockReturnValue(true);

  const noTenantRequired = () =>
    (reflector.getAllAndOverride as jest.Mock).mockReturnValue(false);

  const withMembership = (membership: { role: string } | null) =>
    (prisma.tenantUser.findUnique as jest.Mock).mockResolvedValue(membership);

  // ─── Test 10: Public endpoint (no @RequireTenantContext) ─────────────────
  it('should pass through when RequireTenantContext is not set', async () => {
    noTenantRequired();
    const ctx = buildContext({});
    const result = await guard.canActivate(ctx);
    expect(result).toBe(true);
    expect(prisma.tenantUser.findUnique).not.toHaveBeenCalled();
  });

  // ─── Test 5: Missing tenant context ──────────────────────────────────────
  it('should throw 400 when no tenant context is present', async () => {
    requireTenant();
    const ctx = buildContext({
      user: { userId: 'user-1', tenantIds: ['tenant-A'], globalRole: 'USER' },
    });
    await expect(guard.canActivate(ctx)).rejects.toThrow(BadRequestException);
  });

  // ─── Test 1: Valid URL tenant — allowed ──────────────────────────────────
  it('should allow when user is member of URL tenant', async () => {
    requireTenant();
    withMembership(membershipAdmin);
    const ctx = buildContext({
      params: { tenantId: 'tenant-A' },
      user: { userId: 'user-1', tenantIds: ['tenant-A'], globalRole: 'USER' },
    });
    const result = await guard.canActivate(ctx);
    expect(result).toBe(true);
    expect(prisma.tenantUser.findUnique).toHaveBeenCalledWith({
      where: { tenantId_userId: { tenantId: 'tenant-A', userId: 'user-1' } },
      select: { role: true },
    });
  });

  // ─── Test 9: Context propagation ─────────────────────────────────────────
  it('should set req.user.tenantId and req.resolvedTenantId after successful resolution', async () => {
    requireTenant();
    withMembership(membershipAdmin);
    const ctx = buildContext({
      params: { tenantId: 'tenant-A' },
      user: { userId: 'user-1', tenantIds: ['tenant-A'], globalRole: 'USER' },
    });
    await guard.canActivate(ctx);
    const req = ctx.switchToHttp().getRequest();
    expect(req.user.tenantId).toBe('tenant-A');
    expect(req.user.role).toBe('ADMIN');
    expect(req.user.tenantRolesById['tenant-A']).toBe('ADMIN');
    expect(req.resolvedTenantId).toBe('tenant-A');
  });

  // ─── Test 2: Unauthorized tenant — 403 ───────────────────────────────────
  it('should throw 403 when user is not a member of the URL tenant', async () => {
    requireTenant();
    withMembership(null); // no membership row found
    const ctx = buildContext({
      params: { tenantId: 'tenant-B' },
      user: { userId: 'user-1', tenantIds: ['tenant-A'], globalRole: 'USER' },
    });
    await expect(guard.canActivate(ctx)).rejects.toThrow(ForbiddenException);
  });

  // ─── Test 2b: Fast-path rejection from JWT tenantIds ─────────────────────
  it('should throw 403 early (without DB query) when tenant not in JWT tenantIds', async () => {
    requireTenant();
    const ctx = buildContext({
      params: { tenantId: 'tenant-B' },
      user: { userId: 'user-1', tenantIds: ['tenant-A'], globalRole: 'USER' },
    });
    await expect(guard.canActivate(ctx)).rejects.toThrow(ForbiddenException);
    // DB should NOT be called because JWT pre-screening rejected it
    expect(prisma.tenantUser.findUnique).not.toHaveBeenCalled();
  });

  // ─── Test 3: Matching URL + header ───────────────────────────────────────
  it('should allow when URL tenant and X-Tenant-Id header match', async () => {
    requireTenant();
    withMembership(membershipAdmin);
    const ctx = buildContext({
      params: { tenantId: 'tenant-A' },
      headers: { 'x-tenant-id': 'tenant-A' },
      user: { userId: 'user-1', tenantIds: ['tenant-A'], globalRole: 'USER' },
    });
    const result = await guard.canActivate(ctx);
    expect(result).toBe(true);
  });

  // ─── Test 4: Mismatching URL + header ────────────────────────────────────
  it('should throw 400 when URL tenant and X-Tenant-Id header differ', async () => {
    requireTenant();
    const ctx = buildContext({
      params: { tenantId: 'tenant-A' },
      headers: { 'x-tenant-id': 'tenant-B' },
      user: {
        userId: 'user-1',
        tenantIds: ['tenant-A', 'tenant-B'],
        globalRole: 'USER',
      },
    });
    await expect(guard.canActivate(ctx)).rejects.toThrow(BadRequestException);
    // DB should not be called — reject at conflict detection
    expect(prisma.tenantUser.findUnique).not.toHaveBeenCalled();
  });

  // ─── Test 6: Body tenant cannot override URL ─────────────────────────────
  it('should use URL tenantId, not body tenantId, as canonical context', async () => {
    requireTenant();
    withMembership(membershipAdmin);
    const ctx = buildContext({
      params: { tenantId: 'tenant-A' },
      body: { tenantId: 'tenant-B' }, // attacker tries to escalate via body
      user: { userId: 'user-1', tenantIds: ['tenant-A'], globalRole: 'USER' },
    });
    await guard.canActivate(ctx);
    const req = ctx.switchToHttp().getRequest();
    // Canonical tenant must be tenant-A (from URL), not tenant-B (from body)
    expect(req.user.tenantId).toBe('tenant-A');
    expect(req.resolvedTenantId).toBe('tenant-A');
  });

  // ─── Test 7: Query tenant cannot override URL ─────────────────────────────
  it('should use URL tenantId, not query tenantId, as canonical context', async () => {
    requireTenant();
    withMembership(membershipAdmin);
    const ctx = buildContext({
      params: { tenantId: 'tenant-A' },
      query: { tenantId: 'tenant-B' }, // attacker tries to escalate via query
      user: { userId: 'user-1', tenantIds: ['tenant-A'], globalRole: 'USER' },
    });
    await guard.canActivate(ctx);
    const req = ctx.switchToHttp().getRequest();
    expect(req.user.tenantId).toBe('tenant-A');
  });

  // ─── Test 8: Cross-tenant isolation — URL manipulation ───────────────────
  it('should deny access when user tries to access tenant-B via URL but is only member of tenant-A', async () => {
    requireTenant();
    withMembership(null);
    const ctx = buildContext({
      params: { tenantId: 'tenant-B' },
      user: { userId: 'user-1', tenantIds: ['tenant-A'], globalRole: 'USER' },
    });
    await expect(guard.canActivate(ctx)).rejects.toThrow(ForbiddenException);
  });

  // ─── Test 8b: Cross-tenant isolation — header manipulation ───────────────
  it('should deny access when user tries to access tenant-B via header but is only member of tenant-A', async () => {
    requireTenant();
    withMembership(null);
    const ctx = buildContext({
      // No URL param — legacy header-only route
      headers: { 'x-tenant-id': 'tenant-B' },
      user: { userId: 'user-1', tenantIds: ['tenant-A'], globalRole: 'USER' },
    });
    await expect(guard.canActivate(ctx)).rejects.toThrow(ForbiddenException);
  });

  // ─── Test 11: SUPER_ADMIN bypass ─────────────────────────────────────────
  it('should allow SUPER_ADMIN without DB membership check', async () => {
    requireTenant();
    const ctx = buildContext({
      params: { tenantId: 'any-tenant' },
      user: { userId: 'admin-1', tenantIds: [], globalRole: 'SUPER_ADMIN' },
    });
    const result = await guard.canActivate(ctx);
    expect(result).toBe(true);
    expect(prisma.tenantUser.findUnique).not.toHaveBeenCalled();
    const req = ctx.switchToHttp().getRequest();
    expect(req.user.tenantId).toBe('any-tenant');
  });

  // ─── Test 12: Impersonated session bypass ────────────────────────────────
  it('should allow impersonated sessions without DB membership check', async () => {
    requireTenant();
    const ctx = buildContext({
      params: { tenantId: 'tenant-A' },
      user: {
        userId: 'admin-1',
        tenantIds: ['tenant-A'],
        globalRole: 'SUPER_ADMIN',
        isImpersonated: true,
      },
    });
    const result = await guard.canActivate(ctx);
    expect(result).toBe(true);
    const req = ctx.switchToHttp().getRequest();
    expect(req.user.tenantId).toBe('tenant-A');
  });

  // ─── CRITICAL: Impersonation cross-tenant boundary tests ─────────────────

  it('[SECURITY] should allow impersonated session for the correct tenant (Tenant-A → Tenant-A)', async () => {
    requireTenant();
    const ctx = buildContext({
      params: { tenantId: 'tenant-A' },
      user: {
        userId: 'admin-1',
        tenantIds: ['tenant-A'], // impersonation scoped to tenant-A
        globalRole: 'SUPER_ADMIN',
        isImpersonated: true,
      },
    });
    const result = await guard.canActivate(ctx);
    expect(result).toBe(true);
    expect(prisma.tenantUser.findUnique).not.toHaveBeenCalled();
    const req = ctx.switchToHttp().getRequest();
    expect(req.user.tenantId).toBe('tenant-A');
  });

  it('[SECURITY] should deny impersonated session accessing a different tenant (Tenant-A session → Tenant-B URL)', async () => {
    requireTenant();
    const ctx = buildContext({
      params: { tenantId: 'tenant-B' }, // attacker changes URL to tenant-B
      user: {
        userId: 'admin-1',
        tenantIds: ['tenant-A'], // impersonation was scoped to tenant-A only
        globalRole: 'SUPER_ADMIN',
        isImpersonated: true,
      },
    });
    await expect(guard.canActivate(ctx)).rejects.toThrow(ForbiddenException);
    expect(prisma.tenantUser.findUnique).not.toHaveBeenCalled();
  });

  it('[SECURITY] impersonation with empty tenantIds should be denied for any tenant', async () => {
    requireTenant();
    const ctx = buildContext({
      params: { tenantId: 'tenant-A' },
      user: {
        userId: 'admin-1',
        tenantIds: [], // malformed/empty scope
        globalRole: 'SUPER_ADMIN',
        isImpersonated: true,
      },
    });
    await expect(guard.canActivate(ctx)).rejects.toThrow(ForbiddenException);
  });

  // ─── Phase 7B-9A: Role Namespace Regression Tests ────────────────────────

  it('[SECURITY] globalRole survives TenantContextGuard injection', async () => {
    requireTenant();
    withMembership({ role: 'MEMBER' });
    const ctx = buildContext({
      params: { tenantId: 'tenant-A' },
      user: {
        userId: 'admin-1',
        tenantIds: ['tenant-A'],
        globalRole: 'SUPER_ADMIN',
      },
    });
    await guard.canActivate(ctx);
    const req = ctx.switchToHttp().getRequest();
    // Tenant role is injected (SUPER_ADMIN gets ADMIN bypass)
    expect(req.user.role).toBe('ADMIN');
    // Global role MUST remain SUPER_ADMIN
    expect(req.user.globalRole).toBe('SUPER_ADMIN');
  });
});
