
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
    const purchases = await prisma.purchase.findMany({
        where: {
            supplier: { name: { contains: 'Reliance', mode: 'insensitive' } }
        }
    });

    console.log('Found Purchases:', JSON.stringify(purchases, null, 2));

    const payments = await prisma.purchasePayment.findMany({
        where: {
            purchaseId: { in: purchases.map(p => p.id) }
        }
    });
    console.log('Found Payments:', JSON.stringify(payments, null, 2));
}

main()
    .catch((e) => console.error(e))
    .finally(async () => {
        await prisma.$disconnect();
    });
