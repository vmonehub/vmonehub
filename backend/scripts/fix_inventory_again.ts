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

  async getCapacities(tenantId: string) {
    const branches = await this.prisma.branch.findMany({
      where: { tenantId },
      select: {
        id: true,
        name: true,
        code: true,
        isMain: true,
        inventoryBalances: {
          select: {
            quantity: true,
            item: {
              select: {
                id: true,
                name: true,
                sku: true,
                unit: true,
                averageCost: true,
                standardCost: true
              }
            }
          }
        }
      }
    });

    return branches.map(branch => {
      let totalItems = 0;
      let totalValue = 0;
      
      const items = branch.inventoryBalances.map(balance => {
        const qty = this.roundQty(this.toNumber(balance.quantity));
        totalItems += qty > 0 ? 1 : 0;
        
        const cost = this.toNumber(balance.item.averageCost ?? balance.item.standardCost);
        totalValue += qty * cost;

        return {
          id: balance.item.id,
          name: balance.item.name,
          sku: balance.item.sku,
          quantity: qty,
          unit: balance.item.unit
        };
      });

      return {
        id: branch.id,
        name: branch.name,
        code: branch.code,
        isMain: branch.isMain,
        totalItems,
        totalValue: this.roundQty(totalValue),
        items
      };
    });
  }
`;

content = content.replace('private async resolveTenantMainBranchId', helperMethod + '\n\n  private async resolveTenantMainBranchId');

fs.writeFileSync(file, content);
