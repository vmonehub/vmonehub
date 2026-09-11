import { Test, TestingModule } from '@nestjs/testing';
import { InvoicesService } from './invoices.service';
import { PrismaService } from '../../../core/prisma/prisma.service';
import { LedgerService } from '../ledger/ledger.service';
import { SubscriptionsService } from '../../../core/subscriptions/subscriptions.service';
import { TenantAccountsService } from '../../../core/tenant-accounts/tenant-accounts.service';
import { AccountingService } from '../accounting/accounting.service';
import { BranchInventoryService } from '../branch-inventory/branch-inventory.service';
import { StorageService } from '../../../core/storage/storage.service';
import { AuditService } from '../../../core/audit/audit.service';
import { BadRequestException } from '@nestjs/common';

describe('InvoicesService Customer Ownership Remediation (Phase 7B-7 Batch 3A)', () => {
  let service: InvoicesService;
  let prisma: any;

  beforeEach(async () => {
    prisma = {
      $transaction: jest.fn().mockImplementation(async (cb) => {
        return cb(prisma);
      }),
      customer: {
        findFirst: jest.fn(),
        updateMany: jest.fn(),
        update: jest.fn(),
      },
      invoice: {
        create: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn(),
        findFirst: jest.fn(),
        findUnique: jest.fn(),
        count: jest.fn().mockResolvedValue(0),
      },
      tenant: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'tenant-a',
          branches: [],
          canCreateInvoice: true,
          subscription: {},
        }),
      },
      branch: {
        findFirst: jest.fn().mockResolvedValue({ id: 'branch-1' }),
        findUnique: jest
          .fn()
          .mockResolvedValue({ id: 'branch-1', code: 'BR1' }),
      },
      item: {
        findMany: jest.fn().mockResolvedValue([]),
        updateMany: jest.fn().mockResolvedValue({}),
      },
      invoiceItem: {
        deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
        createMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      gstStateMaster: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      invoiceSeries: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'series-1',
          prefix: 'INV-',
          nextNumber: 1,
          padding: 3,
        }),
        update: jest.fn().mockResolvedValue({}),
        upsert: jest.fn().mockResolvedValue({
          id: 'series-1',
          prefix: 'INV-',
          nextNumber: 1,
          padding: 3,
        }),
      },
      payment: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      stockLayer: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      purchaseItem: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      invoiceAttachment: {
        deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
        createMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        InvoicesService,
        { provide: PrismaService, useValue: prisma },
        {
          provide: LedgerService,
          useValue: { addEntryUsingTransaction: jest.fn() },
        },
        {
          provide: SubscriptionsService,
          useValue: {
            checkFeatureAccess: jest.fn().mockResolvedValue(true),
            getLimit: jest.fn().mockResolvedValue(true),
          },
        },
        {
          provide: TenantAccountsService,
          useValue: {
            resolveBranchForBilling: jest.fn().mockResolvedValue('branch-1'),
          },
        },
        {
          provide: AccountingService,
          useValue: { postInvoiceJournal: jest.fn() },
        },
        {
          provide: BranchInventoryService,
          useValue: {
            validateBranchRequirements: jest.fn().mockResolvedValue({
              valid: true,
              fulfilledQuantity: 1,
              shortages: [],
            }),
            applyRequirementMovement: jest.fn(),
          },
        },
        { provide: StorageService, useValue: {} },
        { provide: AuditService, useValue: { log: jest.fn() } },
      ],
    }).compile();

    service = module.get<InvoicesService>(InvoicesService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('CREATE Vulnerability A - Customer Ownership', () => {
    const validUuid = '123e4567-e89b-12d3-a456-426614174000';
    const validUuidB = '223e4567-e89b-12d3-a456-426614174001';

    it('Same-tenant customer can be attached', async () => {
      // Mock same-tenant match
      prisma.customer.findFirst.mockResolvedValue({
        id: validUuid,
        tenantId: 'tenant-a',
        gstin: '29ABCDE1234F1Z5',
        stateCode: '29',
        stateName: 'Karnataka',
      });
      prisma.invoice.create.mockResolvedValue({
        id: 'inv-1',
        customerId: validUuid,
      });

      const reqUser = { id: 'user-1' };
      const dto = {
        customerId: validUuid,
        branchId: 'branch-1',
        date: new Date().toISOString(),
        dueDate: new Date().toISOString(),
        paymentTerms: '{}',
        items: [{ itemId: 'item-1', name: 'Item', quantity: 1, price: 100 }],
      };

      await service.create('tenant-a', dto, reqUser);

      expect(prisma.customer.findFirst).toHaveBeenCalledWith({
        where: { id: validUuid, tenantId: 'tenant-a' },
        select: {
          gstin: true,
          stateCode: true,
          stateName: true,
        },
      });

      expect(prisma.invoice.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            tenantId: 'tenant-a',
            customerId: validUuid,
          }),
        }),
      );
    });

    it('Cross-tenant customer cannot be attached (Tenant A invoice cannot reference Tenant B customer)', async () => {
      // Mock cross-tenant mismatch (findFirst returns null because tenantId does not match)
      prisma.customer.findFirst.mockResolvedValue(null);
      prisma.invoice.create.mockImplementation(() => {
        throw new Error('Foreign key constraint failed');
      });

      const reqUser = { id: 'user-1' };
      const dto = {
        customerId: validUuidB, // Belongs to Tenant B
        branchId: 'branch-1',
        date: new Date().toISOString(),
        items: [{ itemId: 'item-1', name: 'Item', quantity: 1, price: 100 }],
      };

      await expect(service.create('tenant-a', dto, reqUser)).rejects.toThrow();

      expect(prisma.customer.findFirst).toHaveBeenCalledWith({
        where: { id: validUuidB, tenantId: 'tenant-a' },
        select: expect.any(Object),
      });
    });
  });

  describe('UPDATE Vulnerability B - Customer Ownership', () => {
    const validUuid = '123e4567-e89b-12d3-a456-426614174000';
    const validUuidB = '223e4567-e89b-12d3-a456-426614174001';

    it('Same-tenant customer can be updated when intended', async () => {
      prisma.invoice.findFirst.mockResolvedValue({
        id: 'inv-1',
        tenantId: 'tenant-a',
        customerId: validUuid,
        status: 'ISSUED',
        paymentTerms: '{}',
        items: [{ itemId: 'item-1', name: 'Item', quantity: 1, price: 100 }],
      });

      prisma.customer.findFirst.mockResolvedValue({
        id: validUuid,
        gstin: null,
        stateCode: null,
        stateName: null,
      });
      prisma.customer.updateMany.mockResolvedValue({ count: 1 });
      prisma.invoice.updateMany.mockResolvedValue({ count: 1 });

      const reqUser = { id: 'user-1' };
      const dto = {
        customerId: validUuid,
        customerName: 'Updated Name',
        items: [{ itemId: 'item-1', name: 'Item', quantity: 1, price: 100 }],
      };

      await service.update('tenant-a', 'inv-1', dto, reqUser);

      expect(prisma.customer.updateMany).toHaveBeenCalledWith({
        where: { id: validUuid, tenantId: 'tenant-a' },
        data: expect.objectContaining({
          name: 'Updated Name',
        }),
      });
    });

    it('Cross-tenant customer cannot be updated (Tenant A invoice cannot modify Tenant B customer)', async () => {
      prisma.invoice.findFirst.mockResolvedValue({
        id: 'inv-1',
        tenantId: 'tenant-a',
        customerId: validUuidB, // e.g. previously poisoned
        status: 'ISSUED',
        paymentTerms: '{}',
        items: [{ itemId: 'item-1', name: 'Item', quantity: 1, price: 100 }],
      });

      // Mock cross-tenant mismatch (findFirst returns null because tenantId does not match)
      prisma.customer.findFirst.mockResolvedValue(null);

      // updateMany will silently update 0 records when tenantId doesn't match
      prisma.customer.updateMany.mockResolvedValue({ count: 0 });
      prisma.customer.update.mockResolvedValue({
        id: validUuidB,
        name: 'Original Name',
      }); // should not be called
      prisma.invoice.updateMany.mockResolvedValue({ count: 1 });

      const reqUser = { id: 'user-1' };
      const dto = {
        customerId: validUuidB,
        customerName: 'Hacked Name',
        items: [{ itemId: 'item-1', name: 'Item', quantity: 1, price: 100 }],
      };

      await expect(
        service.update('tenant-a', 'inv-1', dto, reqUser),
      ).rejects.toThrow('Customer not found');

      // Verify the tenant-bounded lookup was executed
      expect(prisma.customer.findFirst).toHaveBeenCalledWith({
        where: { id: validUuidB, tenantId: 'tenant-a' },
        select: expect.any(Object),
      });

      // Verify the updateMany was called safely (it returned { count: 0 } because tenantId didn't match)
      expect(prisma.customer.updateMany).toHaveBeenCalledWith({
        where: { id: validUuidB, tenantId: 'tenant-a' },
        data: expect.any(Object),
      });

      // Verify the original insecure update was NOT called
      expect(prisma.customer.update).not.toHaveBeenCalled();
    });
  });
});
