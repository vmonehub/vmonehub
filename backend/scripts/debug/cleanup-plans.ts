import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function cleanup() {
    console.log('Removing unwanted plans...');

    // Find plans to delete
    const plansToDelete = await prisma.plan.findMany({
        where: {
            name: {
                in: ['Business', 'Premium', 'Gold', 'Silver', 'Bronze']
            }
        },
        select: { id: true, name: true }
    });

    console.log(`Found ${plansToDelete.length} plans to delete:`, plansToDelete.map(p => p.name));

    // Delete related data first (to avoid foreign key constraints)
    for (const plan of plansToDelete) {
        console.log(`Deleting data for plan: ${plan.name}`);

        // Delete pricing
        await prisma.planPricing.deleteMany({ where: { planId: plan.id } });

        // Delete features
        await prisma.planFeature.deleteMany({ where: { planId: plan.id } });

        // Delete the plan itself
        await prisma.plan.delete({ where: { id: plan.id } });
    }

    console.log(`Successfully deleted ${plansToDelete.length} unwanted plans`);

    // List remaining plans
    const plans = await prisma.plan.findMany({
        select: { name: true, monthlyPrice: true, yearlyPrice: true },
        orderBy: { monthlyPrice: 'asc' }
    });

    console.log('\nRemaining plans:');
    console.table(plans);

    await prisma.$disconnect();
}

cleanup().catch(console.error);
