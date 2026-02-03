
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function verifyUQC() {
    try {
        const count = await prisma.uQCMaster.count();
        console.log(`Total UQC Records: ${count}`);

        const firstFive = await prisma.uQCMaster.findMany({
            take: 5,
            orderBy: { description: 'asc' }
        });

        console.log('First 5 records:');
        console.table(firstFive);

    } catch (error) {
        console.error('Error verifying UQC:', error);
    } finally {
        await prisma.$disconnect();
    }
}

verifyUQC();
