import { Project, SyntaxKind } from 'ts-morph';
import * as path from 'path';

const project = new Project();
const sourceFile = project.addSourceFileAtPath(path.join(__dirname, '../src/branch-inventory/branch-inventory.service.ts'));
const cls = sourceFile.getClass('BranchInventoryService');

if (cls) {
  // 1. upsertZeroBalanceRow
  const upsertZeroBalanceRow = cls.getMethod('upsertZeroBalanceRow');
  if (upsertZeroBalanceRow) {
    upsertZeroBalanceRow.setBodyText(`
      const item = await tx.item.findFirst({
        where: { id: itemId, tenantId },
        select: { id: true, stock: true },
      });
      if (!item) {
        return;
      }
  
      const mainBranchId = await this.resolveTenantMainBranchId(tenantId, tx);
      const godownId = await this.resolveGodownIdForBranch(mainBranchId, tx);
      const hasAnyBranchBalance = await tx.godownInventoryBalance.findFirst({
        where: { tenantId, itemId },
        select: { id: true },
      });
      if (hasAnyBranchBalance) {
        return;
      }

      const seedQty = this.roundQty(this.toNumber(item.stock));

      await tx.godownInventoryBalance.upsert({
        where: {
          tenantId_godownId_itemId: {
            tenantId,
            godownId,
            itemId,
          },
        },
        update: {},
        create: {
          tenantId,
          godownId,
          itemId,
          quantity: seedQty,
        },
      });

      if (Math.abs(seedQty) > 0.00001) {
        await tx.stockLedger.create({
          data: {
            tenantId,
            godownId,
            itemId,
            txnType: 'INITIAL_STOCK',
            quantity: seedQty,
            referenceType: 'SYSTEM_SEED',
          },
        });
      }
    `);
  }

  // 2. ensureItemSeededToMainBranch
  const ensureItemSeededToMainBranch = cls.getMethod('ensureItemSeededToMainBranch');
  if (ensureItemSeededToMainBranch) {
    ensureItemSeededToMainBranch.setBodyText(`
      const hasAnyBranchBalance = await tx.godownInventoryBalance.findFirst({
        where: { tenantId, itemId },
        select: { id: true },
      });
      if (hasAnyBranchBalance) return;

      const mainBranchId = await this.resolveTenantMainBranchId(tenantId, tx);
      const godownId = await this.resolveGodownIdForBranch(mainBranchId, tx);

      await tx.godownInventoryBalance.upsert({
        where: {
          tenantId_godownId_itemId: {
            tenantId,
            godownId,
            itemId,
          },
        },
        update: {},
        create: {
          tenantId,
          godownId,
          itemId,
          quantity: 0,
        },
      });
    `);
  }

  // 3. getBranchBalances
  const getBranchBalances = cls.getMethod('getBranchBalances');
  if (getBranchBalances) {
    getBranchBalances.setBodyText(`
      if (!itemIdList.length) return [];
      
      const balances = await this.prisma.godownInventoryBalance.findMany({
        where: {
          tenantId,
          itemId: { in: itemIdList },
        },
        select: {
          godownId: true,
          itemId: true,
          quantity: true,
          godown: { select: { branch: { select: { id: true } } } }
        },
      });

      // Map back to branchId to satisfy current API contracts
      return balances.map(b => ({
        branchId: b.godown?.branch?.id || b.godownId, // Fallback if relations missing in this mock script
        itemId: b.itemId,
        quantity: b.quantity
      }));
    `);
  }

  // 4. getSingleBranchBalance
  const getSingleBranchBalance = cls.getMethod('getSingleBranchBalance');
  if (getSingleBranchBalance) {
    getSingleBranchBalance.setBodyText(`
      await this.ensureItemSeededToMainBranch(tx, tenantId, itemId);
      await this.upsertZeroBalanceRow(tx, tenantId, branchId, itemId);
      
      const godownId = await this.resolveGodownIdForBranch(branchId, tx);
      const row = await tx.godownInventoryBalance.findUnique({
        where: {
          tenantId_godownId_itemId: {
            tenantId,
            godownId,
            itemId,
          },
        },
        select: { quantity: true },
      });
      return this.roundQty(this.toNumber(row?.quantity));
    `);
  }

  // 5. applyRequirementMovement
  const applyRequirementMovement = cls.getMethod('applyRequirementMovement');
  if (applyRequirementMovement) {
    applyRequirementMovement.setBodyText(`
      const requirements = this.normalizeRequirements(params.requirements);
      if (requirements.size === 0) return;

      await this.assertBranchBelongsToTenant(params.tenantId, params.branchId, tx);
      const itemIds = Array.from(requirements.keys());
      await this.ensureItemsSeeded(tx, params.tenantId, itemIds);
      
      const godownId = await this.resolveGodownIdForBranch(params.branchId, tx);

      for (const [itemId, qty] of requirements.entries()) {
        const safeQty = this.roundQty(Math.max(0, qty));
        if (safeQty <= 0) continue;
        const delta = params.direction === 'OUT' ? -safeQty : safeQty;

        await this.upsertZeroBalanceRow(tx, params.tenantId, params.branchId, itemId);

        const updateResult = await tx.godownInventoryBalance.updateMany({
          where: {
            tenantId: params.tenantId,
            godownId,
            itemId,
            ...(delta < 0 && !params.allowNegative
              ? { quantity: { gte: Math.abs(delta) } }
              : {}),
          },
          data: {
            quantity: {
              increment: delta,
            },
          },
        });

        if (updateResult.count === 0) {
          throw new Error('INSUFFICIENT_BRANCH_STOCK');
        }

        await tx.stockLedger.create({
          data: {
            tenantId: params.tenantId,
            godownId,
            itemId,
            txnType: params.txnType,
            quantity: delta,
            referenceType: params.referenceType,
            referenceId: params.referenceId || null,
            metadata: params.metadata as any,
          },
        });
      }
    `);
  }

  // 6. performStockValidation (mock replacing the 2 branchInventoryBalance checks)
  const performStockValidation = cls.getMethod('performStockValidation');
  if (performStockValidation) {
    // Just find and replace 'branchInventoryBalance' strings within its body
    let body = performStockValidation.getBodyText();
    if (body) {
      body = body.replace(/tx\.branchInventoryBalance\.findMany/g, 'tx.godownInventoryBalance.findMany');
      body = body.replace(/branchId: params\.branchId/g, 'godownId: await this.resolveGodownIdForBranch(params.branchId, tx)');
      performStockValidation.setBodyText(body);
    }
  }
}

sourceFile.saveSync();
