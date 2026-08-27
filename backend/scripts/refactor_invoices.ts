import * as fs from 'fs';
import * as path from 'path';

const file = path.join(__dirname, '../src/invoices/invoices.service.ts');
let content = fs.readFileSync(file, 'utf-8');

// Replace gstin access
content = content.replace(/tenant\.gstin/g, 'tenant.gstRegistrations?.[0]?.gstin');
content = content.replace(/branchTaxConfig\.gstin/g, 'branchTaxConfig.gstRegistration?.gstin');

fs.writeFileSync(file, content);
