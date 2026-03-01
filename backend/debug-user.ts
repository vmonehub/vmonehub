
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
    const userId = '2b99581b-489b-4c79-9a29-9aaf981fb5f9';
    console.log(`Inspecting User: ${userId}`);

    const user = await prisma.user.findUnique({
        where: { id: userId },
        include: { salesProfile: true },
    });

    if (!user) {
        console.log('User NOT FOUND');
    } else {
        console.log('User Found:');
        console.log(JSON.stringify(user, null, 2));
    }

    // Also check if this ID exists as a SalesExecutive directly
    const executive = await prisma.salesExecutive.findUnique({
        where: { id: userId },
    });

    if (executive) {
        console.log('Found as SalesExecutive PK:');
        console.log(JSON.stringify(executive, null, 2));
    } else {
        console.log('Not a SalesExecutive PK');
    }
}

main()
    .catch((e) => console.error(e))
    .finally(async () => {
        await prisma.$disconnect();
    });
