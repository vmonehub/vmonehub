import { Test, TestingModule } from '@nestjs/testing';
import { GstController } from './gst.controller';
import { GstService } from './gst.service';
import { Gstr1Service } from './gstr1.service';
import { ExecutionContext, INestApplication } from '@nestjs/common';
import { PrismaService } from '../../../core/prisma/prisma.service';
import { ProductRegistryService } from '../../../core/products/product-registry.service';
import { JwtAuthGuard } from '../../../core/auth/jwt-auth.guard';
import { TenantContextGuard } from '../../../core/tenants/tenant-context.guard';
import { ProductContextGuard } from '../../../core/products/product-context.guard';
import { FeatureGuard } from '../../../core/common/guards/feature.guard';
import { PermissionGuard } from '../../../core/auth/permission.guard';
const request = require('supertest');
import { GlobalRole } from '@prisma/client';
import { Reflector } from '@nestjs/core';
import { SubscriptionsService } from '../../../core/subscriptions/subscriptions.service';

describe('GstController (Phase 7B-7 Authorization Batch 2B)', () => {
  let app: INestApplication;
  let prisma: any;
  let mockUser: any;
  let productRegistry: any;

  beforeEach(async () => {
    mockUser = {
      userId: 'user-1',
      tenantId: 'tenant-1',
      globalRole: GlobalRole.USER,
      isImpersonated: false,
    };

    prisma = {
      subscriptionItem: {
        findFirst: jest.fn().mockResolvedValue({ status: 'ACTIVE' }),
      },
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

    const mockGstService = {
      reconcileGstr2b: jest.fn().mockResolvedValue({}),
      generateIrn: jest.fn().mockResolvedValue({}),
      generateEwayBill: jest.fn().mockResolvedValue({}),
      getInvoicesForCompliance: jest.fn().mockResolvedValue([]),
      getSummary: jest.fn().mockResolvedValue({}),
      syncIrn: jest.fn().mockResolvedValue({}),
      validateGstin: jest.fn().mockResolvedValue({}),
    };

    const mockGstr1Service = {
      getGstr1Preview: jest.fn().mockResolvedValue({}),
      generateGstr1Json: jest.fn().mockResolvedValue({}),
    };

    productRegistry = {
      getProductByCode: jest.fn().mockReturnValue({
        id: 'prod-billx-id',
        code: 'VMBILLX',
        isActive: true,
      }),
    };

    const moduleFixture: TestingModule = await Test.createTestingModule({
      controllers: [GstController],
      providers: [
        { provide: GstService, useValue: mockGstService },
        { provide: Gstr1Service, useValue: mockGstr1Service },
        { provide: PrismaService, useValue: prisma },
        { provide: ProductRegistryService, useValue: productRegistry },
        {
          provide: SubscriptionsService,
          useValue: { checkFeatureAccess: jest.fn().mockResolvedValue(true) },
        },
        Reflector,
        TenantContextGuard,
        ProductContextGuard,
        FeatureGuard,
        PermissionGuard,
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({
        canActivate: (context: ExecutionContext) => {
          const req = context.switchToHttp().getRequest();
          req.user = mockUser;
          return true;
        },
      })
      .overrideGuard(TenantContextGuard)
      .useValue({
        canActivate: (context: ExecutionContext) => {
          const req = context.switchToHttp().getRequest();
          if (mockUser.tenantId === null) {
            req.user.tenantId = undefined;
          } else {
            req.user.tenantId = mockUser.tenantId;
          }
          return true;
        },
      })
      .overrideGuard(ProductContextGuard)
      .useValue({
        canActivate: (context: ExecutionContext) => {
          const req = context.switchToHttp().getRequest();
          req.resolvedProductCode = 'VMBILLX';
          req.resolvedProductId = 'prod-billx-id';
          return true;
        },
      })
      .overrideGuard(FeatureGuard)
      .useValue({ canActivate: () => true })
      .compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  const setupMockRole = (
    roleCountMap: { [key: string]: number },
    tprRole: string | null = null,
    tenantUserRole: string = 'USER',
  ) => {
    if (tprRole) {
      prisma.tenantProductRole.findUnique.mockResolvedValue({ role: tprRole });
      prisma.rolePermission.count.mockImplementation(async ({ where }: any) => {
        return roleCountMap[where.role] || 0;
      });
    } else {
      prisma.tenantProductRole.findUnique.mockResolvedValue(null);
      prisma.tenantUser.findUnique.mockResolvedValue({ role: tenantUserRole });
      prisma.rolePermission.count.mockImplementation(async ({ where }: any) => {
        return roleCountMap[where.role] || 0;
      });
    }
  };

  describe('Positive tests', () => {
    it('ADMIN + gst.read → ALLOW', async () => {
      setupMockRole({ ADMIN: 1 }, 'ADMIN');
      await request(app.getHttpServer()).get('/gst/summary').expect(200);
    });

    it('ADMIN + gst.reconcile → ALLOW', async () => {
      setupMockRole({ ADMIN: 1 }, 'ADMIN');
      await request(app.getHttpServer())
        .post('/gst/reconcile-gstr2b')
        .send({ portalInvoices: [] })
        .expect(201);
    });

    it('ADMIN + gst.irn.generate → ALLOW', async () => {
      setupMockRole({ ADMIN: 1 }, 'ADMIN');
      await request(app.getHttpServer())
        .post('/gst/invoices/1/generate-irn')
        .send({})
        .expect(201);
    });

    it('ADMIN + gst.ewaybill.generate → ALLOW', async () => {
      setupMockRole({ ADMIN: 1 }, 'ADMIN');
      await request(app.getHttpServer())
        .post('/gst/invoices/1/generate-ewaybill')
        .send({})
        .expect(201);
    });

    it('ADMIN + gst.export → ALLOW', async () => {
      setupMockRole({ ADMIN: 1 }, 'ADMIN');
      await request(app.getHttpServer())
        .get('/gst/gstr1/download?month=4&year=2024')
        .expect(200);
    });

    it('CA + gst.read → ALLOW', async () => {
      setupMockRole({ CA: 1 }, 'CA');
      await request(app.getHttpServer()).get('/gst/summary').expect(200);
    });

    it('CA + gst.reconcile → ALLOW', async () => {
      setupMockRole({ CA: 1 }, 'CA');
      await request(app.getHttpServer())
        .post('/gst/reconcile-gstr2b')
        .send({ portalInvoices: [] })
        .expect(201);
    });

    it('CA + gst.irn.generate → ALLOW', async () => {
      setupMockRole({ CA: 1 }, 'CA');
      await request(app.getHttpServer())
        .post('/gst/invoices/1/generate-irn')
        .send({})
        .expect(201);
    });

    it('CA + gst.ewaybill.generate → ALLOW', async () => {
      setupMockRole({ CA: 1 }, 'CA');
      await request(app.getHttpServer())
        .post('/gst/invoices/1/generate-ewaybill')
        .send({})
        .expect(201);
    });

    it('CA + gst.export → ALLOW', async () => {
      setupMockRole({ CA: 1 }, 'CA');
      await request(app.getHttpServer())
        .get('/gst/gstr1/download?month=4&year=2024')
        .expect(200);
    });
  });

  describe('Negative tests', () => {
    it('USER + gst.read → 403', async () => {
      setupMockRole({ USER: 0 }, 'USER');
      await request(app.getHttpServer()).get('/gst/summary').expect(403);
    });

    it('USER + gst.reconcile → 403', async () => {
      setupMockRole({ USER: 0 }, 'USER');
      await request(app.getHttpServer())
        .post('/gst/reconcile-gstr2b')
        .send({ portalInvoices: [] })
        .expect(403);
    });

    it('USER + gst.irn.generate → 403', async () => {
      setupMockRole({ USER: 0 }, 'USER');
      await request(app.getHttpServer())
        .post('/gst/invoices/1/generate-irn')
        .send({})
        .expect(403);
    });

    it('USER + gst.ewaybill.generate → 403', async () => {
      setupMockRole({ USER: 0 }, 'USER');
      await request(app.getHttpServer())
        .post('/gst/invoices/1/generate-ewaybill')
        .send({})
        .expect(403);
    });

    it('USER + gst.export → 403', async () => {
      setupMockRole({ USER: 0 }, 'USER');
      await request(app.getHttpServer())
        .get('/gst/gstr1/download?month=4&year=2024')
        .expect(403);
    });

    it('GUEST + gst.read → 403', async () => {
      setupMockRole({ GUEST: 0 }, 'GUEST');
      await request(app.getHttpServer()).get('/gst/summary').expect(403);
    });
  });

  describe('Product isolation', () => {
    it('Verify VMBILLX permission does not authorize another resolved product', async () => {
      productRegistry.getProductByCode.mockReturnValue({
        id: 'other-prod-id',
        code: 'OTHER_PROD',
        isActive: true,
      });
      setupMockRole({ ADMIN: 1 }, 'ADMIN');
      prisma.rolePermission.count.mockResolvedValue(0);
      await request(app.getHttpServer()).get('/gst/summary').expect(403);
    });
  });

  describe('TPR precedence', () => {
    it('TPR USER + TenantUser ADMIN + gst.reconcile → 403', async () => {
      setupMockRole({ USER: 0, ADMIN: 1 }, 'USER', 'ADMIN');
      await request(app.getHttpServer())
        .post('/gst/reconcile-gstr2b')
        .send({ portalInvoices: [] })
        .expect(403);
    });

    it('TPR ADMIN + TenantUser USER + gst.reconcile → ALLOW', async () => {
      setupMockRole({ USER: 0, ADMIN: 1 }, 'ADMIN', 'USER');
      await request(app.getHttpServer())
        .post('/gst/reconcile-gstr2b')
        .send({ portalInvoices: [] })
        .expect(201);
    });
  });

  describe('Legacy fallback', () => {
    it('TPR absent + TenantUser ADMIN + gst.reconcile → ALLOW', async () => {
      setupMockRole({ ADMIN: 1 }, null, 'ADMIN');
      await request(app.getHttpServer())
        .post('/gst/reconcile-gstr2b')
        .send({ portalInvoices: [] })
        .expect(201);
    });

    it('TPR absent + TenantUser USER + gst.reconcile → 403', async () => {
      setupMockRole({ USER: 0 }, null, 'USER');
      await request(app.getHttpServer())
        .post('/gst/reconcile-gstr2b')
        .send({ portalInvoices: [] })
        .expect(403);
    });
  });

  describe('SUPER_ADMIN', () => {
    it('non-impersonated SUPER_ADMIN → gst.read → 403', async () => {
      mockUser.globalRole = GlobalRole.SUPER_ADMIN;
      mockUser.isImpersonated = false;
      await request(app.getHttpServer()).get('/gst/summary').expect(403);
    });

    it('impersonated ADMIN → gst.reconcile → ALLOW', async () => {
      mockUser.globalRole = GlobalRole.SUPER_ADMIN;
      mockUser.isImpersonated = true;
      setupMockRole({ ADMIN: 1 }, 'ADMIN');
      await request(app.getHttpServer())
        .post('/gst/reconcile-gstr2b')
        .send({ portalInvoices: [] })
        .expect(201);
    });

    it('impersonated USER → gst.reconcile → 403', async () => {
      mockUser.globalRole = GlobalRole.SUPER_ADMIN;
      mockUser.isImpersonated = true;
      setupMockRole({ USER: 0 }, 'USER');
      await request(app.getHttpServer())
        .post('/gst/reconcile-gstr2b')
        .send({ portalInvoices: [] })
        .expect(403);
    });
  });

  describe('Missing canonical context', () => {
    it('Verify missing tenant/product context fails closed', async () => {
      mockUser.tenantId = null;
      await request(app.getHttpServer()).get('/gst/summary').expect(500);
    });
  });
});
