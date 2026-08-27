import { Project, SyntaxKind } from 'ts-morph';
import * as path from 'path';

const project = new Project();

// Fix branch-inventory.service.ts
const branchInvPath = path.join(__dirname, '../src/branch-inventory/branch-inventory.service.ts');
const branchInvFile = project.addSourceFileAtPath(branchInvPath);
const branchInvCls = branchInvFile.getClass('BranchInventoryService');
if (branchInvCls) {
  const upsertZeroBalanceRow = branchInvCls.getMethod('upsertZeroBalanceRow');
  if (upsertZeroBalanceRow) {
    let text = upsertZeroBalanceRow.getBodyText() || '';
    text = text.replace(/txnType: 'INITIAL_STOCK',/g, "transactionType: 'INITIAL_STOCK',");
    text = text.replace(/referenceType: 'SYSTEM_SEED',/g, "remarks: 'SYSTEM_SEED',");
    text = text.replace(/quantity: seedQty,/g, "quantity: seedQty,\n            balanceAfter: seedQty,");
    upsertZeroBalanceRow.setBodyText(text);
  }

  const applyRequirementMovement = branchInvCls.getMethod('applyRequirementMovement');
  if (applyRequirementMovement) {
    let text = applyRequirementMovement.getBodyText() || '';
    
    // We need to fetch the row AFTER update to get the correct balanceAfter
    text = text.replace(/const updateResult = await tx\.godownInventoryBalance\.updateMany\(\{[\s\S]*?\}\);/g, `
        const updateResult = await tx.godownInventoryBalance.updateMany({
          where: {
            tenantId: params.tenantId,
            godownId,
            itemId,
            ...(delta < 0 && !params.allowNegative
              ? { quantity: { gte: Math.abs(delta) } }
              : {}),
          },
          data: {
            quantity: {
              increment: delta,
            },
          },
        });
        
        const rowAfter = await tx.godownInventoryBalance.findUnique({
          where: {
             tenantId_godownId_itemId: {
                tenantId: params.tenantId,
                godownId,
                itemId
             }
          }
        });
    `);

    text = text.replace(/txnType: params\.txnType,/g, "transactionType: params.txnType,");
    text = text.replace(/referenceType: params\.referenceType,/g, "remarks: params.referenceType,");
    text = text.replace(/referenceId: params\.referenceId \|\| null,/g, "referenceId: params.referenceId || null,\n            balanceAfter: rowAfter?.quantity || 0,");
    text = text.replace(/metadata: params\.metadata as any,/g, "");

    applyRequirementMovement.setBodyText(text);
  }
}
branchInvFile.saveSync();


// Fix items.service.ts
const itemsSvcPath = path.join(__dirname, '../src/items/items.service.ts');
const itemsSvcFile = project.addSourceFileAtPath(itemsSvcPath);
const itemsSvcCls = itemsSvcFile.getClass('ItemsService');
if (itemsSvcCls) {
  const createStockTransfer = itemsSvcCls.getMethod('createStockTransfer');
  if (createStockTransfer) {
    let text = createStockTransfer.getBodyText() || '';
    // Replace the ledger creation with explicit fetching of the updated row
    text = text.replace(/await tx\.stockLedger\.createMany\(\{[\s\S]*\}\);/g, `
        const destStock = await tx.godownInventoryBalance.findUnique({
          where: {
            tenantId_godownId_itemId: {
              tenantId,
              godownId: toGodownId,
              itemId: data.itemId,
            },
          },
        });
        
        await tx.stockLedger.create({
          data: {
            tenantId,
            godownId: fromGodownId,
            itemId: data.itemId,
            transactionType: 'TRANSFER_OUT',
            quantity: -data.quantity,
            balanceAfter: Number(sourceStock.quantity) - data.quantity,
            referenceId: data.referenceNo || null,
            remarks: data.note || 'STOCK_TRANSFER',
          }
        });
        
        await tx.stockLedger.create({
          data: {
            tenantId,
            godownId: toGodownId,
            itemId: data.itemId,
            transactionType: 'TRANSFER_IN',
            quantity: data.quantity,
            balanceAfter: Number(destStock?.quantity || data.quantity),
            referenceId: data.referenceNo || null,
            remarks: data.note || 'STOCK_TRANSFER',
          }
        });
    `);
    createStockTransfer.setBodyText(text);
  }
}
itemsSvcFile.saveSync();
