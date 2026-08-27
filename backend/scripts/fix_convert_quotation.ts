import * as fs from 'fs';
import * as path from 'path';

const file = path.join(__dirname, '../src/invoices/invoices.service.ts');
let text = fs.readFileSync(file, 'utf-8');

// Inside convertQuotationToInvoice
const target = `      await this.deliveryChallanService.autoCreateFromInvoice(
        tx,
        tenantId,
        invoice.id,
        data.customerId,
        branchId,
        new Date(data.date || new Date()),
        data.items
      );`;

const replacement = `      await this.deliveryChallanService.autoCreateFromInvoice(
        tx,
        tenantId,
        invoice.id,
        quotation.customerId,
        branchId,
        new Date(invoice.date || new Date()),
        quotation.items
      );`;

text = text.replace(target, replacement);
fs.writeFileSync(file, text);
