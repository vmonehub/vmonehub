import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

async function main() {
    const invoices = await prisma.invoice.findMany({
        take: 10,
        include: { customer: true }
    });
    console.log("Total Invoices Found:", invoices.length);
    if(invoices.length > 0) {
        console.log("Sample Invoice:", {
            id: invoices[0].id,
            tenantId: invoices[0].tenantId,
            irn: invoices[0].irn,
            customerGstin: invoices[0].customer?.gstin
        });
    }
}
main().catch(console.error).finally(() => prisma.$disconnect());
