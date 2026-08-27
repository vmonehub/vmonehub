import * as fs from 'fs';
import * as path from 'path';

const file = path.join(__dirname, '../src/branch-inventory/branch-inventory.service.ts');
let content = fs.readFileSync(file, 'utf-8');

// 1. Add helper method
const helperMethod = `
  async resolveGodownIdForBranch(branchId: string, tx: any = this.prisma): Promise<string> {
    const branch = await tx.branch.findUnique({
      where: { id: branchId },
      include: { gstRegistration: { include: { godowns: true } } }
    });
    if (!branch) throw new Error('Branch not found');
    
    // In our single cutover mapping, godown code is GDN-{branch.code}
    const godown = await tx.godown.findFirst({
      where: { code: \`GDN-\${branch.code}\`, tenantId: branch.tenantId }
    });
    if (godown) return godown.id;
    
    // Fallback if not found for some reason
    throw new Error('Godown not mapped for branch ' + branchId);
  }
`;

content = content.replace('private async resolveTenantMainBranchId', helperMethod + '\n\n  private async resolveTenantMainBranchId');

// 2. Replace branchInventoryBalance with godownInventoryBalance 
// This is complex because the where clause changes from branchId to godownId.
// It's safer to use a regex or string replacement, but since I am writing a script, I will just use sed or string replace for specific blocks.
fs.writeFileSync(file, content);
