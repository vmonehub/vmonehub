import { Test, TestingModule } from '@nestjs/testing';
import { AuthService } from './auth.service';
import { PrismaService } from '../prisma/prisma.service';
import { JwtService } from '@nestjs/jwt';
import { MailService } from '../mail/mail.service';
import { ProductRegistryService } from '../products/product-registry.service';
import { SessionService } from './session.service';

describe('AuthService', () => {
  let service: AuthService;
  let jwtService: JwtService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        {
          provide: PrismaService,
          useValue: {
            tenant: {
              findUnique: jest.fn().mockResolvedValue({
                id: 'tenant-1',
                name: 'Test Tenant',
                status: 'ACTIVE',
                subscription: { productCode: 'VMBILLX' },
              }),
            },
          },
        },
        {
          provide: JwtService,
          useValue: {
            sign: jest
              .fn()
              .mockImplementation((payload) => JSON.stringify(payload)),
          },
        },
        {
          provide: MailService,
          useValue: {},
        },
        {
          provide: ProductRegistryService,
          useValue: {
            getDefaultProductCodes: jest.fn().mockReturnValue(['VMBILLX']),
          },
        },
        {
          provide: SessionService,
          useValue: {
            createSession: jest.fn().mockResolvedValue('session-123'),
          },
        },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
    jwtService = module.get<JwtService>(JwtService);
  });

  describe('JWT Payload Verification', () => {
    it('should strip legacy fields and isImpersonated from normal login JWT', async () => {
      const mockUser = {
        id: 'user-1',
        email: 'test@example.com',
        role: 'USER',
        tenantId: 'tenant-1',
        tenant: {
          status: 'ACTIVE',
          subscription: { productCode: 'VMBILLX' },
        },
        tenantMemberships: [],
      };

      const result = await service.login(mockUser);
      const decodedPayload = JSON.parse(result.access_token);

      expect(decodedPayload).toEqual({
        userId: 'user-1',
        tenantIds: ['tenant-1'],
        sessionId: 'session-123',
        globalRole: 'USER',
      });

      expect(decodedPayload.appAccess).toBeUndefined();
      expect(decodedPayload.products).toBeUndefined();
      expect(decodedPayload.permissions).toBeUndefined();
      expect(decodedPayload.roles).toBeUndefined();
      expect(decodedPayload.isImpersonated).toBeUndefined();
    });

    it('should strip legacy fields and isImpersonated from impersonation JWT', async () => {
      const mockSuperAdmin = {
        id: 'admin-1',
        email: 'admin@example.com',
        role: 'SUPER_ADMIN',
      };

      const result = await service.impersonateTenant(
        mockSuperAdmin,
        'tenant-1',
      );
      const decodedPayload = JSON.parse(result.access_token);

      expect(decodedPayload).toEqual({
        userId: 'admin-1',
        tenantIds: ['tenant-1'],
        sessionId: 'session-123',
        globalRole: 'SUPER_ADMIN',
      });

      expect(decodedPayload.appAccess).toBeUndefined();
      expect(decodedPayload.products).toBeUndefined();
      expect(decodedPayload.permissions).toBeUndefined();
      expect(decodedPayload.roles).toBeUndefined();
      expect(decodedPayload.isImpersonated).toBeUndefined();
    });
  });
});
