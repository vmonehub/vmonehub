import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AdjustmentType } from '@prisma/client';

@Injectable()
export class StockAdjustmentService {
  constructor(private prisma: PrismaService) {}

  async create(data: any, tenantId: string) {
    const { itemId, type, quantity, reason, referenceNo, adjustedAt } = data;

    // Verify item exists and belongs to tenant
    const item = await this.prisma.item.findFirst({
      where: { id: itemId, tenantId },
    });

    if (!item) {
      throw new NotFoundException('Item not found');
    }

    // Calculate new stock
    let newStock = Number(item.stock);
    const adjQty = Number(quantity);

    if (type === AdjustmentType.ADDITION) {
      newStock += adjQty;
    } else if (
      type === AdjustmentType.SUBTRACTION ||
      type === AdjustmentType.DAMAGE ||
      type === AdjustmentType.RETURN
    ) {
      newStock -= adjQty;
    } else if (type === AdjustmentType.SET_ABSOLUTE) {
      newStock = adjQty;
    }

    // Use a transaction to ensure both records are updated
    return this.prisma.$transaction(async (tx) => {
      // Update item stock
      await tx.item.update({
        where: { id: itemId },
        data: { stock: newStock },
      });

      // Create adjustment record
      return tx.stockAdjustment.create({
        data: {
          tenantId,
          itemId,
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
      },
      orderBy: {
        adjustedAt: 'desc',
      },
    });
  }
}
