import * as fs from 'fs';
import * as path from 'path';

const controllerFile = path.join(__dirname, '../src/invoices/invoices.controller.ts');
let controllerContent = fs.readFileSync(controllerFile, 'utf-8');
controllerContent = controllerContent.replace(/@Patch\(':id\/compliance'\)[\s\S]*?updateCompliance[\s\S]*?\}\n/g, '');
fs.writeFileSync(controllerFile, controllerContent);

const serviceFile = path.join(__dirname, '../src/invoices/invoices.service.ts');
let serviceContent = fs.readFileSync(serviceFile, 'utf-8');
serviceContent = serviceContent.replace(/invoiceId: invoice\.id,/g, 'tenantId: invoice.tenantId,\n              invoiceId: invoice.id,');
serviceContent = serviceContent.replace(/id: invoice\.id,\n\s*number: invoice\.number,\n\s*date: invoice\.date,\n\s*grandTotal: invoice\.grandTotal,/g, 'id: invoice.id,\n                number: invoice.number,\n                date: invoice.date,\n                subtotal: (invoice as any).subtotal || 0,\n                cgst: (invoice as any).cgst || 0,\n                sgst: (invoice as any).sgst || 0,\n                igst: (invoice as any).igst || 0,\n                grandTotal: invoice.grandTotal,');
fs.writeFileSync(serviceFile, serviceContent);
