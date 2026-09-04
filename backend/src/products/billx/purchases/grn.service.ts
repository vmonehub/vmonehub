import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../../core/prisma/prisma.service';
import { BranchInventoryService } from '../branch-inventory/branch-inventory.service';
import { InventoryTxnType } from '@prisma/client';

export interface GrnItemParams {
  itemId: string;
  quantity: number;
  batchNo?: string;
  expiryDate?: Date;
}

export interface CreateGrnParams {
  tenantId: string;
  supplierId: string;
  purchaseId?: string;
  godownId: string;
  date: Date;
  notes?: string;
  items: GrnItemParams[];
}

@Injectable()
export class GrnService {
  constructor(
    private prisma: PrismaService,
    private branchInventoryService: BranchInventoryService,
  ) {}

  async autoCreateFromPurchase(
    tx: any,
    tenantId: string,
    purchaseId: string,
    supplierId: string,
    purchaseBranchId: string,
    date: Date,
    items: any[],
  ) {
    const godownId = await this.branchInventoryService.resolveGodownIdForBranch(
      purchaseBranchId,
      tx,
    );

    const grnItems: GrnItemParams[] = items
      .map((i) => ({
        itemId: i.itemId || i.linkedItemId,
        quantity: Number(i.qty) || 0,
        batchNo: i.batchNo || null,
        expiryDate: i.expiryDate ? new Date(i.expiryDate) : undefined,
      }))
      .filter((i) => i.itemId && i.quantity > 0);

    if (grnItems.length === 0) return null;

    const grn = await tx.goodsReceiptNote.create({
      data: {
        tenantId,
        purchaseId,
        supplierId,
        godownId,
        status: 'RECEIVED',
        date,
        items: {
          create: grnItems.map((i) => ({
            itemId: i.itemId,
            quantity: i.quantity,
            batchNo: i.batchNo,
            expiryDate: i.expiryDate,
          })),
        },
      },
      include: { items: true },
    });

    await this.branchInventoryService.applyRequirementMovement(tx, {
      tenantId,
      branchId: purchaseBranchId,
      requirements: grnItems,
      direction: 'IN',
      txnType: InventoryTxnType.GRN,
      referenceType: 'GRN',
      referenceId: grn.id,
      allowNegative: true,
    });

    return grn;
  }

  async revertGrnForPurchase(
    tx: any,
    tenantId: string,
    purchaseId: string,
    purchaseBranchId: string,
  ) {
    const grns = await tx.goodsReceiptNote.findMany({
      where: { tenantId, purchaseId },
      include: { items: true },
    });

    for (const grn of grns) {
      if (grn.status === 'RECEIVED') {
        const mappedItems = grn.items.map((i) => ({
          itemId: i.itemId,
          quantity: Number(i.quantity) || 0,
          batchNo: i.batchNo,
          expiryDate: i.expiryDate,
        }));

        await this.branchInventoryService.applyRequirementMovement(tx, {
          tenantId,
          branchId: purchaseBranchId,
          requirements: mappedItems,
          direction: 'OUT',
          txnType: InventoryTxnType.GRN,
          referenceType: 'GRN_REVERSAL',
          referenceId: grn.id,
          allowNegative: true,
        });
      }

      await tx.goodsReceiptNote.delete({
        where: { id: grn.id },
      });
    }
  }
}
