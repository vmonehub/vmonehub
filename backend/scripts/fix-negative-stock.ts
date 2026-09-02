import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('Starting data cleanup for negative stock items...');

  // Find all items with stock < 0
  const negativeItems = await prisma.item.findMany({
    where: {
      stock: {
        lt: 0,
      },
    },
    select: {
      id: true,
      name: true,
      stock: true,
    },
  });

  if (negativeItems.length === 0) {
    console.log('✅ No items with negative stock found. Database is clean.');
    return;
  }

  console.log(`⚠️ Found ${negativeItems.length} items with negative stock. Fixing...`);

  let fixedCount = 0;
  for (const item of negativeItems) {
    await prisma.item.update({
      where: { id: item.id },
      data: { stock: 0 },
    });
    console.log(`  -> Fixed item "${item.name}" (was ${item.stock})`);
    fixedCount++;
  }

  console.log(`✅ Successfully fixed ${fixedCount} items.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
