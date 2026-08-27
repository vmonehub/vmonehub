import * as fs from 'fs';
import * as path from 'path';

const file = path.join(__dirname, '../src/purchases/purchases.service.ts');
let text = fs.readFileSync(file, 'utf-8');

// 1. In createPurchase (line 2653)
const createInventoryBlock = `            await this.branchInventoryService.applyRequirementMovement(tx, {
              tenantId,
              branchId: purchaseBranchId,
              requirements: new Map([[linkedItemId, qty]]),
              direction: 'IN',
              txnType: InventoryTxnType.PURCHASE,
              referenceType: 'PURCHASE',
              referenceId: purchase.id,
              metadata: {
                purchaseInvoiceNo: invoiceNo,
              } as Prisma.InputJsonValue,
            });`;
text = text.replace(createInventoryBlock, '// Handled by GRN auto-create below');

// End of createPurchase
const createEndBlock = `      return purchase;
    });
  }`;
const createEndReplacement = `      await this.grnService.autoCreateFromPurchase(
        tx,
        tenantId,
        purchase.id,
        supplierId,
        purchaseBranchId,
        new Date(date),
        rawPurchaseItemsData
      );

      return purchase;
    });
  }`;
text = text.replace(createEndBlock, createEndReplacement);

// 2. In updatePurchase
const updateInventoryOutBlock = `            await this.branchInventoryService.applyRequirementMovement(tx, {
              tenantId: resolvedTenantId,
              branchId: purchaseBranchId,
              requirements: new Map([
                [oldItem.itemId, this.roundQty(Number(oldItem.qty) || 0)],
              ]),
              direction: 'OUT',
              txnType: InventoryTxnType.PURCHASE,
              referenceType: 'PURCHASE_UPDATE_REVERSAL',
              referenceId: id,
              allowNegative: true,
            });`;
text = text.replace(updateInventoryOutBlock, '// Reverted by GRN Reversal below');

const updateInventoryInBlock = `          await this.branchInventoryService.applyRequirementMovement(tx, {
            tenantId: resolvedTenantId,
            branchId: purchaseBranchId,
            requirements: new Map([[linkedItemId, qty]]),
            direction: 'IN',
            txnType: InventoryTxnType.PURCHASE,
            referenceType: 'PURCHASE_UPDATE',
            referenceId: id,
            metadata: {
              purchaseInvoiceNo: data.invoiceNo || currentPurchase.invoiceNo,
            } as Prisma.InputJsonValue,
          });`;
text = text.replace(updateInventoryInBlock, '// Handled by GRN auto-create below');

// Inside updatePurchase, there is a transaction. We should revert GRN right after finding currentPurchase.
const updateTransactionStart = `        const currentM = await tx.purchase.findUnique({ where: { id } });
        if (!currentM) throw new Error('Purchase not found');`;
const updateTransactionStartReplacement = `        const currentM = await tx.purchase.findUnique({ where: { id } });
        if (!currentM) throw new Error('Purchase not found');
        
        await this.grnService.revertGrnForPurchase(tx, resolvedTenantId, id, purchaseBranchId);`;
text = text.replace(updateTransactionStart, updateTransactionStartReplacement);

const updateTransactionEnd = `      return updatedPurchase;
    });
  }`;
const updateTransactionEndReplacement = `      await this.grnService.autoCreateFromPurchase(
        tx,
        resolvedTenantId,
        id,
        data.supplierId || currentPurchase.supplierId,
        purchaseBranchId,
        new Date(data.date || currentPurchase.date),
        rawPurchaseItemsData
      );

      return updatedPurchase;
    });
  }`;
text = text.replace(updateTransactionEnd, updateTransactionEndReplacement);


// 3. In remove (deletePurchase)
const deleteInventoryOutBlock = `          await this.branchInventoryService.applyRequirementMovement(tx, {
            tenantId,
            branchId: purchaseBranchId,
            requirements: new Map([
              [item.itemId, this.roundQty(Number(item.qty) || 0)],
            ]),
            direction: 'OUT',
            txnType: InventoryTxnType.PURCHASE,
            referenceType: 'PURCHASE_DELETION',
            referenceId: id,
            allowNegative: true,
          });`;
text = text.replace(deleteInventoryOutBlock, '// Reverted by GRN Reversal below');

// Inside remove transaction
const removeTransactionStart = `      // 1. Mark purchase as void`;
const removeTransactionStartReplacement = `      await this.grnService.revertGrnForPurchase(tx, tenantId, id, purchaseBranchId);
      // 1. Mark purchase as void`;
text = text.replace(removeTransactionStart, removeTransactionStartReplacement);

fs.writeFileSync(file, text);
