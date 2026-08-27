import * as fs from 'fs';
import * as path from 'path';

const file = path.join(__dirname, '../src/invoices/invoices.service.ts');
let text = fs.readFileSync(file, 'utf-8');

// 1. createInvoice
const createTarget = `          await this.branchInventoryService.applyRequirementMovement(tx, {
            tenantId,
            branchId,
            requirements: stockRequirements,
            direction: 'OUT',
            txnType: InventoryTxnType.SALE,
            referenceType: 'INVOICE',
            referenceId: invoice.id,
            metadata: {
              invoiceNo: nextInvoiceNo,
            } as Prisma.InputJsonValue,
            batchRequirements: validItemsForStock.map((i) => ({
              itemId: i.linkedItemId!,
              batchNo: i.batchNo || null,
              quantity: this.roundQty(Number(i.qty) || 0),
            })),
          });`;
text = text.replace(createTarget, '// Replaced by Delivery Challan creation below');

const createEndTarget = `      return invoice;
    });
  }`;
const createEndReplacement = `      await this.deliveryChallanService.autoCreateFromInvoice(
        tx,
        tenantId,
        invoice.id,
        data.customerId,
        branchId,
        new Date(data.date),
        data.items
      );

      return invoice;
    });
  }`;
text = text.replace(createEndTarget, createEndReplacement);

// 2. createPosInvoice
const createPosTarget = `      await this.branchInventoryService.applyRequirementMovement(tx, {
        tenantId,
        branchId,
        requirements: stockRequirements,
        direction: 'OUT',
        txnType: InventoryTxnType.SALE,
        referenceType: 'INVOICE',
        referenceId: invoice.id,
        metadata: {
          invoiceNo: nextInvoiceNo,
          pos: true,
        } as Prisma.InputJsonValue,
        batchRequirements: validItemsForStock.map((i) => ({
          itemId: i.linkedItemId!,
          batchNo: i.batchNo || null,
          quantity: this.roundQty(Number(i.qty) || 0),
        })),
      });`;
text = text.replace(createPosTarget, '// Replaced by Delivery Challan creation below');

const createPosEndTarget = `      return invoice;
    });
  }

  async update(`;
const createPosEndReplacement = `      await this.deliveryChallanService.autoCreateFromInvoice(
        tx,
        tenantId,
        invoice.id,
        data.customerId,
        branchId,
        new Date(data.date || new Date()),
        data.items
      );

      return invoice;
    });
  }

  async update(`;
text = text.replace(createPosEndTarget, createPosEndReplacement);

// 3. updateInvoice
const updateOutTarget = `        if (oldBranchId) {
          await this.branchInventoryService.applyRequirementMovement(tx, {
            tenantId,
            branchId: oldBranchId,
            requirements: oldStockRequirements,
            direction: 'IN',
            txnType: InventoryTxnType.INVOICE_CANCELLATION,
            referenceType: 'INVOICE_UPDATE_REVERSAL',
            referenceId: invoiceId,
            allowNegative: true,
            batchRequirements: oldItemsWithBatch.map((i) => ({
              itemId: i.itemId,
              batchNo: i.batchNo || null,
              quantity: this.roundQty(Number(i.qty) || 0),
            })),
          });
        }`;
text = text.replace(updateOutTarget, `        if (oldBranchId) {
          await this.deliveryChallanService.revertChallanForInvoice(tx, tenantId, invoiceId, oldBranchId);
        }`);

const updateInTarget = `        await this.branchInventoryService.applyRequirementMovement(tx, {
          tenantId,
          branchId,
          requirements: stockRequirements,
          direction: 'OUT',
          txnType: InventoryTxnType.SALE,
          referenceType: 'INVOICE_UPDATE',
          referenceId: invoiceId,
          metadata: {
            invoiceNo: invoice.invoiceNo,
            reason: 'Invoice updated',
          } as Prisma.InputJsonValue,
          batchRequirements: validItemsForStock.map((i) => ({
            itemId: i.linkedItemId!,
            batchNo: i.batchNo || null,
            quantity: this.roundQty(Number(i.qty) || 0),
          })),
        });`;
text = text.replace(updateInTarget, '// Replaced by Delivery Challan creation below');

const updateEndTarget = `      return updatedInvoice;
    });
  }`;
const updateEndReplacement = `      await this.deliveryChallanService.autoCreateFromInvoice(
        tx,
        tenantId,
        invoiceId,
        data.customerId || invoice.customerId,
        branchId,
        new Date(data.date || invoice.date),
        data.items
      );

      return updatedInvoice;
    });
  }`;
text = text.replace(updateEndTarget, updateEndReplacement);

// 4. deleteInvoice (cancel)
const deleteTarget = `      if (invoice.branchId) {
        await this.branchInventoryService.applyRequirementMovement(tx, {
          tenantId,
          branchId: invoice.branchId,
          requirements: stockRequirements,
          direction: 'IN',
          txnType: InventoryTxnType.INVOICE_CANCELLATION,
          referenceType: 'INVOICE_DELETION',
          referenceId: id,
          allowNegative: true,
          batchRequirements: oldItemsWithBatch.map((i) => ({
            itemId: i.itemId,
            batchNo: i.batchNo || null,
            quantity: this.roundQty(Number(i.qty) || 0),
          })),
        });
      }`;
text = text.replace(deleteTarget, `      if (invoice.branchId) {
        await this.deliveryChallanService.revertChallanForInvoice(tx, tenantId, id, invoice.branchId);
      }`);

fs.writeFileSync(file, text);
