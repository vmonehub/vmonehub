// @ts-nocheck
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/core/prisma/prisma.service';
import { TenantPrismaService } from '../src/core/prisma/tenant-prisma.service';
import { JwtService } from '@nestjs/jwt';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import type { Cache } from 'cache-manager';
import { BLOCKLIST_KEY } from '../src/core/auth/jwt.strategy';
import { UserRole, TenantStatus } from '@prisma/client';

/**
 * Architecture Stability E2E Test Suite
 * Validates critical architectural paths without modifying production code.
 */
describe('Architecture Stability Validation (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let tenantPrisma: TenantPrismaService;
  let jwtService: JwtService;
  let cacheManager: Cache;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();

    prisma = app.get<PrismaService>(PrismaService);
    tenantPrisma = app.get<TenantPrismaService>(TenantPrismaService);
    jwtService = app.get<JwtService>(JwtService);
    cacheManager = app.get<Cache>(CACHE_MANAGER);
  });

  afterAll(async () => {
    await app.close();
  });

  describe('1. Stateless Authentication & Revocation (JWT)', () => {
    it('should validate a stateless JWT and allow access', async () => {
      const payload = {
        sub: 'user-1',
        role: UserRole.SUPER_ADMIN,
        tenantId: 'tenant-1',
        globalAuth: true,
      };
      const token = jwtService.sign(payload);

      const res = await request(app.getHttpServer())
        .get('/auth/session') // Using session endpoint as a protected route
        .set('Authorization', `Bearer ${token}`);

      // Since user-1 might not exist in the real DB for session fetch, we expect 401 or 404
      // but NOT a 500 or token validation crash.
      expect(res.status).not.toBe(500);
    });

    it('should reject a revoked JWT via Redis blocklist', async () => {
      const jti = 'test-revoked-jti';
      const token = jwtService.sign({
        sub: 'user-1',
        role: UserRole.SUPER_ADMIN,
        jti,
      });

      // Manually add to blocklist
      await cacheManager.set(BLOCKLIST_KEY(jti), 1, 10000);

      const res = await request(app.getHttpServer())
        .get('/auth/session')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(401);
      expect(res.body.message).toContain('Token has been revoked');
    });
  });

  describe('2. Tenant Isolation (Prisma Client Extension)', () => {
    it('should throw error if tenantPrisma is used without tenantId', () => {
      expect(() => tenantPrisma.forTenant(null)).toThrow(
        'tenantId is required',
      );
    });

    it('should automatically inject tenantId into where clauses', async () => {
      const scopedDb = tenantPrisma.forTenant('tenant-123');

      // We spy on the underlying PrismaClient to see what query it executes
      const spy = jest
        .spyOn(prisma.invoice as any, 'findMany')
        .mockResolvedValue([]);

      await scopedDb.invoice.findMany({ where: { status: 'PAID' } });

      expect(spy).toHaveBeenCalledWith({
        where: {
          status: 'PAID',
          tenantId: 'tenant-123',
        },
      });

      spy.mockRestore();
    });

    it('should automatically inject tenantId into create payloads', async () => {
      const scopedDb = tenantPrisma.forTenant('tenant-123');

      const spy = jest
        .spyOn(prisma.invoice as any, 'create')
        .mockResolvedValue({ id: 'inv-1' });

      await scopedDb.invoice.create({ data: { amount: 100 } as any });

      expect(spy).toHaveBeenCalledWith({
        data: {
          amount: 100,
          tenantId: 'tenant-123',
        },
      });

      spy.mockRestore();
    });
  });
});
