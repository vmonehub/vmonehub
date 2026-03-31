import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

async function checkRecent() {
  const tenant = await prisma.tenant.findFirst({
    where: { name: { contains: 'Audit' } }
  });
  console.log('Tenant:', tenant?.id, tenant?.name);

  const purchases = await prisma.purchase.findMany({
    where: { tenantId: tenant?.id },
    orderBy: { createdAt: 'desc' },
    take: 5,
    include: { supplier: true }
  });
  console.log('Recent Purchases:', JSON.stringify(purchases, null, 2));

  const invoices = await prisma.invoice.findMany({
    where: { tenantId: tenant?.id },
    orderBy: { createdAt: 'desc' },
    take: 5
  });
  console.log('Recent Sales Invoices:', JSON.stringify(invoices, null, 2));
}

checkRecent().finally(() => prisma.$disconnect());
