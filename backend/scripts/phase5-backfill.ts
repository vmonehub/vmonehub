import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('Starting Phase 5 Backfill: Subscriptions to PlatformSubscriptions');

  // 1. Ensure VMBILLX product exists
  const productCode = 'VMBILLX';
  let product = await prisma.product.findUnique({
    where: { code: productCode }
  });

  if (!product) {
    console.log(`Creating default product: ${productCode}`);
    product = await prisma.product.create({
      data: {
        code: productCode,
        name: 'VM BillX',
        description: 'Invoicing and Billing software',
      }
    });
  }

  // 1b. Ensure a default ProductPlan exists
  let defaultProductPlan = await prisma.productPlan.findFirst({
    where: { productId: product.id }
  });

  if (!defaultProductPlan) {
    console.log(`Creating default product plan for ${productCode}`);
    defaultProductPlan = await prisma.productPlan.create({
      data: {
        productId: product.id,
        name: 'BillX Basic Plan',
      }
    });
  }

  // 2. Iterate through old Subscriptions
  const oldSubscriptions = await prisma.subscription.findMany();
  console.log(`Found ${oldSubscriptions.length} legacy subscriptions to migrate.`);

  let migratedCount = 0;

  for (const oldSub of oldSubscriptions) {
    // Check if platform subscription already exists
    let platformSub = await prisma.platformSubscription.findUnique({
      where: { tenantId: oldSub.tenantId }
    });

    if (!platformSub) {
      platformSub = await prisma.platformSubscription.create({
        data: {
          tenantId: oldSub.tenantId,
          status: 'ACTIVE',
        }
      });
    }

    // Check if subscription item already exists
    const existingItem = await prisma.subscriptionItem.findFirst({
      where: {
        platformSubscriptionId: platformSub.id,
        productId: product.id,
      }
    });

    if (!existingItem) {
      await prisma.subscriptionItem.create({
        data: {
          platformSubscriptionId: platformSub.id,
          productId: product.id,
          productPlanId: defaultProductPlan.id,
          status: oldSub.status as any,
          startDate: oldSub.startDate,
          endDate: oldSub.endDate,
        }
      });
      migratedCount++;
    }
  }

  console.log(`Successfully migrated ${migratedCount} subscriptions.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
