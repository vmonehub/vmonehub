import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
    const invoiceId = 'deb67e01-7fbd-403b-9a13-e1548b41eeca'; // Correct ID from User

    console.log(`Starting Full Repair for Invoice: ${invoiceId}`);

    // 1. Fetch Invoice
    const invoice = await prisma.invoice.findUnique({
        where: { id: invoiceId },
        include: {
            customer: true,
            items: {
                include: { item: true }
            }
        }
    });

    if (!invoice) {
        console.error('❌ Invoice NOT found!');
        return;
    }

    console.log(`✅ Invoice found: ${invoice.number} (Tenant: ${invoice.tenantId})`);

    // 2. Fix Invoice Fields
    const updates: any = {};
    if (Number(invoice.amountPaid) !== 200) {
        // Enforce the logic user expected
        const grandTotal = Number(invoice.grandTotal);
        updates.amountPaid = 200;
        updates.paymentMode = 'Partial';
        updates.status = 'PARTIAL';
        updates.paymentStatus = 'PARTIALLY_PAID';
        updates.balanceDue = grandTotal - 200;

        console.log(`🔹 Fixing Invoice: Setting AmountPaid to 200 and Status to PARTIAL`);
    }

    if (Object.keys(updates).length > 0) {
        await prisma.invoice.update({
            where: { id: invoiceId },
            data: updates
        });
        console.log('✅ Invoice fields updated.');
    } else {
        console.log('ℹ️ No invoice-level updates needed.');
    }

    // 4. Force Regenerate Ledger Entry
    console.log('🔄 Regenerating Ledger Entries...');

    // Delete existing entries for this invoice to be safe and clean
    const deleted = await prisma.customerLedger.deleteMany({
        where: { refId: invoiceId }
    });
    console.log(`   🗑 Deleted ${deleted.count} old ledger entries.`);

    if (invoice.customerId) {
        // Create DEBIT
        await prisma.customerLedger.create({
            data: {
                tenantId: invoice.tenantId,
                customerId: invoice.customerId,
                type: 'DEBIT',
                refType: 'INVOICE',
                refId: invoice.id,
                amount: invoice.grandTotal, // Full amount
                description: `Invoice ${invoice.number}`,
                date: invoice.createdAt
            }
        });
        console.log('   ✅ Created DEBIT entry.');

        // Create CREDIT (Fixed to 200 as per request)
        await prisma.customerLedger.create({
            data: {
                tenantId: invoice.tenantId,
                customerId: invoice.customerId,
                type: 'CREDIT',
                refType: 'PAYMENT',
                refId: invoice.id,
                amount: 200, // Hardcoded 200
                description: `Payment for ${invoice.number} (Partial)`,
                date: invoice.createdAt
            }
        });
        console.log('   ✅ Created CREDIT entry.');

    } else {
        console.warn('   ⚠️ No Customer linked to this invoice. Cannot create ledger entry.');
    }

    console.log('🎉 Full Repair Completed Successfully!');
}

main()
    .catch((e) => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
