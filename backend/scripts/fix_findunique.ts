import * as fs from 'fs';
import * as path from 'path';

const file = path.join(__dirname, '../src/invoices/delivery-challan.service.ts');
let text = fs.readFileSync(file, 'utf-8');

text = text.replace(
  /const challan = await this\.prisma\.deliveryChallan\.findUnique\(\{/,
  'const challan = await this.prisma.deliveryChallan.findFirst({'
);

text = text.replace(
  /eInvoiceMeta:/,
  'einvoiceMeta:'
);

fs.writeFileSync(file, text);
