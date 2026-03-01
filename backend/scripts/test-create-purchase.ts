import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
    try {
        console.log('🔍 Finding a valid Tenant...');
        const tenant = await prisma.tenant.findFirst();
        if (!tenant) {
            console.error('❌ No Tenant found! Cannot test purchase creation.');
            return;
        }
        console.log(`✅ Found Tenant: ${tenant.name} (${tenant.id})`);

        console.log('🔍 Finding a valid Supplier...');
        const supplier = await prisma.supplier.findFirst({
            where: { tenantId: tenant.id }
        });

        let supplierId = supplier?.id;
        if (!supplier) {
            console.log('⚠️ No Supplier found. Creating a test supplier...');
            const newSupplier = await prisma.supplier.create({
                data: {
                    tenantId: tenant.id,
                    name: 'Test Supplier',
                    gstin: '29ABCDE1234F1Z5',
                    phone: '9876543210'
                }
            });
            supplierId = newSupplier.id;
            console.log(`✅ Created Test Supplier: ${newSupplier.id}`);
        } else {
            console.log(`✅ Found Supplier: ${supplier.name} (${supplier.id})`);
        }

        console.log('🚀 Attempting to create a Purchase...');

        const purchaseData = {
            tenantId: tenant.id,
            supplierId: supplierId!,
            invoiceNo: `TEST-${Date.now()}`,
            date: new Date(),
            dueDate: new Date(),
            status: 'UNPAID', // Enum value
            subtotal: 1000,
            taxAmount: 180,
            totalAmount: 1180,
            paidAmount: 0,
            balanceDue: 1180,
            items: {
                create: [
                    {
                        name: 'Test Item',
                        qty: 1,
                        unitPrice: 1000,
                        taxRate: 18,
                        taxAmount: 180,
                        total: 1180
                    }
                ]
            }
        };

        // Note: The Service uses a transaction and manual Item creation loop, 
        // but here we test the basic Prisma constraints first.
        // If this works, the issue is likely in the Service's specific logic (stock update, etc.)

        const purchase = await prisma.purchase.create({
            data: {
                ...purchaseData,
                // Enum cast might be needed if types aren't perfectly synced in script
                status: 'UNPAID' as any
            }
        });

        console.log('✅ Purchase created successfully!', purchase);

    } catch (error) {
        console.error('❌ Error creating purchase:');
        console.error(error);
    } finally {
        await prisma.$disconnect();
    }
}

main();
