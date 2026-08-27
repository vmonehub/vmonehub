import * as fs from 'fs';
import * as path from 'path';

const file = path.join(__dirname, '../src/branch-inventory/branch-inventory.service.ts');
let content = fs.readFileSync(file, 'utf-8');

content = content.replace(
  `const godownId = await this.resolveGodownIdForBranch(mainBranchId, tx);\n    const hasAnyBranchBalance = await tx.godownInventoryBalance.findFirst({\n      where: { tenantId, itemId },\n      select: { id: true },\n    });\n\n    const item = await tx.item.findFirst({\n      where: { id: itemId, tenantId },\n      select: { id: true, stock: true },\n    });\n    if (!item) {\n      return;\n    }\n\n    const mainBranchId = await this.resolveTenantMainBranchId(tenantId, tx);`,
  `const item = await tx.item.findFirst({\n      where: { id: itemId, tenantId },\n      select: { id: true, stock: true },\n    });\n    if (!item) {\n      return;\n    }\n\n    const mainBranchId = await this.resolveTenantMainBranchId(tenantId, tx);\n    const godownId = await this.resolveGodownIdForBranch(mainBranchId, tx);\n    const hasAnyBranchBalance = await tx.godownInventoryBalance.findFirst({\n      where: { tenantId, itemId },\n      select: { id: true },\n    });`
);

fs.writeFileSync(file, content);
