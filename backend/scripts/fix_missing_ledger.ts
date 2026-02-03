import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
    const invoiceId = '1e621863-f6ec-41fd-b9d6-7c28e77e650e';

    console.log(`Checking invoice: ${invoiceId}`);

    const invoice = await prisma.invoice.findUnique({
        where: { id: invoiceId },
        include: { customer: true }
    });

    if (!invoice) {
        console.log('Invoice NOT found!');
        return;
    }

    console.log(`Invoice found: ${invoice.number} for customer ${invoice.customer?.name} (ID: ${invoice.customerId})`);

    const ledgerEntries = await prisma.customerLedger.findMany({
        where: { refId: invoiceId }
    });

    console.log(`Found ${ledgerEntries.length} ledger entries for this invoice.`);

    if (ledgerEntries.length === 0 && invoice.customerId) {
        console.log('No ledger entry found. Creating one...');

        // 1. Record Debit
        await prisma.customerLedger.create({
            data: {
                tenantId: invoice.tenantId,
                customerId: invoice.customerId,
                type: 'DEBIT',
                refType: 'INVOICE',
                refId: invoice.id,
                amount: invoice.grandTotal,
                description: `Invoice ${invoice.number} (Manual Recovery)`,
                date: invoice.createdAt
            }
        });

        // 2. Record Credit if paid
        if (Number(invoice.amountPaid) > 0) {
            await prisma.customerLedger.create({
                data: {
                    tenantId: invoice.tenantId,
                    customerId: invoice.customerId,
                    type: 'CREDIT',
                    refType: 'PAYMENT',
                    refId: invoice.id,
                    amount: invoice.amountPaid,
                    description: `Payment for ${invoice.number} (Manual Recovery)`,
                    date: invoice.createdAt
                }
            });
        }
        console.log('Ledger entries recovered successfully.');
    } else {
        console.log('Ledger entries already exists or no customer linked.');
    }
}

main()
    .catch((e) => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
