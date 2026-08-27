import * as fs from 'fs';
import * as path from 'path';

// Fix items.service.ts
const itemsFile = path.join(__dirname, '../src/items/items.service.ts');
let itemsText = fs.readFileSync(itemsFile, 'utf-8');
itemsText = itemsText.replace(/metadata: \{ toGodownId, note: data\.note \} as any,/g, "");
itemsText = itemsText.replace(/metadata: \{ fromGodownId, note: data\.note \} as any,/g, "");
fs.writeFileSync(itemsFile, itemsText);

// Fix branch-inventory.service.ts
const branchInvFile = path.join(__dirname, '../src/branch-inventory/branch-inventory.service.ts');
let branchInvText = fs.readFileSync(branchInvFile, 'utf-8');
branchInvText = branchInvText.replace(/quantity: seedQty,\n                  balanceAfter: seedQty,/g, "quantity: seedQty,");
branchInvText = branchInvText.replace(/transactionType: 'INITIAL_STOCK',/g, "transactionType: 'INITIAL_STOCK',\n            balanceAfter: seedQty,");
branchInvText = branchInvText.replace(/balanceAfter: 0, \/\* Mock balance for rapid cutover \*\/\n                  balanceAfter: rowAfter\?\.quantity \|\| 0,/g, "balanceAfter: rowAfter?.quantity || 0,");
fs.writeFileSync(branchInvFile, branchInvText);
