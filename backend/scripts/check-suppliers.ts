import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
    console.log('--- Checking Suppliers ---');
    const tenants = await prisma.tenant.findMany({
        take: 5,
        select: { id: true, name: true }
    });
    console.log('Sample Tenants:', tenants);

    for (const tenant of tenants) {
        const count = await prisma.supplier.count({
            where: { tenantId: tenant.id }
        });
        console.log(`Tenant ${tenant.name} (${tenant.id}): ${count} suppliers`);

        if (count > 0) {
            const sample = await prisma.supplier.findMany({
                where: { tenantId: tenant.id },
                take: 1
            });
            console.log('Sample Supplier:', sample[0]);
        }
    }
}

main()
    .catch((e) => console.error(e))
    .finally(() => prisma.$disconnect());
