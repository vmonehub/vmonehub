import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AdjustmentType, InventoryTxnType, Prisma } from '@prisma/client';
import { BranchInventoryService } from '../branch-inventory/branch-inventory.service';

@Injectable()
export class StockAdjustmentService {
  constructor(
    private prisma: PrismaService,
    private branchInventoryService: BranchInventoryService,
  ) {}

  private toNumber(value: unknown) {
    const parsed = Number(value || 0);
    if (!Number.isFinite(parsed)) return 0;
    return parsed;
  }

  private roundQty(value: number) {
    if (!Number.isFinite(value)) return 0;
    return Math.round((value + Number.EPSILON) * 100) / 100;
  }

  async create(data: any, tenantId: string) {
    const { itemId, type, quantity, reason, referenceNo, adjustedAt } = data;
    const requestedBranchId = String(data?.branchId || '').trim();

    // Verify item exists and belongs to tenant
    const item = await this.prisma.item.findFirst({
      where: { id: itemId, tenantId },
    });

    if (!item) {
      throw new NotFoundException('Item not found');
    }

    const adjQty = this.roundQty(this.toNumber(quantity));
    if (adjQty < 0) {
      throw new BadRequestException('Adjustment quantity cannot be negative');
    }

    // Use a transaction to ensure both records are updated
    return this.prisma.$transaction(async (tx) => {
      const branchId =
        requestedBranchId ||
        (await this.branchInventoryService.resolvePrimaryBranchId(
          tenantId,
          tx,
        ));
      await this.branchInventoryService.assertBranchBelongsToTenant(
        tenantId,
        branchId,
        tx,
      );

      const currentGlobalStock = this.roundQty(this.toNumber(item.stock));
      const currentBranchStock =
        await this.branchInventoryService.getBranchItemQuantity(
          tx,
          tenantId,
          branchId,
          itemId,
        );

      let stockDelta = 0;
      if (type === AdjustmentType.ADDITION) {
        stockDelta = adjQty;
      } else if (
        type === AdjustmentType.SUBTRACTION ||
        type === AdjustmentType.DAMAGE ||
        type === AdjustmentType.RETURN
      ) {
        stockDelta = -adjQty;
      } else if (type === AdjustmentType.SET_ABSOLUTE) {
        stockDelta = this.roundQty(adjQty - currentBranchStock);
      }

      const newStock = this.roundQty(currentGlobalStock + stockDelta);
      if (newStock < -0.00001) {
        throw new BadRequestException(
          'Adjustment would make total stock negative. Reduce quantity.',
        );
      }

      if (stockDelta !== 0) {
        await this.branchInventoryService.applyRequirementMovement(tx, {
          tenantId,
          branchId,
          requirements: new Map([[itemId, Math.abs(stockDelta)]]),
          direction: stockDelta > 0 ? 'IN' : 'OUT',
          txnType:
            stockDelta > 0
              ? InventoryTxnType.ADJUSTMENT_IN
              : InventoryTxnType.ADJUSTMENT_OUT,
          referenceType: 'STOCK_ADJUSTMENT',
          referenceId: referenceNo || null,
          metadata: {
            type,
            reason: String(reason || '').trim() || null,
            absoluteTargetQty:
              type === AdjustmentType.SET_ABSOLUTE ? adjQty : undefined,
          } as Prisma.InputJsonValue,
        });
      }

      await tx.item.update({
        where: { id: itemId },
        data: { stock: newStock },
      });

      // Create adjustment record
      return tx.stockAdjustment.create({
        data: {
          tenantId,
          itemId,
          branchId,
          type,
          quantity: adjQty,
          reason,
          referenceNo,
          adjustedAt: adjustedAt ? new Date(adjustedAt) : new Date(),
        },
        include: {
          item: true,
        },
      });
    });
  }

  async findAll(tenantId: string) {
    return this.prisma.stockAdjustment.findMany({
      where: { tenantId },
      include: {
        item: true,
        branch: true,
      },
      orderBy: {
        adjustedAt: 'desc',
      },
    });
  }

  async findByItem(itemId: string, tenantId: string) {
    return this.prisma.stockAdjustment.findMany({
      where: { itemId, tenantId },
      include: {
        item: true,
        branch: true,
      },
      orderBy: {
        adjustedAt: 'desc',
      },
    });
  }
}
