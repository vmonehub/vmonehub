
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function verifyGST() {
    const tenant = await prisma.tenant.findFirst();
    if (!tenant) {
        console.log('No tenant found');
        return;
    }

    const startDate = new Date();
    startDate.setDate(startDate.getDate() - 30);
    const endDate = new Date();

    // 1. Create a dummy Purchase with known tax
    // We need a supplier first
    let supplier = await prisma.supplier.findFirst({ where: { tenantId: tenant.id } });
    if (!supplier) {
        supplier = await prisma.supplier.create({
            data: {
                tenantId: tenant.id,
                name: 'Test Supplier',
                gstin: '29ABCDE1234F1Z5'
            }
        });
    }

    // Create Purchase (Input Tax)
    // Let's create an Intra-state purchase (CGST+SGST)
    const purchase = await prisma.purchase.create({
        data: {
            tenantId: tenant.id,
            supplierId: supplier.id,
            invoiceNo: 'TEST-PUR-001',
            date: new Date(),
            status: 'PAID',
            subtotal: 1000,
            taxAmount: 180,
            cgst: 90,
            sgst: 90,
            igst: 0,
            totalAmount: 1180,
            items: {
                create: {
                    name: 'Test Item',
                    qty: 1,
                    unitPrice: 1000,
                    taxRate: 18,
                    taxAmount: 180,
                    total: 1180
                }
            }
        }
    });

    console.log('Created Purchase:', purchase.id);

    // 2. Call the logic (simulate service)
    // We'll just run the raw query logic here to verify it matches what we implemented
    // or ideally we could import the service, but that requires NestJS context.
    // We'll replicate the core logic: fetching purchase items and aggregating.

    const purchaseItems = await prisma.purchaseItem.findMany({
        where: {
            purchaseId: purchase.id
        },
        include: {
            purchase: {
                select: { igst: true }
            }
        }
    });

    let inputCgstSgst = 0;
    let inputIgst = 0;

    purchaseItems.forEach(item => {
        const taxAmt = Number(item.taxAmount);
        // Logic: if purchase.igst > 0 -> IGST
        if (Number(item.purchase.igst) > 0) {
            inputIgst += taxAmt;
        } else {
            inputCgstSgst += taxAmt;
        }
    });

    console.log(`Input Tax Calculated: CGST/SGST = ${inputCgstSgst}, IGST = ${inputIgst}`);

    if (inputCgstSgst === 180 && inputIgst === 0) {
        console.log('SUCCESS: Input Tax correctly identified as CGST/SGST');
    } else {
        console.error('FAILURE: Calculation mismatch');
    }

    // Cleanup
    await prisma.purchase.delete({ where: { id: purchase.id } });
    if (supplier.name === 'Test Supplier') {
        // Optional: delete supplier if we created it
    }
}

verifyGST()
    .catch(e => console.error(e))
    .finally(async () => {
        await prisma.$disconnect();
    });
