import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

async function main() {
    const tenantId = 'bfbf9444-012e-4092-ac7a-05774d703a2e';
    const where = { tenantId, irn: null };
    const invoices = await prisma.invoice.findMany({
        where,
        include: { customer: true },
        orderBy: { date: 'desc' },
        take: 100
    });
    console.log("Invoices found:", invoices.length);
}
main().catch(console.error).finally(() => prisma.$disconnect());
