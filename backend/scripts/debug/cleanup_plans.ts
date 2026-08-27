
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
    const validNames = ['Starter', 'Standard', 'Premium', 'Enterprise'];

    // Find IDs of invalid plans
    const invalidPlans = await prisma.plan.findMany({
        where: {
            name: {
                notIn: validNames
            }
        },
        select: { id: true, name: true }
    });

    const invalidIds = invalidPlans.map(p => p.id);

    if (invalidIds.length > 0) {
        console.log(`Found ${invalidIds.length} legacy plans to delete:`, invalidPlans.map(p => p.name));

        // Delete dependencies first
        await prisma.planPricing.deleteMany({
            where: {
                planId: { in: invalidIds }
            }
        });

        // Note: Subscriptions might also link to Plans. In a real app we'd migrate them.
        // For dev cleanup, we might need to delete them too or set planId to null if optional (it's not).
        // Let's try to delete subscriptions too if they exist on these bad plans.
        await prisma.subscription.deleteMany({
            where: {
                planId: { in: invalidIds }
            }
        });

        const deleteResult = await prisma.plan.deleteMany({
            where: {
                id: { in: invalidIds }
            }
        });

        console.log(`Deleted ${deleteResult.count} legacy plans.`);
    } else {
        console.log('No legacy plans found.');
    }
}

main()
    .catch(console.error)
    .finally(() => prisma.$disconnect());
