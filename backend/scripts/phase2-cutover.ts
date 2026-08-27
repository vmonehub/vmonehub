import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('Starting Phase 2 Single Cutover Migration...');

  // 1. Process Tenants and their GSTINs
  const tenants = await prisma.tenant.findMany({
    include: {
      branches: true,
    },
  });

  for (const tenant of tenants) {
    console.log(`Processing Tenant: ${tenant.name} (${tenant.id})`);

    let primaryGstReg: any = null;

    if (tenant.gstin) {
      primaryGstReg = await prisma.gstRegistration.upsert({
        where: {
          tenantId_gstin: {
            tenantId: tenant.id,
            gstin: tenant.gstin,
          },
        },
        update: {},
        create: {
          tenantId: tenant.id,
          gstin: tenant.gstin,
          legalName: tenant.name,
          stateCode: tenant.stateCode || null,
        },
      });
      console.log(`  -> Created Primary GstRegistration: ${tenant.gstin}`);
    }

    // 2. Process Branches
    for (const branch of tenant.branches) {
      console.log(`  -> Processing Branch: ${branch.name} (${branch.id})`);

      let branchGstReg = primaryGstReg;

      // If branch has its own unique GSTIN
      if (branch.gstin && branch.gstin !== tenant.gstin) {
        branchGstReg = await prisma.gstRegistration.upsert({
          where: {
            tenantId_gstin: {
              tenantId: tenant.id,
              gstin: branch.gstin,
            },
          },
          update: {},
          create: {
            tenantId: tenant.id,
            gstin: branch.gstin,
            legalName: tenant.name,
          },
        });
        console.log(`    -> Created Branch-specific GstRegistration: ${branch.gstin}`);
      }

      // Link Branch to GstRegistration
      if (branchGstReg) {
        await prisma.branch.update({
          where: { id: branch.id },
          data: { gstRegistrationId: branchGstReg.id },
        });
      }

      // 3. Create explicit Godown for this branch (1:1 Legacy Mapping)
      if (branchGstReg) {
        const godownCode = `GDN-${branch.code}`;
        const godown = await prisma.godown.upsert({
          where: {
            tenantId_code: {
              tenantId: tenant.id,
              code: godownCode,
            },
          },
          update: {},
          create: {
            tenantId: tenant.id,
            gstRegistrationId: branchGstReg.id,
            name: `${branch.name} Godown`,
            code: godownCode,
          },
        });
        console.log(`    -> Created Godown: ${godown.name}`);

        // 4. Migrate BranchInventoryBalance to GodownInventoryBalance
        const balances = await prisma.branchInventoryBalance.findMany({
          where: { branchId: branch.id },
        });

        for (const balance of balances) {
          await prisma.godownInventoryBalance.upsert({
            where: {
              tenantId_godownId_itemId: {
                tenantId: tenant.id,
                godownId: godown.id,
                itemId: balance.itemId,
              },
            },
            update: {
              quantity: balance.quantity, // Overwrite with legacy in case of re-run
            },
            create: {
              tenantId: tenant.id,
              godownId: godown.id,
              itemId: balance.itemId,
              quantity: balance.quantity,
            },
          });

          // 5. Create StockLedger OPENING_STOCK if not exists
          const existingLedger = await prisma.stockLedger.findFirst({
            where: {
              godownId: godown.id,
              itemId: balance.itemId,
              transactionType: 'OPENING_STOCK',
            },
          });

          if (!existingLedger) {
            await prisma.stockLedger.create({
              data: {
                tenantId: tenant.id,
                godownId: godown.id,
                itemId: balance.itemId,
                transactionType: 'OPENING_STOCK',
                quantity: balance.quantity,
                balanceAfter: balance.quantity,
                remarks: 'Migrated from legacy branch balance',
              },
            });
          }
        }
        console.log(`    -> Migrated ${balances.length} inventory records to Godown.`);
      } else {
        console.log(`    -> WARNING: Branch ${branch.name} has no GstRegistration mapped. Godown skipped.`);
      }
    }
  }

  console.log('Phase 2 Cutover Migration Complete!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
