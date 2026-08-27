import * as fs from 'fs';
import * as path from 'path';

const file = path.join(__dirname, '../src/branch-inventory/branch-inventory.service.ts');
let text = fs.readFileSync(file, 'utf-8');

// Add batchRequirements to the interface
if (!text.includes('batchRequirements?:')) {
  text = text.replace(
    /allowNegative\?: boolean;\n\s+metadata\?: Prisma\.InputJsonValue;\n\s+\},/,
    "allowNegative?: boolean;\n      metadata?: Prisma.InputJsonValue;\n      batchRequirements?: Array<{itemId: string; batchNo: string; expiryDate?: Date | null; quantity: number}>;\n    },"
  );
  
  // Find where it updates GodownInventoryBalance and add batch update loop right after
  const batchLogic = `
      // Process Batch Balances if provided
      if (params.batchRequirements && params.batchRequirements.length > 0) {
        for (const batchReq of params.batchRequirements) {
          if (!batchReq.batchNo || batchReq.quantity <= 0) continue;
          
          const batchDelta = params.direction === 'OUT' ? -batchReq.quantity : batchReq.quantity;
          
          const existingBatch = await tx.godownBatchBalance.findUnique({
            where: {
              godownId_itemId_batchNo: {
                godownId,
                itemId: batchReq.itemId,
                batchNo: batchReq.batchNo
              }
            }
          });

          if (existingBatch) {
            await tx.godownBatchBalance.update({
              where: { id: existingBatch.id },
              data: { quantity: { increment: batchDelta } }
            });
          } else {
            await tx.godownBatchBalance.create({
              data: {
                tenantId: params.tenantId,
                godownId,
                itemId: batchReq.itemId,
                batchNo: batchReq.batchNo,
                expiryDate: batchReq.expiryDate || null,
                quantity: batchDelta
              }
            });
          }
        }
      }
`;
  
  // Insert it right after the loop finishes `for (const [itemId, qty] of requirements.entries()) { ... }`
  // Wait, no. The ledger creation happens inside the `for (const [itemId, qty] of requirements.entries())` loop.
  // It's better to insert batch logic right after the `await tx.godownInventoryBalance.updateMany(...)` block.
  
  const targetInventoryUpdate = `              const rowAfter = await tx.godownInventoryBalance.findUnique({
                where: {
                   tenantId_godownId_itemId: {
                      tenantId: params.tenantId,
                      godownId,
                      itemId
                   }
                }
              });`;
              
  text = text.replace(targetInventoryUpdate, targetInventoryUpdate + batchLogic);
  fs.writeFileSync(file, text);
}
