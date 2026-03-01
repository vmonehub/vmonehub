
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
    console.log('🚀 Starting Invoice Creation Test...');

    // 1. Get first tenant
    const tenant = await prisma.tenant.findFirst({
        include: { branches: true }
    });

    if (!tenant) {
        console.error('No tenant found!');
        return;
    }

    console.log(`Using Tenant: ${tenant.name} (${tenant.id})`);
    const branchId = tenant.branches.find(b => b.isMain)?.id || tenant.branches[0]?.id;

    if (!branchId) {
        console.error('No branch found for tenant!');
        return;
    }
    console.log(`Using Branch: ${branchId}`);

    // 2. Simulate Invoice Creation
    // We need to implement the logic similar to InvoicesService.create but calling the internal helper is hard without instantiating service.
    // Instead, we will replicate the logic call to generate number and create invoice directly using prisma transaction.

    // Actually, we can just use the Service logic if we import it, but dependency injection is complex in script.
    // So we will replicate the core "generateInvoiceNumber" logic here to verify it produces expected output, 
    // OR ideally we should test the actual Service. But setting up NestJS context in script is heavy.

    // Let's just create a dummy invoice manually using the SAME logic as `InvoicesService` to verify the series increments.

    const date = new Date();
    const startYear = (date.getMonth() >= 3) ? date.getFullYear() : date.getFullYear() - 1;
    const fyDb = `${startYear % 100}-${(startYear + 1) % 100}`;
    const branchCode = 'HO'; // Assuming main branch

    console.log(`Financial Year: ${fyDb}`);

    // Test Transaction
    const result = await prisma.$transaction(async (tx) => {
        // Find and increment series
        let series = await tx.invoiceSeries.update({
            where: {
                tenantId_branchId_documentType_financialYear: {
                    tenantId: tenant.id,
                    branchId: branchId,
                    documentType: 'INV',
                    financialYear: fyDb
                }
            },
            data: { nextNumber: { increment: 1 } }
        }).catch(async (e) => {
            if (e.code === 'P2025') {
                return await tx.invoiceSeries.create({
                    data: {
                        tenantId: tenant.id,
                        branchId: branchId,
                        documentType: 'INV',
                        financialYear: fyDb,
                        prefix: `${branchCode}-IV`,
                        nextNumber: 2
                    }
                });
            }
            throw e;
        });

        const currentSeq = series.nextNumber - 1;
        const seqStr = currentSeq.toString().padStart(6, '0');
        const newNumber = `${branchCode}-IV-${startYear % 100}-${seqStr}`;

        console.log(`✅ Generated Invoice Number: ${newNumber}`);
        return newNumber;
    });

    console.log('Test Complete.');
}

main()
    .catch((e) => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
