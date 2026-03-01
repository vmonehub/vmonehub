import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
    try {
        console.log('Connecting to database...');
        // Try to count tenants to verify connection
        const tenantCount = await prisma.tenant.count();
        console.log(`✅ Database connected! Found ${tenantCount} tenants.`);

        // Try to count purchases to see if the table exists
        const count = await prisma.purchase.count();

        console.log(`✅ Connection successful! Found ${count} purchases.`);
        console.log('✅ Purchase table exists and is accessible.');
    } catch (error) {
        console.error('❌ Error connecting to database or accessing Purchase table:');
        console.error(error);
        process.exit(1);
    } finally {
        await prisma.$disconnect();
    }
}

main();
