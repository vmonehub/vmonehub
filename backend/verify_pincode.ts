
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
    const count = await prisma.pincodeMaster.count();
    console.log(`Total Pincodes: ${count}`);

    const sample = await prisma.pincodeMaster.findFirst();
    console.log('Sample Record:', sample);
}

main()
    .catch(console.error)
    .finally(() => prisma.$disconnect());
