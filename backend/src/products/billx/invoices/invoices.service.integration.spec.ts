import { Test, TestingModule } from '@nestjs/testing';
import { InvoicesService } from './invoices.service';
import { PrismaService } from '../../../core/prisma/prisma.service';
import { BranchInventoryService } from '../branch-inventory/branch-inventory.service';
import { LedgerService } from '../ledger/ledger.service';
import { TenantAccountsService } from '../../../core/tenant-accounts/tenant-accounts.service';
import { StorageService } from '../../../core/storage/storage.service';
import { SubscriptionsService } from '../../../core/subscriptions/subscriptions.service';
import { AccountingService } from '../accounting/accounting.service';
import { AuditService } from '../../../core/audit/audit.service';
import { SystemContext } from '../../../core/prisma/system-context';
import { NotFoundException } from '@nestjs/common';
import * as crypto from 'crypto';

describe('InvoicesService - Real PostgreSQL Isolation (Phase 7B-7 Batch 3D)', () => {
  let service: InvoicesService;
  let prisma: PrismaService;

  const TENANT_A_ID = crypto.randomUUID();
  const TENANT_B_ID = crypto.randomUUID();

  const USER_A_ID = crypto.randomUUID();
  const USER_B_ID = crypto.randomUUID();

  const INVOICE_A_ID = crypto.randomUUID();
  const INVOICE_B_ID = crypto.randomUUID();

  const CUSTOMER_A_ID = crypto.randomUUID();
  const CUSTOMER_B_ID = crypto.randomUUID();

  const ITEM_A_ID = crypto.randomUUID();
  const ITEM_B_ID = crypto.randomUUID();

  const BRANCH_A_ID = crypto.randomUUID();
  const BRANCH_B_ID = crypto.randomUUID();

  beforeAll(async () => {
    // Override the DB URL for safety
    process.env.DATABASE_URL =
      'postgresql://postgres:postgres@localhost:5432/vmonehub_ledger_test';

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        InvoicesService,
        PrismaService,
        {
          provide: BranchInventoryService,
          useValue: {
            createStockTransfer: jest.fn(),
            listStockTransfers: jest.fn(),
            receiveStockTransfer: jest.fn(),
            applyRequirementMovement: jest.fn(),
            validateBranchRequirements: jest
              .fn()
              .mockResolvedValue({ shortages: [] }),
          },
        },
        {
          provide: LedgerService,
          useValue: {
            addEntryUsingTransaction: jest.fn(),
          },
        },
        {
          provide: TenantAccountsService,
          useValue: {
            getMessagingDeliveryConfig: jest.fn(),
            resolveBranchForBilling: jest.fn().mockResolvedValue(BRANCH_A_ID),
          },
        },
        {
          provide: StorageService,
          useValue: {
            upload: jest.fn(),
          },
        },
        {
          provide: SubscriptionsService,
          useValue: {},
        },
        {
          provide: AccountingService,
          useValue: {},
        },
        {
          provide: AuditService,
          useValue: {
            log: jest.fn(),
          },
        },
      ],
    }).compile();

    service = module.get<InvoicesService>(InvoicesService);
    prisma = module.get<PrismaService>(PrismaService);
  });

  afterAll(async () => {
    if (prisma) {
      await prisma.$disconnect();
    }
  });

  beforeEach(async () => {
    // 1. Clean DB
    await prisma.$executeRawUnsafe(
      'TRUNCATE TABLE "Payment", "InvoiceItem", "Invoice", "Customer", "Item", "Branch", "Tenant" CASCADE;',
    );

    // 2. Setup Tenants
    await prisma.tenant.createMany({
      data: [
        { id: TENANT_A_ID, name: 'Tenant A' },
        { id: TENANT_B_ID, name: 'Tenant B' },
      ],
    });

    // 3. Setup Branches
    await prisma.branch.createMany({
      data: [
        {
          id: BRANCH_A_ID,
          tenantId: TENANT_A_ID,
          name: 'Branch A',
          code: 'BA',
        },
        {
          id: BRANCH_B_ID,
          tenantId: TENANT_B_ID,
          name: 'Branch B',
          code: 'BB',
        },
      ],
    });

    // 4. Setup Customers
    await prisma.customer.createMany({
      data: [
        { id: CUSTOMER_A_ID, tenantId: TENANT_A_ID, name: 'Customer A' },
        { id: CUSTOMER_B_ID, tenantId: TENANT_B_ID, name: 'Customer B' },
      ],
    });

    // 5. Setup Items
    await prisma.item.createMany({
      data: [
        { id: ITEM_A_ID, tenantId: TENANT_A_ID, name: 'Item A', price: 100 },
        { id: ITEM_B_ID, tenantId: TENANT_B_ID, name: 'Item B', price: 100 },
      ],
    });

    // 6. Setup Invoices
    await prisma.invoice.create({
      data: {
        id: INVOICE_A_ID,
        tenantId: TENANT_A_ID,
        branchId: BRANCH_A_ID,
        customerId: CUSTOMER_A_ID,
        number: 'INV-A-1',
        status: 'ISSUED',
        documentType: 'INV',
        date: new Date(),
        subtotal: 100,
        taxTotal: 0,
        grandTotal: 100,
        balanceDue: 100,
        amountPaid: 0,
        items: {
          create: {
            itemId: ITEM_A_ID,
            description: 'Item A',
            quantity: 1,
            unitPrice: 100,
            taxRate: 0,
            total: 100,
          },
        },
      },
    });

    await prisma.invoice.create({
      data: {
        id: INVOICE_B_ID,
        tenantId: TENANT_B_ID,
        branchId: BRANCH_B_ID,
        customerId: CUSTOMER_B_ID,
        number: 'INV-B-1',
        status: 'ISSUED',
        documentType: 'INV',
        date: new Date(),
        subtotal: 200,
        taxTotal: 0,
        grandTotal: 200,
        balanceDue: 200,
        amountPaid: 0,
        items: {
          create: {
            itemId: ITEM_B_ID,
            description: 'Item B',
            quantity: 2,
            unitPrice: 100,
            taxRate: 0,
            total: 200,
          },
        },
      },
    });
  });

  describe('Positive Controls', () => {
    it('Tenant A can read Invoice A', async () => {
      const invoice = await service.findOne(TENANT_A_ID, INVOICE_A_ID);
      expect(invoice).toBeDefined();
      expect(invoice?.id).toBe(INVOICE_A_ID);
    });

    it('Tenant A can update Invoice A', async () => {
      const updated = await SystemContext.run(() =>
        service.update(TENANT_A_ID, INVOICE_A_ID, {
          status: 'DRAFT',
          items: [],
        }),
      );
      expect(updated.status).toBe('PAID');
    });
  });

  describe('Negative Controls (Cross-Tenant Attacks)', () => {
    it('A. Cross-tenant invoice update (Tenant A updates Invoice B)', async () => {
      // Attempt: Tenant A tries to update Invoice B
      await expect(
        service.update(TENANT_A_ID, INVOICE_B_ID, {
          privateNotes: 'Hacked by A',
        }),
      ).rejects.toThrow();

      // Verify DB state directly
      const invoiceB = await prisma.invoice.findFirst({
        where: { id: INVOICE_B_ID, tenantId: TENANT_B_ID },
      });
      expect((invoiceB as any)?.privateNotes).not.toBe('Hacked by A');
    });

    it('B. Cross-tenant invoice read (Tenant A reads Invoice B)', async () => {
      const result = await service.findOne(TENANT_A_ID, INVOICE_B_ID);
      expect(result).toBeNull();
    });

    it('C. Cross-tenant cancellation (Tenant A cancels Invoice B)', async () => {
      await expect(
        SystemContext.run(() =>
          service.cancelInvoice(TENANT_A_ID, INVOICE_B_ID, {
            reason: 'Malice',
          }),
        ),
      ).rejects.toThrow();

      const invoiceB = await prisma.invoice.findFirst({
        where: { id: INVOICE_B_ID, tenantId: TENANT_B_ID },
      });
      expect(invoiceB?.status).toBe('ISSUED'); // Unchanged
    });

    it('D. Cross-tenant payment (Tenant A pays Invoice B)', async () => {
      await expect(
        SystemContext.run(() =>
          service.recordInvoicePayment(TENANT_A_ID, INVOICE_B_ID, {
            amount: 100,
          }),
        ),
      ).rejects.toThrow();

      const invoiceB = await prisma.invoice.findFirst({
        where: { id: INVOICE_B_ID, tenantId: TENANT_B_ID },
        include: { payments: true },
      });
      expect(invoiceB?.payments.length).toBe(0);
      expect(Number(invoiceB?.balanceDue)).toEqual(200);
    });

    it('E. Cross-tenant customer linking (Tenant A links Customer B on create)', async () => {
      await expect(
        SystemContext.run(() =>
          service.create(
            TENANT_A_ID,
            {
              type: 'INV',
              customerId: CUSTOMER_B_ID,
              branchId: BRANCH_A_ID,
              items: [{ itemId: ITEM_A_ID, quantity: 1, unitPrice: 100 }],
            },
            { id: USER_A_ID },
          ),
        ),
      ).rejects.toThrow();
    });

    it('F. Cross-tenant customer mutation (Tenant A links Customer B on update)', async () => {
      // SECURITY VULNERABILITY FIXED: IDOR
      // Tenant A should be rejected when linking Customer B to Invoice A
      await expect(
        SystemContext.run(() =>
          service.update(TENANT_A_ID, INVOICE_A_ID, {
            customerId: CUSTOMER_B_ID,
            items: [],
          }),
        ),
      ).rejects.toThrow('Customer not found');
    });

    it('G. Cross-tenant item linking (Tenant A links Item B on create)', async () => {
      // Service will throw if no valid items are resolved
      await expect(
        SystemContext.run(() =>
          service.create(
            TENANT_A_ID,
            {
              type: 'INV',
              branchId: BRANCH_A_ID,
              items: [{ itemId: ITEM_B_ID, quantity: 1, unitPrice: 100 }], // Item B
            },
            { id: USER_A_ID },
          ),
        ),
      ).rejects.toThrow(); // Typically "Provide at least one line item" because it stripped Item B out
    });

    it('H. Cross-tenant branch linking (Tenant A links Branch B on create)', async () => {
      await expect(
        SystemContext.run(() =>
          service.create(
            TENANT_A_ID,
            {
              type: 'INV',
              branchId: BRANCH_B_ID, // Branch B
              items: [{ itemId: ITEM_A_ID, quantity: 1, unitPrice: 100 }],
            },
            { id: USER_A_ID },
          ),
        ),
      ).rejects.toThrow();
    });

    it('I. Cross-tenant GSTR1 status (Tenant A modifies Invoice B status)', async () => {
      await expect(
        SystemContext.run(() =>
          service.setInvoiceGstr1Status(TENANT_A_ID, INVOICE_B_ID, {
            gstr1Filed: true,
          }),
        ),
      ).rejects.toThrow();
    });

    it('J. Cross-tenant compliance update (Tenant A modifies Invoice B compliance)', async () => {
      await expect(
        SystemContext.run(() =>
          service.updateManualCompliance(TENANT_A_ID, INVOICE_B_ID, {
            irnStatus: 'GENERATED',
          }),
        ),
      ).rejects.toThrow();
    });
  });
});
