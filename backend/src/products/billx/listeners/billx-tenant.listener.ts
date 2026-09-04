// @ts-nocheck
import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { PrismaService } from '../../../core/prisma/prisma.service';

@Injectable()
export class BillxTenantListener {
  private readonly logger = new Logger(BillxTenantListener.name);

  constructor(private prisma: PrismaService) {}

  @OnEvent('TenantCreatedEvent')
  async handleTenantCreatedEvent(payload: any) {
    this.logger.log(`Handling TenantCreatedEvent for BillX: ${payload.tenantId}`);
    // Here we could initialize default ledgers, categories, etc. for BillX if needed.
    // For now, most things are lazily created or not strictly required at creation.
  }

  @OnEvent('TenantDeletedEvent')
  async handleTenantDeletedEvent(payload: any) {
    const tenantId = payload.tenantId;
    this.logger.log(`Handling TenantDeletedEvent for BillX. Purging data for tenant: ${tenantId}`);

    // Asynchronously purge all BillX domain data for this tenant
    // This removes the cross-module coupling from Core TenantsService
    await this.prisma.$transaction(async (tx) => {
      await tx.invoiceShareLog.deleteMany({ where: { tenantId } });
      await tx.featureUsageLog.deleteMany({ where: { tenantId } });
      await tx.importRowLog.deleteMany({ where: { tenantId } });
      await tx.importLog.deleteMany({ where: { tenantId } });
      
      await tx.customerLedger.deleteMany({ where: { tenantId } });
      await tx.inventoryLedger.deleteMany({ where: { tenantId } });
      await tx.branchInventoryBalance.deleteMany({ where: { tenantId } });
      await tx.stockAdjustment.deleteMany({ where: { tenantId } });
      
      await tx.stockTransferItem.deleteMany({
        where: { stockTransfer: { tenantId } },
      });
      await tx.stockTransfer.deleteMany({ where: { tenantId } });
      
      await tx.refund.deleteMany({
        where: {
          OR: [{ creditNote: { tenantId } }, { debitNote: { tenantId } }],
        },
      });
      await tx.payment.deleteMany({ where: { tenantId } });
      
      await tx.creditNoteItem.deleteMany({
        where: { creditNote: { tenantId } },
      });
      await tx.creditNote.deleteMany({ where: { tenantId } });
      
      await tx.debitNoteItem.deleteMany({
        where: { debitNote: { tenantId } },
      });
      await tx.debitNote.deleteMany({ where: { tenantId } });
      
      await tx.quotationItem.deleteMany({
        where: { quotation: { tenantId } },
      });
      await tx.quotation.deleteMany({ where: { tenantId } });
      
      await tx.deliveryChallanItem.deleteMany({
        where: { deliveryChallan: { tenantId } },
      });
      await tx.deliveryChallan.deleteMany({ where: { tenantId } });
      
      await tx.invoiceItem.deleteMany({
        where: { invoice: { tenantId } },
      });
      await tx.invoice.deleteMany({ where: { tenantId } });
      
      await tx.purchaseBillItem.deleteMany({
        where: { purchaseBill: { tenantId } },
      });
      await tx.purchaseBill.deleteMany({ where: { tenantId } });
      
      await tx.purchaseOrderItem.deleteMany({
        where: { purchaseOrder: { tenantId } },
      });
      await tx.purchaseOrder.deleteMany({ where: { tenantId } });
      
      await tx.expenseItem.deleteMany({
        where: { expense: { tenantId } },
      });
      await tx.expense.deleteMany({ where: { tenantId } });
      
      await tx.item.deleteMany({ where: { tenantId } });
      await tx.itemCategory.deleteMany({ where: { tenantId } });
      await tx.vendor.deleteMany({ where: { tenantId } });
      await tx.customer.deleteMany({ where: { tenantId } });
    });

    this.logger.log(`Successfully purged BillX data for tenant: ${tenantId}`);
  }
}
