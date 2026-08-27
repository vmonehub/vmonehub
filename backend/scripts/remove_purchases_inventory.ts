import * as fs from 'fs';
import * as path from 'path';

const file = path.join(__dirname, '../src/purchases/purchases.service.ts');
let text = fs.readFileSync(file, 'utf-8');

// The block to replace in createPurchase
const createBlock = `            await this.branchInventoryService.applyRequirementMovement(tx, {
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

text = text.replace(createBlock, '// Handled by GRN auto-create below');

// Add grn auto create at end of createPurchase
const createEnd = `      return purchase;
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
text = text.replace(createEnd, createEndReplacement);

// ----------------------------------------------------
// The block in updatePurchase OUT (decrementing old)
const updateOutBlock = `            await this.branchInventoryService.applyRequirementMovement(tx, {
              tenantId: resolvedTenantId,
              branchId: purchaseBranchId,
              requirements: new Map([
                [oldItem.itemId, this.roundQty(Number(oldItem.qty) || 0)],
              ]),
              direction: 'OUT',
              txnType: InventoryTxnType.PURCHASE,
              referenceType: 'PURCHASE_UPDATE_REVERSAL',
              referenceId: purchaseId,
              allowNegative: true,
            });`;
text = text.replace(updateOutBlock, '// Reverted by GRN Reversal below');

// The block in updatePurchase IN (incrementing new)
const updateInBlock = `          await this.branchInventoryService.applyRequirementMovement(tx, {
            tenantId: resolvedTenantId,
            branchId: purchaseBranchId,
            requirements: new Map([[linkedItemId, qty]]),
            direction: 'IN',
            txnType: InventoryTxnType.PURCHASE,
            referenceType: 'PURCHASE_UPDATE',
            referenceId: purchaseId,
            metadata: {
              purchaseInvoiceNo: data.invoiceNo || currentPurchase.invoiceNo,
            } as Prisma.InputJsonValue,
          });`;
text = text.replace(updateInBlock, '// Handled by GRN auto-create below');

// Add grn revert and create at start and end of updatePurchase
const updateStart = `    return this.prisma.$transaction(async (tx) => {`;
const updateStartReplacement = `    return this.prisma.$transaction(async (tx) => {
      await this.grnService.revertGrnForPurchase(tx, resolvedTenantId, purchaseId, purchaseBranchId);
`;
text = text.replace(updateStart, updateStartReplacement);

const updateEnd = `      return updatedPurchase;
    });
  }`;
const updateEndReplacement = `      await this.grnService.autoCreateFromPurchase(
        tx,
        resolvedTenantId,
        purchaseId,
        data.supplierId || currentPurchase.supplierId,
        purchaseBranchId,
        new Date(data.date || currentPurchase.date),
        rawPurchaseItemsData
      );

      return updatedPurchase;
    });
  }`;
text = text.replace(updateEnd, updateEndReplacement);

// ----------------------------------------------------
// The block in deletePurchase OUT
const deleteOutBlock = `          await this.branchInventoryService.applyRequirementMovement(tx, {
            tenantId,
            branchId: purchaseBranchId,
            requirements: new Map([
              [item.itemId, this.roundQty(Number(item.qty) || 0)],
            ]),
            direction: 'OUT',
            txnType: InventoryTxnType.PURCHASE,
            referenceType: 'PURCHASE_DELETION',
            referenceId: purchaseId,
            allowNegative: true,
          });`;
text = text.replace(deleteOutBlock, '// Reverted by GRN Reversal below');

// Add grn revert at start of deletePurchase
const deleteStart = `    return this.prisma.$transaction(async (tx) => {`;
// We already replaced the string once for updatePurchase, so I should use a regex that is specific, or just replace the next occurrence.
// Wait! `deletePurchase` starts exactly like `updatePurchase`. I'll do this safely by matching the exact line inside `deletePurchase`.
const deleteTarget = `    return this.prisma.$transaction(async (tx) => {
      // 1. Mark purchase as void`;
const deleteReplacement = `    return this.prisma.$transaction(async (tx) => {
      await this.grnService.revertGrnForPurchase(tx, tenantId, purchaseId, purchaseBranchId);
      // 1. Mark purchase as void`;
text = text.replace(deleteTarget, deleteReplacement);

fs.writeFileSync(file, text);
