import { Project, SyntaxKind } from 'ts-morph';
import * as path from 'path';

const project = new Project();
const sourceFile = project.addSourceFileAtPath(path.join(__dirname, '../src/items/items.service.ts'));
const itemsServiceClass = sourceFile.getClass('ItemsService');

if (itemsServiceClass) {
  const getGodownSummary = itemsServiceClass.getMethod('getGodownSummary');
  if (getGodownSummary) {
    getGodownSummary.setBodyText(`
      const godowns = await this.prisma.godown.findMany({
        where: { tenantId },
        include: {
          inventoryBalances: {
            include: { 
              item: { 
                select: { 
                  id: true,
                  price: true,
                  averageCost: true 
                } 
              } 
            }
          }
        }
      });

      return godowns.map((godown: any) => {
        let totalValue = 0;
        let totalItems = 0;
        let lowStockCount = 0;

        for (const balance of godown.inventoryBalances) {
          const qty = Number(balance.quantity || 0);
          if (qty > 0) {
            const cost = Number(balance.item.price || balance.item.averageCost || 0);
            totalValue += qty * cost;
            totalItems++;
            if (qty < 10) lowStockCount++; // Basic threshold
          }
        }

        return {
          id: godown.id,
          name: godown.name,
          type: 'WAREHOUSE',
          location: 'Default',
          value: Math.round(totalValue),
          itemCount: totalItems,
          lowStockItems: lowStockCount,
          capacity: 100, // Percentage
          utilization: Math.min(100, Math.round((totalItems / 1000) * 100))
        };
      });
    `);
  }

  const createStockTransfer = itemsServiceClass.getMethod('createStockTransfer');
  if (createStockTransfer) {
    createStockTransfer.setBodyText(`
      return await this.prisma.$transaction(async (tx) => {
        const fromGodownId = await this.resolveGodownIdForBranch(data.fromBranchId, tx);
        const toGodownId = await this.resolveGodownIdForBranch(data.toBranchId, tx);

        // 1. Check source stock
        const sourceStock = await tx.godownInventoryBalance.findUnique({
          where: {
            tenantId_godownId_itemId: {
              tenantId,
              godownId: fromGodownId,
              itemId: data.itemId,
            },
          },
        });

        if (!sourceStock || Number(sourceStock.quantity) < data.quantity) {
          throw new Error('Insufficient stock in source godown');
        }

        // 2. Reduce from source
        await tx.godownInventoryBalance.update({
          where: {
            tenantId_godownId_itemId: {
              tenantId,
              godownId: fromGodownId,
              itemId: data.itemId,
            },
          },
          data: { quantity: { decrement: data.quantity } },
        });

        // 3. Add to destination
        await tx.godownInventoryBalance.upsert({
          where: {
            tenantId_godownId_itemId: {
              tenantId,
              godownId: toGodownId,
              itemId: data.itemId,
            },
          },
          create: {
            tenantId,
            godownId: toGodownId,
            itemId: data.itemId,
            quantity: data.quantity,
          },
          update: {
            quantity: { increment: data.quantity },
          },
        });

        // 4. Create Ledger Entries (OUT and IN)
        await tx.stockLedger.createMany({
          data: [
            {
              tenantId,
              godownId: fromGodownId,
              itemId: data.itemId,
              txnType: 'TRANSFER_OUT',
              quantity: -data.quantity,
              referenceType: 'STOCK_TRANSFER',
              referenceId: data.referenceNo || null,
              metadata: { toGodownId, note: data.note } as any,
            },
            {
              tenantId,
              godownId: toGodownId,
              itemId: data.itemId,
              txnType: 'TRANSFER_IN',
              quantity: data.quantity,
              referenceType: 'STOCK_TRANSFER',
              referenceId: data.referenceNo || null,
              metadata: { fromGodownId, note: data.note } as any,
            }
          ]
        });

        return { success: true };
      });
    `);
  }
}

sourceFile.saveSync();
