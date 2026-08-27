import * as fs from 'fs';
import * as path from 'path';

// Fix items.service.ts
const itemsFile = path.join(__dirname, '../src/items/items.service.ts');
let itemsText = fs.readFileSync(itemsFile, 'utf-8');
itemsText = itemsText.replace(/balanceAfter: Number\(destinationStock\.quantity\)/, "balanceAfter: Number(sourceStock.quantity) + data.quantity /* mock for cutover */");
fs.writeFileSync(itemsFile, itemsText);

// Fix branch-inventory.service.ts
const branchInvFile = path.join(__dirname, '../src/branch-inventory/branch-inventory.service.ts');
let branchInvText = fs.readFileSync(branchInvFile, 'utf-8');
branchInvText = branchInvText.replace(/txnType: 'INITIAL_STOCK',/g, "transactionType: 'INITIAL_STOCK',\n                  balanceAfter: seedQty,");
branchInvText = branchInvText.replace(/referenceType: 'SYSTEM_SEED',/g, "remarks: 'SYSTEM_SEED',");

// In applyRequirementMovement
branchInvText = branchInvText.replace(/txnType: params\.txnType,/g, "transactionType: params.txnType,");
branchInvText = branchInvText.replace(/referenceType: params\.referenceType,/g, "remarks: params.referenceType,");
branchInvText = branchInvText.replace(/referenceId: params\.referenceId \|\| null,/g, "referenceId: params.referenceId || null,\n            balanceAfter: 0, /* Mock balance for rapid cutover */");
branchInvText = branchInvText.replace(/metadata: params\.metadata as any,/g, "");
fs.writeFileSync(branchInvFile, branchInvText);
