import * as fs from 'fs';
import * as path from 'path';

const file = path.join(__dirname, '../src/imports/imports.service.ts');
let text = fs.readFileSync(file, 'utf-8');

// Replace block 1: 1498 to 1573
const block1Target = `    if (branch && normalized.stock !== null) {
      const existingBalance =
        await this.prisma.branchInventoryBalance.findUnique({
          where: {
            tenantId_branchId_itemId: {
              tenantId: params.tenantId,
              branchId: branch.id,
              itemId,
            },
          },
        });

      const previousQty = existingBalance
        ? Number(existingBalance.quantity || 0)
        : null;
      const nextQty =
        params.options.stockMode === 'INCREMENT'
          ? Number((previousQty || 0) + Number(normalized.stock || 0))
          : Number(normalized.stock || 0);
      const delta = Number(nextQty - Number(previousQty || 0));

      await this.prisma.branchInventoryBalance.upsert({
        where: {
          tenantId_branchId_itemId: {
            tenantId: params.tenantId,
            branchId: branch.id,
            itemId,
          },
        },
        update: {
          quantity: nextQty,
        },
        create: {
          tenantId: params.tenantId,
          branchId: branch.id,
          itemId,
          quantity: nextQty,
        },
      });

      if (Math.abs(delta) > 0.000001) {
        await this.prisma.inventoryLedger.create({
          data: {
            tenantId: params.tenantId,
            branchId: branch.id,
            itemId,
            txnType:
              delta >= 0
                ? InventoryTxnType.ADJUSTMENT_IN
                : InventoryTxnType.ADJUSTMENT_OUT,
            quantity: delta,
            referenceType: 'IMPORT_BATCH',
            referenceId: params.importId,
            metadata: {
              branchCode: branch.code,
              stockMode: params.options.stockMode,
            } as Prisma.InputJsonValue,
          },
        });
      }

      const aggregate = await this.prisma.branchInventoryBalance.aggregate({
        where: {
          tenantId: params.tenantId,
          itemId,
        },
        _sum: {
          quantity: true,
        },
      });

      const totalStock = Number(aggregate._sum.quantity || 0);`;

const block1Replace = `    if (branch && normalized.stock !== null) {
      const godown = await this.prisma.godown.findFirst({
        where: { code: \`GDN-\${branch.code}\`, tenantId: params.tenantId }
      });
      if (!godown) throw new Error('Godown not found');

      const existingBalance =
        await this.prisma.godownInventoryBalance.findUnique({
          where: {
            tenantId_godownId_itemId: {
              tenantId: params.tenantId,
              godownId: godown.id,
              itemId,
            },
          },
        });

      const previousQty = existingBalance
        ? Number(existingBalance.quantity || 0)
        : null;
      const nextQty =
        params.options.stockMode === 'INCREMENT'
          ? Number((previousQty || 0) + Number(normalized.stock || 0))
          : Number(normalized.stock || 0);
      const delta = Number(nextQty - Number(previousQty || 0));

      await this.prisma.godownInventoryBalance.upsert({
        where: {
          tenantId_godownId_itemId: {
            tenantId: params.tenantId,
            godownId: godown.id,
            itemId,
          },
        },
        update: {
          quantity: nextQty,
        },
        create: {
          tenantId: params.tenantId,
          godownId: godown.id,
          itemId,
          quantity: nextQty,
        },
      });

      if (Math.abs(delta) > 0.000001) {
        await this.prisma.stockLedger.create({
          data: {
            tenantId: params.tenantId,
            godownId: godown.id,
            itemId,
            transactionType:
              delta >= 0
                ? 'ADJUSTMENT_IN'
                : 'ADJUSTMENT_OUT',
            quantity: delta,
            balanceAfter: nextQty,
            referenceId: params.importId,
            remarks: 'IMPORT_BATCH',
          },
        });
      }

      const aggregate = await this.prisma.godownInventoryBalance.aggregate({
        where: {
          tenantId: params.tenantId,
          itemId,
        },
        _sum: {
          quantity: true,
        },
      });

      const totalStock = Number(aggregate._sum.quantity || 0);`;

text = text.replace(block1Target, block1Replace);


// Replace block 2: 2248 to 2281
const block2Target = `    const branchBalance = before?.branchBalance;
    if (branchBalance?.branchId) {
      if (
        branchBalance.previousQty === null ||
        branchBalance.previousQty === undefined
      ) {
        await this.prisma.branchInventoryBalance.deleteMany({
          where: {
            tenantId,
            itemId: itemBefore.id,
            branchId: branchBalance.branchId,
          },
        });
      } else {
        await this.prisma.branchInventoryBalance.upsert({
          where: {
            tenantId_branchId_itemId: {
              tenantId,
              branchId: branchBalance.branchId,
              itemId: itemBefore.id,
            },
          },
          update: {
            quantity: Number(branchBalance.previousQty || 0),
          },
          create: {
            tenantId,
            branchId: branchBalance.branchId,
            itemId: itemBefore.id,
            quantity: Number(branchBalance.previousQty || 0),
          },
        });
      }
    }`;

const block2Replace = `    const branchBalance = before?.branchBalance;
    if (branchBalance?.branchId) {
      const branch = await this.prisma.branch.findUnique({ where: { id: branchBalance.branchId } });
      if (branch) {
        const godown = await this.prisma.godown.findFirst({
          where: { tenantId, code: \`GDN-\${branch.code}\` }
        });
        if (godown) {
          if (
            branchBalance.previousQty === null ||
            branchBalance.previousQty === undefined
          ) {
            await this.prisma.godownInventoryBalance.deleteMany({
              where: {
                tenantId,
                itemId: itemBefore.id,
                godownId: godown.id,
              },
            });
          } else {
            await this.prisma.godownInventoryBalance.upsert({
              where: {
                tenantId_godownId_itemId: {
                  tenantId,
                  godownId: godown.id,
                  itemId: itemBefore.id,
                },
              },
              update: {
                quantity: Number(branchBalance.previousQty || 0),
              },
              create: {
                tenantId,
                godownId: godown.id,
                itemId: itemBefore.id,
                quantity: Number(branchBalance.previousQty || 0),
              },
            });
          }
        }
      }
    }`;

text = text.replace(block2Target, block2Replace);

// We need to also clean up inventoryLedger references in rollback logic if any
text = text.replace(/await this\.prisma\.inventoryLedger\.deleteMany/g, "await this.prisma.stockLedger.deleteMany");
text = text.replace(/referenceType:/g, "remarks:");


fs.writeFileSync(file, text);
