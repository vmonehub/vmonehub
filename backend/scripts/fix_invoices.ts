import * as fs from 'fs';
import * as path from 'path';

const file = path.join(__dirname, '../src/invoices/invoices.service.ts');
let content = fs.readFileSync(file, 'utf-8');

// Revert and apply with `as any` to bypass TS errors in this intermediate state
content = content.replace(/tenant\.gstRegistrations\?\.\[0\]\?\.gstin/g, '(tenant as any).gstRegistrations?.[0]?.gstin || (tenant as any).gstin');
content = content.replace(/branchTaxConfig\.gstRegistration\?\.gstin/g, '(branchTaxConfig as any).gstRegistration?.gstin || (branchTaxConfig as any).gstin');

fs.writeFileSync(file, content);
