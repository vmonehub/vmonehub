import * as fs from 'fs';
import * as path from 'path';

const file = path.join(__dirname, '../src/imports/imports.service.ts');
let text = fs.readFileSync(file, 'utf-8');

text = text.replace(/if \(branch && normalized\.stock !== null\) \{\n      const previousQty = existingBalance/,
  `if (branch && normalized.stock !== null) {
      const godown = await this.prisma.godown.findFirst({
        where: { code: \`GDN-\${branch.code}\`, tenantId: params.tenantId }
      });
      if (!godown) throw new Error('Godown not found');

      const existingBalance = await this.prisma.godownInventoryBalance.findUnique({
        where: {
          tenantId_godownId_itemId: {
            tenantId: params.tenantId,
            godownId: godown.id,
            itemId,
          },
        },
      });

      const previousQty = existingBalance`);

fs.writeFileSync(file, text);
