import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
    const invoiceId = '1e621863-f6ec-41fd-b9d6-7c28e77e650e';

    const invoice = await prisma.invoice.findUnique({
        where: { id: invoiceId },
        include: {
            customer: true,
            payments: true
        }
    });

    if (!invoice) {
        console.log('Invoice not found');
        return;
    }

    console.log('=== Invoice Details ===');
    console.log(`ID: ${invoice.id}`);
    console.log(`Number: ${invoice.number}`);
    console.log(`Grand Total: ${invoice.grandTotal}`);
    console.log(`Amount Paid: ${invoice.amountPaid}`);
    console.log(`Balance Due: ${invoice.balanceDue}`);
    console.log(`Payment Mode: ${invoice.paymentMode}`);
    console.log(`Status: ${invoice.status}`);
    console.log(`Payment Status: ${invoice.paymentStatus}`);

    console.log('\n=== Ledger Entries ===');
    const ledger = await prisma.customerLedger.findMany({
        where: { refId: invoiceId }
    });
    console.table(ledger.map(l => ({
        type: l.type,
        amount: l.amount,
        desc: l.description,
        date: l.date
    })));
}

main()
    .catch(e => console.error(e))
    .finally(async () => await prisma.$disconnect());
