
import { PrismaClient } from '@prisma/client';

async function testGST() {
    const prisma = new PrismaClient();
    const tenantId = '43fb7177-de16-4c45-88ef-d74dae03d085'; // From logs

    console.log(`Testing GST Summary for tenant: ${tenantId}`);

    try {
        const startDate = new Date(0);
        const endDate = new Date();

        const validInvoices = await prisma.invoice.findMany({
            where: {
                tenantId,
                status: { notIn: ['DRAFT', 'QUOTATION'] }
            },
            select: { id: true }
        });

        console.log(`Found ${validInvoices.length} valid invoices`);
        const invoiceIds = validInvoices.map(i => i.id);

        if (invoiceIds.length > 0) {
            const groups = await prisma.invoiceItem.groupBy({
                by: ['taxRate'],
                where: {
                    invoiceId: { in: invoiceIds }
                },
                _sum: {
                    total: true,
                    cgst: true,
                    sgst: true,
                    igst: true
                }
            });
            console.log('GST Groups:', JSON.stringify(groups, null, 2));
        } else {
            console.log('No invoices found for this period.');
        }

    } catch (e) {
        console.error('Error in GST test:', e);
    } finally {
        await prisma.$disconnect();
    }
}

testGST();
