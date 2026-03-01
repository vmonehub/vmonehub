import { PrismaClient } from '@prisma/client';
import fs from 'fs';
import path from 'path';

const prisma = new PrismaClient();

const normalizeName = (value?: string | null) =>
  (value || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .replace(/[^a-z0-9 ]/g, '');

const args = process.argv.slice(2);
const getArg = (key: string) => {
  const exact = args.find((arg) => arg.startsWith(`--${key}=`));
  if (!exact) return '';
  return exact.split('=').slice(1).join('=');
};

const tenantId = getArg('tenantId');
const nameQuery = getArg('name');
const sourceCustomerId = getArg('sourceCustomerId');
const targetCustomerId = getArg('targetCustomerId');
const applyMerge = getArg('apply') === 'true';
const operatorUserId = getArg('operatorUserId') || null;

if (!tenantId || !nameQuery) {
  console.error(
    'Usage: npx ts-node scripts/diagnose-and-merge-customers.ts --tenantId=<id> --name=<name> [--sourceCustomerId=<id> --targetCustomerId=<id> --apply=true --operatorUserId=<id>]',
  );
  process.exit(1);
}

async function main() {
  const customers = await prisma.customer.findMany({
    where: { tenantId },
    include: {
      invoices: {
        where: {
          status: { notIn: ['DRAFT', 'QUOTATION'] },
        },
        select: { id: true, number: true, balanceDue: true, amountPaid: true },
      },
      ledgerEntries: {
        where: { type: 'CREDIT', refType: 'ADVANCE' },
        select: { id: true, amount: true, date: true, description: true },
      },
    },
  });

  const matches = customers
    .filter((c) => normalizeName(c.name).includes(normalizeName(nameQuery)))
    .map((c) => {
      const totalDue = c.invoices.reduce(
        (sum, inv) => sum + Number(inv.balanceDue || 0),
        0,
      );
      const totalPaid = c.invoices.reduce(
        (sum, inv) => sum + Number(inv.amountPaid || 0),
        0,
      );
      const advanceCredits = c.ledgerEntries.reduce(
        (sum, entry) => sum + Number(entry.amount || 0),
        0,
      );

      return {
        id: c.id,
        name: c.name,
        phone: c.phone,
        createdAt: c.createdAt.toISOString(),
        totalDue,
        totalPaid,
        advanceCredits,
        netPayable: Math.max(0, totalDue - advanceCredits),
        invoiceCount: c.invoices.length,
        advanceCount: c.ledgerEntries.length,
      };
    });

  const report = {
    generatedAt: new Date().toISOString(),
    tenantId,
    search: nameQuery,
    rows: matches,
  };

  const reportFile = path.join(
    '/tmp',
    `customer-diagnostic-${Date.now()}.json`,
  );
  fs.writeFileSync(reportFile, JSON.stringify(report, null, 2), 'utf-8');

  console.log(`Diagnostic report saved: ${reportFile}`);
  console.table(matches);

  if (!applyMerge) return;

  if (!sourceCustomerId || !targetCustomerId) {
    throw new Error(
      'Merge requested but sourceCustomerId/targetCustomerId is missing.',
    );
  }

  if (sourceCustomerId === targetCustomerId) {
    throw new Error('sourceCustomerId and targetCustomerId must be different');
  }

  const mergeResult = await prisma.$transaction(async (tx) => {
    const [source, target] = await Promise.all([
      tx.customer.findFirst({ where: { id: sourceCustomerId, tenantId } }),
      tx.customer.findFirst({ where: { id: targetCustomerId, tenantId } }),
    ]);

    if (!source) throw new Error('Source customer not found');
    if (!target) throw new Error('Target customer not found');

    const movedInvoices = await tx.invoice.updateMany({
      where: { tenantId, customerId: sourceCustomerId },
      data: { customerId: targetCustomerId },
    });
    const movedLedger = await tx.customerLedger.updateMany({
      where: { tenantId, customerId: sourceCustomerId },
      data: { customerId: targetCustomerId },
    });

    await tx.auditLog.create({
      data: {
        userId: operatorUserId,
        action: 'CUSTOMER_MERGE_SCRIPT',
        entity: 'Customer',
        entityId: targetCustomerId,
        details: {
          tenantId,
          sourceCustomerId,
          targetCustomerId,
          movedInvoices: movedInvoices.count,
          movedLedgerEntries: movedLedger.count,
          mergedAt: new Date().toISOString(),
        },
      },
    });

    await tx.customer.update({
      where: { id: sourceCustomerId },
      data: {
        name: `${source.name} [MERGED:${new Date().toISOString()} -> ${target.id}]`,
        phone: null,
        email: null,
      },
    });

    return {
      movedInvoices: movedInvoices.count,
      movedLedgerEntries: movedLedger.count,
    };
  });

  console.log('Merge completed:', mergeResult);

  const refreshedTarget = await prisma.customer.findFirst({
    where: { id: targetCustomerId, tenantId },
    include: {
      invoices: {
        where: { status: { notIn: ['DRAFT', 'QUOTATION'] } },
        select: { balanceDue: true },
      },
      ledgerEntries: {
        where: { type: 'CREDIT', refType: 'ADVANCE' },
        select: { amount: true },
      },
    },
  });

  const totalDue = (refreshedTarget?.invoices || []).reduce(
    (sum, inv) => sum + Number(inv.balanceDue || 0),
    0,
  );
  const advanceCredits = (refreshedTarget?.ledgerEntries || []).reduce(
    (sum, entry) => sum + Number(entry.amount || 0),
    0,
  );
  const netPayable = Math.max(0, totalDue - advanceCredits);

  console.log('Post-merge verification:', {
    customerId: targetCustomerId,
    totalDue,
    advanceCredits,
    netPayable,
  });
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
