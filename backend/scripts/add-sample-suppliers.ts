import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
    const tenant = await prisma.tenant.findFirst();
    if (!tenant) {
        console.error('No tenant found. Please create a tenant first.');
        return;
    }

    const suppliers = [
        {
            name: 'Global Tech Solutions',
            phone: '9876543210',
            email: 'contact@globaltech.com',
            address: '123 Tech Park, Bangalore, KA',
            gstin: '29ABCDE1234F1Z5',
            tenantId: tenant.id
        },
        {
            name: 'Apex Industrial Supplies',
            phone: '9888776655',
            email: 'sales@apexsupplies.in',
            address: '45 Industrial Area, Pune, MH',
            gstin: '27FGHIJ5678K1Z2',
            tenantId: tenant.id
        },
        {
            name: 'Bright Electronics',
            phone: '9123456789',
            email: 'info@brightelec.com',
            address: 'Suite 202, Electronic City, Hyderabad, TS',
            gstin: '36KLMNO9012P1Z0',
            tenantId: tenant.id
        },
        {
            name: 'Swift Logistics & Parts',
            phone: '9444332211',
            email: 'parts@swiftlogistics.com',
            address: '74 Logistics Hub, Chennai, TN',
            gstin: '33PQRST3456Q1Z9',
            tenantId: tenant.id
        },
        {
            name: 'Stellar Office Hub',
            phone: '9000111222',
            email: 'orders@stellarhub.in',
            address: 'B-Block, Cyber Towers, Gurgaon, HR',
            gstin: '06UVWXY7890R1Z3',
            tenantId: tenant.id
        }
    ];

    console.log(`Adding ${suppliers.length} suppliers to tenant: ${tenant.name} (${tenant.id})`);

    for (const supplier of suppliers) {
        const existing = await prisma.supplier.findFirst({
            where: { name: supplier.name, tenantId: tenant.id }
        });

        if (!existing) {
            await prisma.supplier.create({ data: supplier });
            console.log(`+ Added: ${supplier.name}`);
        } else {
            console.log(`- Skipped (already exists): ${supplier.name}`);
        }
    }

    console.log('Done!');
}

main()
    .catch((e) => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
