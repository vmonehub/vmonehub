import * as fs from 'fs';
import * as path from 'path';

const file = path.join(__dirname, '../src/imports/imports.service.ts');
let text = fs.readFileSync(file, 'utf-8');

// Replace usages of `tenantId_branchId_itemId` to `tenantId_godownId_itemId` 
// and `branchId: branch.id` to `godownId` in imports.service.ts

text = text.replace(/tenantId_branchId_itemId: \{/g, 'tenantId_godownId_itemId: {');

// In imports.service.ts, the first failure is line 1500+:
// We need to fetch godownId before using it.
text = text.replace(/await this\.prisma\.godownInventoryBalance\.findUnique\(\{[\s\S]*?branchId: branch\.id,[\s\S]*?\}\)/g, 
  `await (async () => {
    const godown = await this.prisma.godown.findFirst({
      where: { code: \`GDN-\${branch.code}\`, tenantId: params.tenantId }
    });
    if (!godown) return null;
    return this.prisma.godownInventoryBalance.findUnique({
      where: {
        tenantId_godownId_itemId: {
          tenantId: params.tenantId,
          godownId: godown.id,
          itemId,
        }
      }
    });
  })()`);

text = text.replace(/await this\.prisma\.godownInventoryBalance\.upsert\(\{[\s\S]*?where: \{[\s\S]*?tenantId_godownId_itemId: \{[\s\S]*?tenantId: params\.tenantId,[\s\S]*?branchId: branch\.id,[\s\S]*?itemId,[\s\S]*?\},[\s\S]*?\},[\s\S]*?update: \{\},[\s\S]*?create: \{[\s\S]*?tenantId: params\.tenantId,[\s\S]*?branchId: branch\.id,[\s\S]*?itemId,[\s\S]*?quantity: nextQty,[\s\S]*?\},[\s\S]*?\}\);/g, 
  `await (async () => {
    const godown = await this.prisma.godown.findFirst({
      where: { code: \`GDN-\${branch.code}\`, tenantId: params.tenantId }
    });
    if (!godown) throw new Error('Godown not found for branch ' + branch.id);
    return this.prisma.godownInventoryBalance.upsert({
      where: {
        tenantId_godownId_itemId: {
          tenantId: params.tenantId,
          godownId: godown.id,
          itemId,
        }
      },
      update: {},
      create: {
        tenantId: params.tenantId,
        godownId: godown.id,
        itemId,
        quantity: nextQty,
      },
    });
  })()`);

// Second failure block (line 2258+):
text = text.replace(/await this\.prisma\.godownInventoryBalance\.deleteMany\(\{[\s\S]*?where: \{[\s\S]*?tenantId,[\s\S]*?itemId: itemBefore\.id,[\s\S]*?branchId: branchBalance\.branchId,[\s\S]*?\},[\s\S]*?\}\);/g, 
  `await (async () => {
    const br = await this.prisma.branch.findUnique({ where: { id: branchBalance.branchId } });
    if (!br) return;
    const godown = await this.prisma.godown.findFirst({
      where: { code: \`GDN-\${br.code}\`, tenantId }
    });
    if (!godown) return;
    await this.prisma.godownInventoryBalance.deleteMany({
      where: {
        tenantId,
        itemId: itemBefore.id,
        godownId: godown.id,
      },
    });
  })()`);

text = text.replace(/await this\.prisma\.godownInventoryBalance\.upsert\(\{[\s\S]*?where: \{[\s\S]*?tenantId_godownId_itemId: \{[\s\S]*?tenantId,[\s\S]*?branchId: branchBalance\.branchId,[\s\S]*?itemId: itemBefore\.id,[\s\S]*?\},[\s\S]*?\},[\s\S]*?update: \{[\s\S]*?quantity: Number\(branchBalance\.previousQty \|\| 0\),[\s\S]*?\},[\s\S]*?create: \{[\s\S]*?tenantId,[\s\S]*?branchId: branchBalance\.branchId,[\s\S]*?itemId: itemBefore\.id,[\s\S]*?quantity: Number\(branchBalance\.previousQty \|\| 0\),[\s\S]*?\},[\s\S]*?\}\);/g, 
  `await (async () => {
    const br = await this.prisma.branch.findUnique({ where: { id: branchBalance.branchId } });
    if (!br) return;
    const godown = await this.prisma.godown.findFirst({
      where: { code: \`GDN-\${br.code}\`, tenantId }
    });
    if (!godown) return;
    await this.prisma.godownInventoryBalance.upsert({
      where: {
        tenantId_godownId_itemId: {
          tenantId,
          godownId: godown.id,
          itemId: itemBefore.id,
        }
      },
      update: {
        quantity: Number(branchBalance.previousQty || 0),
      },
      create: {
        tenantId,
        godownId: godown.id,
        itemId: itemBefore.id,
        quantity: Number(branchBalance.previousQty || 0),
      },
    });
  })()`);

fs.writeFileSync(file, text);
