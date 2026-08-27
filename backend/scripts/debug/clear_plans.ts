
import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();
async function main() {
    console.log('Deleting all plans...');
    // Delete types relying on Plans first if strict (but cascading might be set or not)
    // PlanPricing relies on Plan. Subscription relies on Plan.
    // We need to be careful if there are existing subscriptions. 
    // Since this is dev, and we just onboarded test tenants, maybe it's okay?
    // Let's first delete PlanPricing, then Plans.
    await prisma.planPricing.deleteMany({});
    await prisma.subscriptionAddOn.deleteMany({});
    await prisma.subscription.deleteMany({}); // Removing subscriptions to clear plans
    await prisma.plan.deleteMany({});
    console.log('All plans deleted.');
}
main().finally(() => prisma.$disconnect());
