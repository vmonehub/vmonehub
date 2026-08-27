import * as fs from 'fs';
import * as path from 'path';

const file = path.join(__dirname, '../src/branch-inventory/branch-inventory.service.ts');
let text = fs.readFileSync(file, 'utf-8');

const faultyLogic = `      // Process Batch Balances if provided
      if (params.batchRequirements && params.batchRequirements.length > 0) {
        for (const batchReq of params.batchRequirements) {`;

const correctedLogic = `      // Process Batch Balances if provided
      if (params.batchRequirements && params.batchRequirements.length > 0) {
        const itemBatches = params.batchRequirements.filter(b => b.itemId === itemId);
        for (const batchReq of itemBatches) {`;

text = text.replace(faultyLogic, correctedLogic);
fs.writeFileSync(file, text);
