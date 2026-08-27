import * as fs from 'fs';
import * as path from 'path';

const file = path.join(__dirname, '../src/purchases/purchases.service.ts');
let text = fs.readFileSync(file, 'utf-8');

const target = `  async findAll(tenantId: string) {
    return this.prisma.purchase.findMany({
      where: {
        tenantId,
      },`;

const replacement = `  async findAll(tenantId: string, search?: string) {
    return this.prisma.purchase.findMany({
      where: {
        tenantId,
        ...(search ? {
           OR: [
              { invoiceNo: { contains: search, mode: 'insensitive' } },
              { supplier: { name: { contains: search, mode: 'insensitive' } } }
           ]
        } : {})
      },`;

text = text.replace(target, replacement);
fs.writeFileSync(file, text);
