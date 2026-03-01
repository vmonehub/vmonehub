import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
    console.log('--- Starting Tax Breakdown Fix ---');

    const invoices = await prisma.invoice.findMany({
        include: {
            items: true,
            tenant: true
        }
    });

    console.log(`Found ${invoices.length} invoices to process.`);

    const round = (val: number) => Math.round((val + Number.EPSILON) * 100) / 100;

    for (const invoice of invoices) {
        console.log(`\nProcessing Invoice: ${invoice.number}`);

        let invCgst = 0;
        let invSgst = 0;
        let invIgst = 0;

        // Detect GST Type
        // 1. Check placeOfSupply vs Shop State Code
        const shopGstin = invoice.tenant?.gstin || '';
        const shopStateCode = shopGstin.substring(0, 2);

        const pos = invoice.placeOfSupply || '';
        const posStateCode = pos.substring(0, 2);

        // Determine if Inter-State
        // If POS state code exists and is different from shop state code, it's IGST
        const isInterState = posStateCode && shopStateCode && posStateCode !== shopStateCode;

        console.log(`  Detected Type: ${isInterState ? 'IGST' : 'CGST/SGST'} (POS: ${pos || 'Unknown'}, Shop: ${shopStateCode || 'Unknown'})`);

        for (const item of invoice.items) {
            // Recalculate tax based on item total and unit price/qty
            const qty = Number(item.quantity) || 0;
            const price = Number(item.unitPrice) || 0;
            const total = Number(item.total) || 0;
            const subtotal = round(qty * price);
            const taxAmount = round(total - subtotal);

            let cgst = 0, sgst = 0, igst = 0;

            if (taxAmount > 0) {
                if (isInterState) {
                    igst = taxAmount;
                } else {
                    cgst = round(taxAmount / 2);
                    sgst = round(taxAmount / 2);
                }
            }

            await prisma.invoiceItem.update({
                where: { id: item.id },
                data: {
                    cgst: round(cgst),
                    sgst: round(sgst),
                    igst: round(igst)
                }
            });

            invCgst += round(cgst);
            invSgst += round(sgst);
            invIgst += round(igst);
        }

        await prisma.invoice.update({
            where: { id: invoice.id },
            data: {
                cgstTotal: round(invCgst),
                sgstTotal: round(invSgst),
                igstTotal: round(invIgst)
            }
        });

        console.log(`  Updated Totals: CGST=${round(invCgst)}, SGST=${round(invSgst)}, IGST=${round(invIgst)}`);
    }

    console.log('\n--- Tax Breakdown Fix Completed Successfully ---');
}

main()
    .catch((e) => {
        console.error('Error during tax breakdown fix:', e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
