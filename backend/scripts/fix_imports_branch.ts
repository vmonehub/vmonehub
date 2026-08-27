import * as fs from 'fs';
import * as path from 'path';

const file = path.join(__dirname, '../src/imports/imports.service.ts');
let text = fs.readFileSync(file, 'utf-8');

text = text.replace(/const godown = await this\.prisma\.godown\.findFirst\(\{[\s\S]*?where: \{ tenantId, code: \`GDN-\$\{branch\.code\}\` \}[\s\S]*?\}\);/g,
  `const branch = await this.prisma.branch.findUnique({ where: { id: branchBalance.branchId } });
        if (!branch) continue;
        const godown = await this.prisma.godown.findFirst({
          where: { tenantId, code: \`GDN-\${branch.code}\` }
        });`);

fs.writeFileSync(file, text);
