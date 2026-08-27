import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function backfillSalesDetails() {
    console.log('🔄 Backfilling Sales Executive details (Email/Phone)...');

    const salesExecs = await prisma.salesExecutive.findMany({
        include: { user: true }
    });

    let count = 0;
    for (const sales of salesExecs) {
        if (!sales.email || !sales.phone) {
            await prisma.salesExecutive.update({
                where: { id: sales.id },
                data: {
                    email: sales.user.email,
                    phone: sales.user.phone
                }
            });
            count++;
        }
    }

    console.log(`✅ Backfilled ${count} sales executives.`);
}

backfillSalesDetails()
    .catch(e => console.error(e))
    .finally(async () => {
        await prisma.$disconnect();
    });
