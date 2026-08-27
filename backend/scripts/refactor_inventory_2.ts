import * as fs from 'fs';
import * as path from 'path';

const file = path.join(__dirname, '../src/branch-inventory/branch-inventory.service.ts');
let content = fs.readFileSync(file, 'utf-8');

// Replace branchInventoryBalance with godownInventoryBalance in upsertZeroBalanceRow
content = content.replace(
  /const hasAnyBranchBalance = await tx\.branchInventoryBalance\.findFirst\(\{[\s\S]*?\}\);/g,
  `const godownId = await this.resolveGodownIdForBranch(mainBranchId, tx);\n    const hasAnyBranchBalance = await tx.godownInventoryBalance.findFirst({\n      where: { tenantId, itemId },\n      select: { id: true },\n    });`
);

content = content.replace(
  /await tx\.branchInventoryBalance\.upsert\(\{\s*where:\s*\{\s*tenantId_branchId_itemId:\s*\{\s*tenantId,\s*branchId:\s*mainBranchId,\s*itemId,\s*\},\s*\},\s*update:\s*\{\},\s*create:\s*\{\s*tenantId,\s*branchId:\s*mainBranchId,\s*itemId,\s*quantity:\s*seedQty,\s*\},\s*\}\);/g,
  `await tx.godownInventoryBalance.upsert({
      where: {
        tenantId_godownId_itemId: {
          tenantId,
          godownId,
          itemId,
        },
      },
      update: {},
      create: {
        tenantId,
        godownId,
        itemId,
        quantity: seedQty,
      },
    });`
);

fs.writeFileSync(file, content);
