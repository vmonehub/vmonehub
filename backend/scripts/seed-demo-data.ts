import { PrismaClient, UserRole, TaxMode, TenantStatus } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

type SeedLine = {
  sku: string;
  qty: number;
  unitPrice: number;
  taxRate: number;
  description?: string;
};

type SeedInvoice = {
  number: string;
  customerName: string;
  dateOffsetDays: number;
  dueInDays: number;
  amountPaid: number;
  status: string;
  paymentStatus: string;
  invoiceNote: string | null;
  invoiceAttachments?: Array<{
    name: string;
    size: number;
    type?: string;
    url?: string;
    lastModified?: number;
  }>;
  lines: SeedLine[];
};

const round2 = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100;

async function resolveTenant() {
  const configuredTenantId = String(process.env.DEMO_TENANT_ID || '').trim();
  if (configuredTenantId) {
    const tenant = await prisma.tenant.findUnique({ where: { id: configuredTenantId } });
    if (!tenant) {
      throw new Error(`DEMO_TENANT_ID not found: ${configuredTenantId}`);
    }
    return tenant;
  }

  const tenantName = String(process.env.DEMO_TENANT_NAME || 'VMOne Demo Store').trim();
  const tenantEmail = String(process.env.DEMO_TENANT_EMAIL || 'demo-store@vmonehub.local')
    .trim()
    .toLowerCase();

  const byName = await prisma.tenant.findFirst({
    where: {
      name: {
        equals: tenantName,
        mode: 'insensitive',
      },
    },
  });
  if (byName) return byName;

  const anyExisting = await prisma.tenant.findFirst({
    where: { status: TenantStatus.ACTIVE },
    orderBy: { createdAt: 'asc' },
  });
  if (anyExisting) return anyExisting;

  return prisma.tenant.create({
    data: {
      name: tenantName,
      email: tenantEmail,
      phone: '9876543210',
      gstin: '33ABCDE1234F1Z5',
      state: 'Tamil Nadu',
      stateCode: '33',
      city: 'Chennai',
      address: 'No. 1, Anna Salai, Chennai',
      street: 'Anna Salai',
      locality: 'Teynampet',
      pincode: '600018',
      status: TenantStatus.ACTIVE,
      defaultTaxMode: TaxMode.GST,
      isTrial: false,
    },
  });
}

async function ensureMainBranch(tenantId: string) {
  const existingMain = await prisma.branch.findFirst({
    where: { tenantId, isMain: true },
  });
  if (existingMain) return existingMain;

  const existingCode = await prisma.branch.findFirst({
    where: { tenantId, code: 'MAIN' },
  });
  if (existingCode) {
    return prisma.branch.update({
      where: { id: existingCode.id },
      data: {
        isMain: true,
        taxMode: TaxMode.GST,
      },
    });
  }

  return prisma.branch.create({
    data: {
      tenantId,
      name: 'Main Branch',
      code: 'MAIN',
      isMain: true,
      taxMode: TaxMode.GST,
      nonGstBillingMode: 'CUSTOMER_OPTIONAL',
      address: 'No. 1, Anna Salai, Chennai',
      phone: '9876543210',
      email: 'branch@vmonehub.local',
      gstin: '33ABCDE1234F1Z5',
    },
  });
}

async function ensureTenantAdmin(tenantId: string, branchId: string) {
  const email = String(process.env.DEMO_TENANT_ADMIN_EMAIL || 'demo@vmonehub.local')
    .trim()
    .toLowerCase();
  const password = String(process.env.DEMO_TENANT_ADMIN_PASSWORD || 'Demo@1234');
  if (password.length < 8) {
    throw new Error('DEMO_TENANT_ADMIN_PASSWORD must be at least 8 characters');
  }

  const passwordHash = await bcrypt.hash(password, 10);

  const user = await prisma.user.upsert({
    where: { email },
    update: {
      role: UserRole.TENANT_ADMIN,
      isActive: true,
      isVerified: true,
      passwordHash,
      tenantId,
      branchId,
    },
    create: {
      email,
      role: UserRole.TENANT_ADMIN,
      isActive: true,
      isVerified: true,
      passwordHash,
      tenantId,
      branchId,
    },
  });

  await prisma.tenantUser.upsert({
    where: {
      tenantId_userId: {
        tenantId,
        userId: user.id,
      },
    },
    update: {
      role: UserRole.TENANT_ADMIN,
      branchId,
      isDefault: true,
    },
    create: {
      tenantId,
      userId: user.id,
      role: UserRole.TENANT_ADMIN,
      branchId,
      isDefault: true,
    },
  });

  return { user, password };
}

async function ensureCustomers(tenantId: string) {
  const sampleCustomers = [
    {
      name: 'Bala Provisions',
      phone: '9876500011',
      email: 'bala.provisions@example.com',
      gstin: '33AAACB1234C1Z5',
      billing: 'No. 14, Market Road, Chennai',
      delivery: 'No. 14, Market Road, Chennai',
      stateCode: '33',
      stateName: 'Tamil Nadu',
      customerCode: 'CUS-001',
    },
    {
      name: 'Arun Agencies',
      phone: '9876500012',
      email: 'arun.agencies@example.com',
      gstin: null,
      billing: '12, MG Road, Coimbatore',
      delivery: '12, MG Road, Coimbatore',
      stateCode: '33',
      stateName: 'Tamil Nadu',
      customerCode: 'CUS-002',
    },
    {
      name: 'Kaveri Super Stores',
      phone: '9876500013',
      email: 'kaveri.stores@example.com',
      gstin: '33AACCK5678D1Z2',
      billing: '18, Trichy Main Road, Trichy',
      delivery: '18, Trichy Main Road, Trichy',
      stateCode: '33',
      stateName: 'Tamil Nadu',
      customerCode: 'CUS-003',
    },
  ];

  const customerMap = new Map<string, string>();
  for (const customer of sampleCustomers) {
    const existing = await prisma.customer.findFirst({
      where: { tenantId, name: customer.name },
    });

    const row =
      existing ||
      (await prisma.customer.create({
        data: {
          tenantId,
          name: customer.name,
          phone: customer.phone,
          email: customer.email,
          gstin: customer.gstin,
          billing: customer.billing,
          delivery: customer.delivery,
          stateCode: customer.stateCode,
          stateName: customer.stateName,
          customerCode: customer.customerCode,
          defaultBillDiscountType: 'NONE',
          defaultBillDiscountValue: 0,
        },
      }));

    customerMap.set(customer.name, row.id);
  }

  return customerMap;
}

async function ensureItems(tenantId: string) {
  const sampleItems = [
    {
      name: 'Ponni Rice 25kg',
      sku: 'RICE-25',
      hsnCode: '1006',
      unit: 'BAG',
      price: 1250,
      taxRate: 5,
      stock: 120,
      averageCost: 1120,
    },
    {
      name: 'Sunflower Oil 1L',
      sku: 'OIL-1L',
      hsnCode: '1512',
      unit: 'PCS',
      price: 160,
      taxRate: 5,
      stock: 480,
      averageCost: 142,
    },
    {
      name: 'A4 Paper Ream',
      sku: 'PAPER-A4',
      hsnCode: '4802',
      unit: 'REAM',
      price: 280,
      taxRate: 12,
      stock: 90,
      averageCost: 240,
    },
    {
      name: 'Detergent Powder 1kg',
      sku: 'DET-1KG',
      hsnCode: '3402',
      unit: 'PCS',
      price: 96,
      taxRate: 18,
      stock: 300,
      averageCost: 80,
    },
  ];

  const itemMap = new Map<string, any>();
  for (const item of sampleItems) {
    const existing = await prisma.item.findFirst({
      where: { tenantId, sku: item.sku },
    });

    const row =
      existing ||
      (await prisma.item.create({
        data: {
          tenantId,
          name: item.name,
          sku: item.sku,
          hsnCode: item.hsnCode,
          unit: item.unit,
          purchaseUnit: item.unit,
          salesUnit: item.unit,
          price: item.price,
          taxRate: item.taxRate,
          stock: item.stock,
          averageCost: item.averageCost,
          standardCost: item.averageCost,
          conversionFactor: 1,
          defaultDiscountType: 'NONE',
          defaultDiscountValue: 0,
          isActive: true,
        },
      }));

    itemMap.set(item.sku, row);
  }

  return itemMap;
}

function computeInvoice(lines: SeedLine[], itemMap: Map<string, any>) {
  const computed = lines.map((line) => {
    const item = itemMap.get(line.sku);
    if (!item) {
      throw new Error(`Missing item for SKU: ${line.sku}`);
    }

    const taxable = round2(line.qty * line.unitPrice);
    const taxAmount = round2((taxable * line.taxRate) / 100);
    const cgst = round2(taxAmount / 2);
    const sgst = round2(taxAmount / 2);
    const igst = 0;
    const total = round2(taxable + taxAmount);

    const costUnitPrice = round2(Number(item.averageCost || item.standardCost || 0));
    const costTotal = round2(costUnitPrice * line.qty);
    const profitAmount = round2(taxable - costTotal);

    return {
      item,
      description: line.description || String(item.name || line.sku),
      hsnCode: String(item.hsnCode || ''),
      quantity: line.qty,
      unit: String(item.unit || 'PCS'),
      unitPrice: line.unitPrice,
      taxRate: line.taxRate,
      taxable,
      cgst,
      sgst,
      igst,
      total,
      costUnitPrice,
      costTotal,
      profitAmount,
    };
  });

  const subtotal = round2(computed.reduce((sum, line) => sum + line.taxable, 0));
  const cgstTotal = round2(computed.reduce((sum, line) => sum + line.cgst, 0));
  const sgstTotal = round2(computed.reduce((sum, line) => sum + line.sgst, 0));
  const igstTotal = round2(computed.reduce((sum, line) => sum + line.igst, 0));
  const taxTotal = round2(cgstTotal + sgstTotal + igstTotal);
  const grandTotal = round2(subtotal + taxTotal);
  const costTotal = round2(computed.reduce((sum, line) => sum + line.costTotal, 0));
  const profitAmount = round2(computed.reduce((sum, line) => sum + line.profitAmount, 0));
  const profitMarginPercent = subtotal > 0 ? round2((profitAmount / subtotal) * 100) : 0;
  const profitCostCoveragePercent = costTotal > 0 ? round2((profitAmount / costTotal) * 100) : 0;

  return {
    lines: computed,
    subtotal,
    cgstTotal,
    sgstTotal,
    igstTotal,
    taxTotal,
    grandTotal,
    costTotal,
    profitAmount,
    profitMarginPercent,
    profitCostCoveragePercent,
  };
}

async function seedInvoices(
  tenantId: string,
  branchId: string,
  customerMap: Map<string, string>,
  itemMap: Map<string, any>,
) {
  const now = new Date();
  const withDateOffset = (offsetDays: number) =>
    new Date(now.getTime() + offsetDays * 24 * 60 * 60 * 1000);

  const invoices: SeedInvoice[] = [
    {
      number: 'VM-SI-1001',
      customerName: 'Bala Provisions',
      dateOffsetDays: -2,
      dueInDays: 8,
      amountPaid: 2000,
      status: 'PARTIAL',
      paymentStatus: 'PARTIAL',
      invoiceNote: 'Deliver before 6 PM. Include loading charges in final settlement.',
      lines: [
        { sku: 'RICE-25', qty: 4, unitPrice: 1250, taxRate: 5 },
        { sku: 'OIL-1L', qty: 20, unitPrice: 160, taxRate: 5 },
      ],
    },
    {
      number: 'VM-SI-1002',
      customerName: 'Arun Agencies',
      dateOffsetDays: -1,
      dueInDays: 10,
      amountPaid: 0,
      status: 'UNPAID',
      paymentStatus: 'UNPAID',
      invoiceNote: 'Transport by road. Customer requested carton-wise packing list.',
      invoiceAttachments: [
        {
          name: 'packing-list-vm-si-1002.pdf',
          size: 84322,
          type: 'application/pdf',
          url: 'https://example.com/demo/packing-list-vm-si-1002.pdf',
          lastModified: Date.now(),
        },
      ],
      lines: [
        { sku: 'PAPER-A4', qty: 12, unitPrice: 280, taxRate: 12 },
        { sku: 'DET-1KG', qty: 25, unitPrice: 96, taxRate: 18 },
      ],
    },
    {
      number: 'VM-SI-1003',
      customerName: 'Kaveri Super Stores',
      dateOffsetDays: 0,
      dueInDays: 7,
      amountPaid: 100000,
      status: 'PAID',
      paymentStatus: 'PAID',
      invoiceNote: 'Priority customer. Invoice auto-shared by WhatsApp.',
      lines: [
        { sku: 'RICE-25', qty: 2, unitPrice: 1250, taxRate: 5 },
        { sku: 'OIL-1L', qty: 15, unitPrice: 160, taxRate: 5 },
        { sku: 'PAPER-A4', qty: 10, unitPrice: 280, taxRate: 12 },
      ],
    },
  ];

  let createdCount = 0;

  for (const invoice of invoices) {
    const existing = await prisma.invoice.findFirst({
      where: {
        tenantId,
        number: invoice.number,
      },
    });
    if (existing) {
      continue;
    }

    const customerId = customerMap.get(invoice.customerName) || null;
    const computed = computeInvoice(invoice.lines, itemMap);
    const invoiceDate = withDateOffset(invoice.dateOffsetDays);
    const dueDate = withDateOffset(invoice.dateOffsetDays + invoice.dueInDays);
    const amountPaid = Math.min(round2(invoice.amountPaid), computed.grandTotal);
    const balanceDue = round2(computed.grandTotal - amountPaid);
    const attachmentPayload =
      invoice.invoiceAttachments && invoice.invoiceAttachments.length > 0
        ? JSON.stringify({ invoiceAttachments: invoice.invoiceAttachments })
        : null;

    const created = await prisma.invoice.create({
      data: {
        tenantId,
        customerId,
        branchId,
        number: invoice.number,
        date: invoiceDate,
        dueDate,
        placeOfSupply: '33 - Tamil Nadu',
        placeOfDelivery: 'Tamil Nadu',
        transportMode: 'By Road',
        deliveryNote: invoice.invoiceNote,
        paymentTerms: attachmentPayload,
        taxMode: TaxMode.GST,
        status: invoice.status,
        paymentStatus: invoice.paymentStatus,
        paymentMode: amountPaid > 0 ? 'Cash' : 'Credit',
        subtotal: computed.subtotal,
        cgstTotal: computed.cgstTotal,
        sgstTotal: computed.sgstTotal,
        igstTotal: computed.igstTotal,
        taxTotal: computed.taxTotal,
        grandTotal: computed.grandTotal,
        amountPaid,
        balanceDue,
        discountPercent: 0,
        discountAmount: 0,
        costTotal: computed.costTotal,
        profitAmount: computed.profitAmount,
        profitMarginPercent: computed.profitMarginPercent,
        profitCostCoveragePercent: computed.profitCostCoveragePercent,
        profitIsEstimated: false,
        documentType: 'INV',
        financialYear: '2025-26',
        items: {
          create: computed.lines.map((line) => ({
            itemId: line.item.id,
            description: line.description,
            hsnCode: line.hsnCode,
            quantity: line.quantity,
            unit: line.unit,
            unitPrice: line.unitPrice,
            taxRate: line.taxRate,
            discountType: 'NONE',
            discountValue: 0,
            discountAmount: 0,
            costUnitPrice: line.costUnitPrice,
            costTotal: line.costTotal,
            profitAmount: line.profitAmount,
            total: line.total,
            cgst: line.cgst,
            sgst: line.sgst,
            igst: line.igst,
          })),
        },
      },
    });

    if (amountPaid > 0) {
      await prisma.payment.create({
        data: {
          tenantId,
          invoiceId: created.id,
          amount: amountPaid,
          method: 'Cash',
          reference: `DEMO-${invoice.number}`,
          paidAt: invoiceDate,
        },
      });
    }

    if (customerId) {
      await prisma.customerLedger.create({
        data: {
          tenantId,
          customerId,
          type: 'DEBIT',
          refType: 'INVOICE',
          refId: created.id,
          amount: computed.grandTotal,
          description: `Invoice ${invoice.number}`,
          date: invoiceDate,
        },
      });

      if (amountPaid > 0) {
        await prisma.customerLedger.create({
          data: {
            tenantId,
            customerId,
            type: 'CREDIT',
            refType: 'PAYMENT',
            refId: created.id,
            amount: amountPaid,
            description: `Payment for ${invoice.number}`,
            date: invoiceDate,
          },
        });
      }
    }

    createdCount += 1;
  }

  return createdCount;
}

async function main() {
  console.log('Seeding demo billing data...');

  const tenant = await resolveTenant();
  const branch = await ensureMainBranch(tenant.id);
  const { user, password } = await ensureTenantAdmin(tenant.id, branch.id);
  const customerMap = await ensureCustomers(tenant.id);
  const itemMap = await ensureItems(tenant.id);
  const createdInvoices = await seedInvoices(tenant.id, branch.id, customerMap, itemMap);

  const counts = await Promise.all([
    prisma.customer.count({ where: { tenantId: tenant.id } }),
    prisma.item.count({ where: { tenantId: tenant.id } }),
    prisma.invoice.count({ where: { tenantId: tenant.id } }),
  ]);

  console.log('Demo data ready');
  console.log(`Tenant   : ${tenant.name} (${tenant.id})`);
  console.log(`Branch   : ${branch.name} (${branch.code})`);
  console.log(`Admin    : ${user.email}`);
  console.log(`Password : ${password}`);
  console.log(`Customers: ${counts[0]}`);
  console.log(`Items    : ${counts[1]}`);
  console.log(`Invoices : ${counts[2]} (created now: ${createdInvoices})`);
}

main()
  .catch((error) => {
    console.error('Demo seed failed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
