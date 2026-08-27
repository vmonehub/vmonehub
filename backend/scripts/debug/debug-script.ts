
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
    try {
        console.log('Fetching add-ons...');
        const addOns = await prisma.addOn.findMany();
        console.log('Success:', addOns);
    } catch (e) {
        console.error('Error fetching add-ons:', e);
    } finally {
        await prisma.$disconnect();
    }
}

main();
