import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
    console.log('🚀 Starting Invoice Migration...');

    const tenants = await prisma.tenant.findMany();
    console.log(`found ${tenants.length} tenants`);

    for (const tenant of tenants) {
        console.log(`\nProcessing Tenant: ${tenant.name} (${tenant.id})`);

        // 1. Create Default Branch
        let branch = await prisma.branch.findUnique({
            where: {
                tenantId_code: {
                    tenantId: tenant.id,
                    code: 'HO'
                }
            }
        });

        if (!branch) {
            console.log(`- Creating Default Branch 'HO'...`);
            branch = await prisma.branch.create({
                data: {
                    tenantId: tenant.id,
                    name: 'Main Branch',
                    code: 'HO', // Head Office
                    isMain: true,
                    gstin: tenant.gstin,
                    address: tenant.address,
                    phone: tenant.phone,
                    email: tenant.email
                }
            });
        } else {
            console.log(`- Default Branch 'HO' already exists.`);
        }

        // 2. Link Users to Branch
        await prisma.user.updateMany({
            where: { tenantId: tenant.id },
            data: { branchId: branch.id }
        });
        console.log(`- Users linked to Branch.`);

        // 3. Re-Sequence Invoices
        const invoices = await prisma.invoice.findMany({
            where: { tenantId: tenant.id },
            orderBy: { date: 'asc' } // Critical: Sort by date to maintain chronological order
        });

        console.log(`- Found ${invoices.length} invoices to process.`);

        // Map to track max sequence for Series update
        const seriesMap = new Map<string, number>();

        for (const invoice of invoices) {
            const date = new Date(invoice.date);
            const month = date.getMonth(); // 0-11
            const year = date.getFullYear();

            // Determine Financial Year
            let startYear = (month >= 3) ? year : year - 1;
            const fyShort = (startYear % 100).toString(); // '25' for 2025
            const fyFull = `${startYear % 100}-${(startYear + 1) % 100}`; // '25-26'

            const docType = invoice.status === 'QUOTATION' ? 'QUO' : 'INV'; // Map types
            const docShort = docType === 'INV' ? 'IV' : 'QO';

            const key = `${docType}|${fyFull}`; // Key for tracking max sequence

            // Get current max for this Series
            // Note: We need to track this *cumulatively* across the loop to generate sequential numbers for THIS run.
            // But we must also consider if invoices already have new format? 
            // The script assumes we claim ALL numbers.

            const currentVal = seriesMap.get(key) || 0;
            const newVal = currentVal + 1;
            seriesMap.set(key, newVal);

            const seq = newVal.toString().padStart(6, '0');
            const newNumber = `HO-${docShort}-${fyShort}-${seq}`;

            // Update Invoice
            await prisma.invoice.update({
                where: { id: invoice.id },
                data: {
                    branchId: branch.id,
                    financialYear: fyFull,
                    documentType: docType === 'INV' ? 'INV' : 'QUO',
                    number: newNumber
                }
            });
            process.stdout.write(`\r  Updated ${invoice.id} -> ${newNumber}`);
        }
        console.log('\n- Invoices re-sequenced.');

        // 4. Update InvoiceSeries counters
        console.log(`- Updating Series for ${seriesMap.size} combinations...`);

        for (const [key, maxSeq] of seriesMap.entries()) {
            const [docType, fyFull] = key.split('|');
            const docShort = docType === 'INV' ? 'IV' : 'QO';
            const prefix = `HO-${docShort}`;
            const nextNum = maxSeq + 1;

            await prisma.invoiceSeries.upsert({
                where: {
                    tenantId_branchId_documentType_financialYear: {
                        tenantId: tenant.id,
                        branchId: branch.id,
                        documentType: docType, // 'INV' or 'QUO'
                        financialYear: fyFull
                    }
                },
                update: {
                    nextNumber: nextNum
                },
                create: {
                    tenantId: tenant.id,
                    branchId: branch.id,
                    documentType: docType,
                    financialYear: fyFull,
                    prefix: prefix,
                    nextNumber: nextNum
                }
            });
            console.log(`  Set Series ${docType} ${fyFull} -> Next: ${nextNum}`);
        }
    }

    console.log('\n✅ Migration Completed.');
}

main()
    .catch((e) => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
