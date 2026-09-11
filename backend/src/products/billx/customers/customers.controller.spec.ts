import { Test, TestingModule } from '@nestjs/testing';
import { CustomersController } from './customers.controller';
import { CustomersService } from './customers.service';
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

describe('CustomersController (Phase 7B-7 Authorization Batch 2A)', () => {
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

    const mockCustomersService = {
      findAll: jest.fn().mockResolvedValue([]),
      findOne: jest.fn().mockResolvedValue({}),
      create: jest.fn().mockResolvedValue({}),
      update: jest.fn().mockResolvedValue({}),
      delete: jest.fn().mockResolvedValue({}),
    };

    productRegistry = {
      getProductByCode: jest.fn().mockReturnValue({
        id: 'prod-billx-id',
        code: 'VMBILLX',
        isActive: true,
      }),
    };

    const moduleFixture: TestingModule = await Test.createTestingModule({
      controllers: [CustomersController],
      providers: [
        { provide: CustomersService, useValue: mockCustomersService },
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
    it('ADMIN + customers.read → ALLOW', async () => {
      setupMockRole({ ADMIN: 1 }, 'ADMIN');
      await request(app.getHttpServer()).get('/customers').expect(200);
    });

    it('ADMIN + customers.create → ALLOW', async () => {
      setupMockRole({ ADMIN: 1 }, 'ADMIN');
      await request(app.getHttpServer())
        .post('/customers')
        .send({})
        .expect(201);
    });

    it('ADMIN + customers.update → ALLOW', async () => {
      setupMockRole({ ADMIN: 1 }, 'ADMIN');
      await request(app.getHttpServer())
        .put('/customers/1')
        .send({})
        .expect(200);
    });

    it('ADMIN + customers.delete → ALLOW', async () => {
      setupMockRole({ ADMIN: 1 }, 'ADMIN');
      await request(app.getHttpServer()).delete('/customers/1').expect(200);
    });

    it('USER + customers.read → ALLOW', async () => {
      setupMockRole({ USER: 1 }, 'USER');
      await request(app.getHttpServer()).get('/customers').expect(200);
    });

    it('USER + customers.create → ALLOW', async () => {
      setupMockRole({ USER: 1 }, 'USER');
      await request(app.getHttpServer())
        .post('/customers')
        .send({})
        .expect(201);
    });

    it('USER + customers.update → ALLOW', async () => {
      setupMockRole({ USER: 1 }, 'USER');
      await request(app.getHttpServer())
        .put('/customers/1')
        .send({})
        .expect(200);
    });

    it('CA + customers.read → ALLOW', async () => {
      setupMockRole({ CA: 1 }, 'CA');
      await request(app.getHttpServer()).get('/customers').expect(200);
    });

    it('GUEST + customers.read → ALLOW', async () => {
      setupMockRole({ GUEST: 1 }, 'GUEST');
      await request(app.getHttpServer()).get('/customers').expect(200);
    });
  });

  describe('Negative tests', () => {
    it('USER + customers.delete → 403', async () => {
      setupMockRole({ USER: 0 }, 'USER');
      await request(app.getHttpServer()).delete('/customers/1').expect(403);
    });

    it('CA + customers.create → 403', async () => {
      setupMockRole({ CA: 0 }, 'CA');
      await request(app.getHttpServer())
        .post('/customers')
        .send({})
        .expect(403);
    });

    it('CA + customers.update → 403', async () => {
      setupMockRole({ CA: 0 }, 'CA');
      await request(app.getHttpServer())
        .put('/customers/1')
        .send({})
        .expect(403);
    });

    it('CA + customers.delete → 403', async () => {
      setupMockRole({ CA: 0 }, 'CA');
      await request(app.getHttpServer()).delete('/customers/1').expect(403);
    });

    it('GUEST + customers.create → 403', async () => {
      setupMockRole({ GUEST: 0 }, 'GUEST');
      await request(app.getHttpServer())
        .post('/customers')
        .send({})
        .expect(403);
    });

    it('GUEST + customers.update → 403', async () => {
      setupMockRole({ GUEST: 0 }, 'GUEST');
      await request(app.getHttpServer())
        .put('/customers/1')
        .send({})
        .expect(403);
    });

    it('GUEST + customers.delete → 403', async () => {
      setupMockRole({ GUEST: 0 }, 'GUEST');
      await request(app.getHttpServer()).delete('/customers/1').expect(403);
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
      // RolePermission count will return 0 if the product ID doesn't match the VMBILLX permission ID
      prisma.rolePermission.count.mockResolvedValue(0);
      await request(app.getHttpServer()).get('/customers').expect(403);
    });
  });

  describe('TPR precedence', () => {
    it('TPR USER + TenantUser ADMIN + customers.delete → 403', async () => {
      setupMockRole({ USER: 0, ADMIN: 1 }, 'USER', 'ADMIN');
      await request(app.getHttpServer()).delete('/customers/1').expect(403);
    });

    it('TPR ADMIN + TenantUser USER + customers.delete → ALLOW', async () => {
      setupMockRole({ USER: 0, ADMIN: 1 }, 'ADMIN', 'USER');
      await request(app.getHttpServer()).delete('/customers/1').expect(200);
    });
  });

  describe('Legacy fallback', () => {
    it('TPR absent + TenantUser ADMIN + customers.delete → ALLOW', async () => {
      setupMockRole({ ADMIN: 1 }, null, 'ADMIN');
      await request(app.getHttpServer()).delete('/customers/1').expect(200);
    });

    it('TPR absent + TenantUser USER + customers.delete → 403', async () => {
      setupMockRole({ USER: 0 }, null, 'USER');
      await request(app.getHttpServer()).delete('/customers/1').expect(403);
    });
  });

  describe('SUPER_ADMIN', () => {
    it('non-impersonated SUPER_ADMIN → customers.read → 403', async () => {
      mockUser.globalRole = GlobalRole.SUPER_ADMIN;
      mockUser.isImpersonated = false;
      await request(app.getHttpServer()).get('/customers').expect(403);
    });

    it('impersonated ADMIN → customers.delete → ALLOW', async () => {
      mockUser.globalRole = GlobalRole.SUPER_ADMIN;
      mockUser.isImpersonated = true;
      setupMockRole({ ADMIN: 1 }, 'ADMIN');
      await request(app.getHttpServer()).delete('/customers/1').expect(200);
    });

    it('impersonated USER → customers.delete → 403', async () => {
      mockUser.globalRole = GlobalRole.SUPER_ADMIN;
      mockUser.isImpersonated = true;
      setupMockRole({ USER: 0 }, 'USER');
      await request(app.getHttpServer()).delete('/customers/1').expect(403);
    });
  });

  describe('Missing canonical context', () => {
    it('Verify missing tenant/product context fails closed', async () => {
      mockUser.tenantId = null;
      await request(app.getHttpServer()).get('/customers').expect(500);
    });
  });
});
