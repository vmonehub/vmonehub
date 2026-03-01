import { PrismaClient } from '@prisma/client';

const dbUrl = process.env.DATABASE_URL;
const urlWithLimit = dbUrl && dbUrl.includes('?')
    ? `${dbUrl}&connection_limit=1`
    : `${dbUrl}?connection_limit=1`;

const prisma = new PrismaClient({
    datasources: {
        db: {
            url: urlWithLimit,
        },
    },
});

async function main() {
    console.log('Seeding Customers for IGST verification (All Tenants)...');

    // 1. Find all tenants
    const tenants = await prisma.tenant.findMany();
    if (tenants.length === 0) {
        console.error('No tenants found.');
        return;
    }

    // 2. Define Sample Customers
    const customers = [
        {
            name: 'Karnataka Enterprise (KA)',
            phone: '9876543210',
            email: 'ka@example.com',
            billing: 'MG Road, Bangalore, Karnataka',
            delivery: 'MG Road, Bangalore, Karnataka',
            gstin: '29ABCDE1234F1Z5',
        },
        {
            name: 'Maharashtra Traders (MH)',
            phone: '9876543211',
            email: 'mh@example.com',
            billing: 'Dharavi, Mumbai, Maharashtra',
            delivery: 'Dharavi, Mumbai, Maharashtra',
            gstin: '27FGHIJ5678K1Z0',
        },
        {
            name: 'Delhi Solutions (DL)',
            phone: '9876543212',
            email: 'dl@example.com',
            billing: 'Connaught Place, New Delhi, Delhi',
            delivery: 'Connaught Place, New Delhi, Delhi',
            gstin: '07KLMNO9012P1Z1',
        },
        {
            name: 'Tamil Nadu Logistics (TN)',
            phone: '9876543213',
            email: 'tn@example.com',
            billing: 'Anna Salai, Chennai, Tamil Nadu',
            delivery: 'Anna Salai, Chennai, Tamil Nadu',
            gstin: '33PQRST3456Q1Z9',
        }
    ];

    for (const tenant of tenants) {
        console.log(`Processing Tenant: ${tenant.name} (${tenant.id})`);
        for (const c of customers) {
            const existing = await prisma.customer.findFirst({
                where: { gstin: c.gstin, tenantId: tenant.id }
            });

            if (existing) {
                console.log(`  - Customer ${c.name} already exists. Skipping.`);
                continue;
            }

            await prisma.customer.create({
                data: {
                    ...c,
                    tenantId: tenant.id
                }
            });
            console.log(`  - Created Customer: ${c.name}`);
        }
    }

    console.log('Seeding completed successfully.');
}

main()
    .catch((e) => {
        console.error('Seeding failed:', e);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
