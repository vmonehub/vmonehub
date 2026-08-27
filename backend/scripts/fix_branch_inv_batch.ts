import * as fs from 'fs';
import * as path from 'path';

const file = path.join(__dirname, '../src/branch-inventory/branch-inventory.service.ts');
let text = fs.readFileSync(file, 'utf-8');

text = text.replace(
  /batchRequirements\?: Array<\{itemId: string; batchNo: string; expiryDate\?: Date \| null; quantity: number\}>;/,
  "batchRequirements?: Array<{itemId: string; batchNo?: string | null; expiryDate?: Date | null; quantity: number}>;"
);

fs.writeFileSync(file, text);
