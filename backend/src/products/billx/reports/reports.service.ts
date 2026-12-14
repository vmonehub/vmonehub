import { BadRequestException, Injectable } from '@nestjs/common';
import { Prisma, TaxMode } from '@prisma/client';
import * as XLSX from 'xlsx';
import { PrismaService } from '../../../core/prisma/prisma.service';
import { SettingsService } from '../../../core/settings/settings.service';
import { sanitizeSheetData } from '../../../core/common/utils/csv-security.util';
import { resolveTaxModeContext } from '../../../core/common/config/tax-mode.config';

type InventoryCostingMethod =
  'MOVING_AVERAGE' | 'STANDARD_COST' | 'FIFO' | 'FEFO' | 'BATCH_LOT';

type InventoryCostContext = {
  method: InventoryCostingMethod;
  itemCostById: Map<
    string,
    { averageCost: number | null; standardCost: number | null }
  >;
  latestCostByItemId: Map<string, number>;
};

type InvoiceAttachmentMeta = {
  name: string;
  size: number;
  type?: string;
  lastModified?: number;
  url?: string;
};

type InvoicePoReferenceMeta = {
  poNumber: string;
  attachments: InvoiceAttachmentMeta[];
};

@Injectable()
export class ReportsService {
  constructor(private prisma: PrismaService) {}

  private roundMoney(value: number) {
    if (!Number.isFinite(value)) return 0;
    return Math.round((value + Number.EPSILON) * 100) / 100;
  }

  private normalizeName(value?: string | null) {
    return (value || '')
      .trim()
      .toLowerCase()
      .replace(/\s+/g, ' ')
      .replace(/[^a-z0-9 ]/g, '');
  }

  private normalizePhone(value?: string | null) {
    const digits = (value || '').replace(/\D/g, '');
    if (!digits) return '';
    return digits.length > 10 ? digits.slice(-10) : digits;
  }

  private isOutstandingCreditEntry(entry: {
    type?: string | null;
    refType?: string | null;
  }) {
    if (String(entry.type || '').toUpperCase() !== 'CREDIT') return false;
    const refType = String(entry.refType || '').toUpperCase();
    return refType === 'ADVANCE' || refType === 'ADJUSTMENT';
  }

  private getOutstandingCreditAmount(
    entry: {
      type?: string | null;
      refType?: string | null;
      refId?: string | null;
      amount?: unknown;
    },
    invoiceById: Map<string, { amountPaid: unknown }>,
  ) {
    if (!this.isOutstandingCreditEntry(entry)) return 0;
    const refType = String(entry.refType || '').toUpperCase();
    const amount = Number(entry.amount || 0);
    if (!Number.isFinite(amount) || amount <= 0) return 0;

    if (refType === 'ADVANCE') return amount;

    // ADJUSTMENT should be treated as usable credit only when cancellation had payment.
    const linkedInvoice = entry.refId
      ? invoiceById.get(entry.refId)
      : undefined;
    const paidAmount = Number(linkedInvoice?.amountPaid || 0);
    if (!Number.isFinite(paidAmount) || paidAmount <= 0) return 0;
    return Math.min(amount, paidAmount);
  }

  private getLineTaxableAmount(item: {
    total: unknown;
    cgst: unknown;
    sgst: unknown;
    igst: unknown;
  }) {
    const lineTotal = Number(item.total || 0);
    const lineTax =
      Number(item.cgst || 0) + Number(item.sgst || 0) + Number(item.igst || 0);
    return this.roundMoney(Math.max(0, lineTotal - lineTax));
  }

  private normalizeInventoryCostingMethod(
    value: unknown,
  ): InventoryCostingMethod {
    const normalized = (typeof value === 'string' ? value : '')
      .trim()
      .toUpperCase()
      .replace(/[\s-]+/g, '_');
    if (normalized === 'FIFO') return 'FIFO';
    if (normalized === 'FEFO') return 'FEFO';
    if (normalized === 'BATCH_LOT') return 'BATCH_LOT';
    if (normalized === 'STANDARD_COST') return 'STANDARD_COST';
    return 'MOVING_AVERAGE';
  }

  private normalizeUnitCost(value: unknown): number | null {
    const parsed = Number(value);
    if (!Number.isFinite(parsed) || parsed < 0) return null;
    return parsed;
  }

  private async getLatestPurchaseUnitCostMap(
    tenantId: string,
    itemIds: string[],
  ) {
    const uniqueItemIds = [...new Set(itemIds.filter(Boolean))];
    if (uniqueItemIds.length === 0) return new Map<string, number>();

    const purchaseItems = await this.prisma.purchaseItem.findMany({
      where: {
        itemId: { in: uniqueItemIds },
        purchase: {
          tenantId,
          status: { not: 'DRAFT' },
        },
      },
      select: {
        itemId: true,
        unitPrice: true,
        purchase: {
          select: { date: true },
        },
      },
      orderBy: [{ purchase: { date: 'desc' } }],
    });

    const latestCostByItemId = new Map<string, number>();
    purchaseItems.forEach((row) => {
      if (!row.itemId || latestCostByItemId.has(row.itemId)) return;
      latestCostByItemId.set(row.itemId, Number(row.unitPrice || 0));
    });
    return latestCostByItemId;
  }

  private async getInventoryCostContext(
    tenantId: string,
    itemIds: string[],
  ): Promise<InventoryCostContext> {
    const uniqueItemIds = [...new Set(itemIds.filter(Boolean))];
    const itemRows =
      uniqueItemIds.length > 0
        ? await this.prisma.item.findMany({
            where: { tenantId, id: { in: uniqueItemIds } },
            select: {
              id: true,
              averageCost: true,
              standardCost: true,
              price: true,
            },
          })
        : [];
    const [tenant, latestCostByItemId] = await Promise.all([
      this.prisma.tenant.findUnique({
        where: { id: tenantId },
        select: { businessConfig: true },
      }),
      this.getLatestPurchaseUnitCostMap(tenantId, uniqueItemIds),
    ]);

    const businessConfig =
      tenant?.businessConfig && typeof tenant.businessConfig === 'object'
        ? (tenant.businessConfig as Record<string, unknown>)
        : {};
    const method = this.normalizeInventoryCostingMethod(
      businessConfig.inventoryCostingMethod,
    );

    const itemCostById = new Map<
      string,
      { averageCost: number | null; standardCost: number | null }
    >();

    const itemsToFix = itemRows.filter((item) => {
      const avg = this.normalizeUnitCost(item.averageCost);
      const std = this.normalizeUnitCost(item.standardCost);
      const prc = this.normalizeUnitCost(item.price);
      // If average cost is missing but standard cost exists, fix it.
      if (avg === null && std !== null) return true;
      // If average cost seems mis-initialized to sales price but standard cost is different.
      if (avg !== null && std !== null && avg === prc && avg !== std)
        return true;
      return false;
    });

    if (itemsToFix.length > 0) {
      await Promise.all(
        itemsToFix.map((item) =>
          this.prisma.item.update({
            where: { id: item.id },
            data: { averageCost: item.standardCost },
          }),
        ),
      );
      // Update local itemRows to reflect changes
      itemsToFix.forEach((item) => {
        item.averageCost = item.standardCost;
      });
    }

    itemRows.forEach((item) => {
      itemCostById.set(item.id, {
        averageCost: this.normalizeUnitCost(item.averageCost),
        standardCost: this.normalizeUnitCost(item.standardCost),
      });
    });

    return {
      method,
      itemCostById,
      latestCostByItemId,
    };
  }

  private resolveUnitCostForItem(
    itemId: string,
    context: InventoryCostContext,
  ): { unitCost: number; hasResolvedCost: boolean } {
    const itemCost = context.itemCostById.get(itemId);
    const averageCost = itemCost?.averageCost ?? null;
    const standardCost = itemCost?.standardCost ?? null;
    const latestCost = this.normalizeUnitCost(
      context.latestCostByItemId.get(itemId),
    );

    // If we have average cost, it's the most accurate for moving average or as a second fallback for standard cost
    if (averageCost !== null) {
      // For standard cost method, we still prefer standard cost if available
      if (context.method === 'STANDARD_COST' && standardCost !== null) {
        return { unitCost: standardCost, hasResolvedCost: true };
      }
      return { unitCost: averageCost, hasResolvedCost: true };
    }

    // Fallback to standard cost if average is missing
    if (standardCost !== null) {
      return { unitCost: standardCost, hasResolvedCost: true };
    }

    // Finally fallback to latest purchase cost
    if (latestCost !== null) {
      return { unitCost: latestCost, hasResolvedCost: true };
    }

    return { unitCost: 0, hasResolvedCost: false };
  }

  private normalizeInvoiceAttachment(
    value: unknown,
  ): InvoiceAttachmentMeta | null {
    if (!value || typeof value !== 'object') return null;
    const row = value as Record<string, unknown>;
    const name = String(row.name || '').trim();
    const size = Number(row.size || 0);
    if (!name) return null;
    return {
      name,
      size: Number.isFinite(size) && size >= 0 ? size : 0,
      type: String(row.type || '').trim() || undefined,
      lastModified: Number.isFinite(Number(row.lastModified))
        ? Number(row.lastModified)
        : undefined,
      url: String(row.url || '').trim() || undefined,
    };
  }

  private parseInvoiceAttachments(
    explicitAttachments: unknown,
    paymentTerms: unknown,
  ): InvoiceAttachmentMeta[] {
    if (Array.isArray(explicitAttachments)) {
      return explicitAttachments
        .map((row) => this.normalizeInvoiceAttachment(row))
        .filter((row): row is InvoiceAttachmentMeta => Boolean(row));
    }

    const rawPaymentTerms = String(paymentTerms || '').trim();
    if (!rawPaymentTerms) return [];

    try {
      const parsed = JSON.parse(rawPaymentTerms);
      if (Array.isArray(parsed)) {
        return parsed
          .map((row) => this.normalizeInvoiceAttachment(row))
          .filter((row): row is InvoiceAttachmentMeta => Boolean(row));
      }
      if (
        parsed &&
        typeof parsed === 'object' &&
        Array.isArray(parsed.invoiceAttachments)
      ) {
        return parsed.invoiceAttachments
          .map((row: unknown) => this.normalizeInvoiceAttachment(row))
          .filter(
            (row: InvoiceAttachmentMeta | null): row is InvoiceAttachmentMeta =>
              Boolean(row),
          );
      }
    } catch {
      return [];
    }

    return [];
  }

  private parseInvoicePoReferences(
    explicitPoReferences: unknown,
    paymentTerms: unknown,
    fallbackPoNumber?: unknown,
    fallbackAttachments: InvoiceAttachmentMeta[] = [],
  ): InvoicePoReferenceMeta[] {
    const normalizeReferences = (value: unknown) => {
      if (!Array.isArray(value)) return [];
      return value
        .map((raw) => {
          if (!raw || typeof raw !== 'object') return null;
          const row = raw as Record<string, unknown>;
          const poNumber = String(row.poNumber || '').trim();
          if (!poNumber) return null;
          return {
            poNumber,
            attachments: Array.isArray(row.attachments)
              ? row.attachments
                  .map((attachment) =>
                    this.normalizeInvoiceAttachment(attachment),
                  )
                  .filter(
                    (
                      attachment: InvoiceAttachmentMeta | null,
                    ): attachment is InvoiceAttachmentMeta =>
                      Boolean(attachment),
                  )
              : [],
          };
        })
        .filter((row): row is InvoicePoReferenceMeta => Boolean(row));
    };

    const explicit = normalizeReferences(explicitPoReferences);
    if (explicit.length > 0) return explicit;

    const rawPaymentTerms = String(paymentTerms || '').trim();
    if (rawPaymentTerms) {
      try {
        const parsed = JSON.parse(rawPaymentTerms);
        if (
          parsed &&
          typeof parsed === 'object' &&
          Array.isArray(parsed.poReferences)
        ) {
          const serialized = normalizeReferences(parsed.poReferences);
          if (serialized.length > 0) return serialized;
        }
      } catch {
        // Legacy plain-text payment terms do not carry PO references.
      }
    }

    const poNumber = String(fallbackPoNumber || '').trim();
    if (!poNumber) return [];
    return [
      {
        poNumber,
        attachments: fallbackAttachments,
      },
    ];
  }

  private parseInvoiceWorkflowMetadata(paymentTerms: unknown) {
    const rawPaymentTerms =
      typeof paymentTerms === 'string' ? paymentTerms.trim() : '';
    if (!rawPaymentTerms) {
      return {
        convertedFromDocumentType: null,
        convertedFromDocumentNumber: null,
        inventoryPostedByDocumentType: null,
      };
    }

    try {
      const parsed = JSON.parse(rawPaymentTerms);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return {
          convertedFromDocumentType: null,
          convertedFromDocumentNumber: null,
          inventoryPostedByDocumentType: null,
        };
      }

      const payload = parsed as Record<string, unknown>;
      return {
        convertedFromDocumentType:
          typeof payload.convertedFromDocumentType === 'string'
            ? payload.convertedFromDocumentType.trim().toUpperCase() || null
            : null,
        convertedFromDocumentNumber:
          typeof payload.convertedFromDocumentNumber === 'string'
            ? payload.convertedFromDocumentNumber.trim() || null
            : null,
        inventoryPostedByDocumentType:
          typeof payload.inventoryPostedByDocumentType === 'string'
            ? payload.inventoryPostedByDocumentType.trim().toUpperCase() || null
            : null,
      };
    } catch {
      return {
        convertedFromDocumentType: null,
        convertedFromDocumentNumber: null,
        inventoryPostedByDocumentType: null,
      };
    }
  }

  private parseInvoiceComplianceMetadata(paymentTerms: unknown) {
    const rawPaymentTerms =
      typeof paymentTerms === 'string' ? paymentTerms.trim() : '';
    if (!rawPaymentTerms) {
      return {
        mode: null,
        provider: null,
        irnStatus: null,
        ackDate: null,
        ewayStatus: null,
        ewayBillDate: null,
        ewayBillValidUpto: null,
        notes: null,
      };
    }

    try {
      const parsed = JSON.parse(rawPaymentTerms);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return {
          mode: null,
          provider: null,
          irnStatus: null,
          ackDate: null,
          ewayStatus: null,
          ewayBillDate: null,
          ewayBillValidUpto: null,
          notes: null,
        };
      }

      const rawCompliance = (parsed as Record<string, unknown>).compliance;
      if (
        !rawCompliance ||
        typeof rawCompliance !== 'object' ||
        Array.isArray(rawCompliance)
      ) {
        return {
          mode: null,
          provider: null,
          irnStatus: null,
          ackDate: null,
          ewayStatus: null,
          ewayBillDate: null,
          ewayBillValidUpto: null,
          notes: null,
        };
      }

      const payload = rawCompliance as Record<string, unknown>;
      const normalizeText = (value: unknown) => {
        const normalized = String(value || '').trim();
        return normalized || null;
      };
      const normalizeDate = (value: unknown) => {
        const normalized = String(value || '').trim();
        if (!normalized) return null;
        const parsedDate = new Date(normalized);
        if (Number.isNaN(parsedDate.getTime())) return null;
        return parsedDate.toISOString();
      };
      const normalizeStatus = (value: unknown) => {
        const normalized = String(value || '')
          .trim()
          .toUpperCase();
        if (
          normalized === 'NOT_GENERATED' ||
          normalized === 'GENERATED' ||
          normalized === 'CANCELLED'
        ) {
          return normalized;
        }
        return null;
      };

      return {
        mode: normalizeText(payload.mode),
        provider: normalizeText(payload.provider),
        irnStatus: normalizeStatus(payload.irnStatus),
        ackDate: normalizeDate(payload.ackDate),
        ewayStatus: normalizeStatus(payload.ewayStatus),
        ewayBillDate: normalizeDate(payload.ewayBillDate),
        ewayBillValidUpto: normalizeDate(payload.ewayBillValidUpto),
        notes: normalizeText(payload.notes),
      };
    } catch {
      return {
        mode: null,
        provider: null,
        irnStatus: null,
        ackDate: null,
        ewayStatus: null,
        ewayBillDate: null,
        ewayBillValidUpto: null,
        notes: null,
      };
    }
  }

  private resolveReportDateRange(start?: string, end?: string) {
    let startDate = start ? new Date(start) : new Date(0);
    if (isNaN(startDate.getTime())) {
      startDate = new Date(0);
    }

    let endDate = end ? new Date(end) : new Date();
    if (isNaN(endDate.getTime())) {
      endDate = new Date();
    }
    endDate.setHours(23, 59, 59, 999);

    return { startDate, endDate };
  }

  private async getSalesDocumentSummary(
    tenantId: string,
    start?: string,
    end?: string,
    options?: {
      includeDraftDocuments?: boolean;
    },
  ) {
    const { startDate, endDate } = this.resolveReportDateRange(start, end);
    const includeDraftDocuments = Boolean(options?.includeDraftDocuments);

    const where: Prisma.InvoiceWhereInput = {
      tenantId,
      date: { gte: startDate, lte: endDate },
      NOT: {
        documentType: 'CN',
      },
      status: includeDraftDocuments
        ? { not: 'DRAFT' }
        : { notIn: ['DRAFT', 'QUOTATION', 'CANCELLED'] },
    };

    const invoices = await this.prisma.invoice.findMany({
      where,
      orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
      select: {
        id: true,
        date: true,
        number: true,
        subtotal: true,
        taxTotal: true,
        grandTotal: true,
        dueDate: true,
        deliveryNote: true,
        paymentTerms: true,
        status: true,
        paymentStatus: true,
        amountPaid: true,
        balanceDue: true,
        paymentMode: true,
        taxMode: true,
        ackNo: true,
        ewayBillNo: true,
        documentType: true,
        irn: true,
        cgstTotal: true,
        sgstTotal: true,
        igstTotal: true,
        discountPercent: true,
        discountAmount: true,
        cancelledAt: true,
        cancelReason: true,
        costTotal: true,
        profitAmount: true,
        profitMarginPercent: true,
        profitCostCoveragePercent: true,
        profitIsEstimated: true,
        customer: {
          select: {
            name: true,
            email: true,
            phone: true,
          },
        },
        items: {
          select: {
            itemId: true,
            description: true,
            quantity: true,
            total: true,
            unitPrice: true,
            discountAmount: true,
            discountType: true,
            discountValue: true,
            cgst: true,
            sgst: true,
            igst: true,
          },
        },
        creditNotes: {
          where: {
            status: 'SETTLED',
          },
          orderBy: {
            settledAt: 'desc',
          },
          select: {
            settlementType: true,
            totalAmount: true,
          },
        },
        _count: {
          select: {
            creditNotes: {
              where: {
                status: 'ISSUED',
              },
            },
          },
        },
      },
    });

    const fallbackInvoices = invoices.filter((invoice) =>
      this.shouldRecalculateProfitSnapshot(invoice),
    );
    const costContext =
      fallbackInvoices.length > 0
        ? await this.getInventoryCostContext(
            tenantId,
            fallbackInvoices.flatMap((invoice) =>
              invoice.items
                .map((item) => item.itemId)
                .filter((itemId): itemId is string => Boolean(itemId)),
            ),
          )
        : {
            method: 'MOVING_AVERAGE' as const,
            itemCostById: new Map<
              string,
              { averageCost: number | null; standardCost: number | null }
            >(),
            latestCostByItemId: new Map<string, number>(),
          };

    const results = invoices.map((i) => {
      const refundedAmount = (i.creditNotes || []).reduce(
        (sum, note) =>
          note.settlementType === 'REFUND'
            ? sum + Number(note.totalAmount || 0)
            : sum,
        0,
      );
      const storedGrandTotal = Number(i.grandTotal || 0);
      const fallbackGrandTotal = this.roundMoney(
        Number(i.subtotal || 0) + Number(i.taxTotal || 0),
      );
      const grandTotal =
        storedGrandTotal > 0 ? storedGrandTotal : fallbackGrandTotal;
      const isRefunded =
        refundedAmount > 0 && refundedAmount + 0.009 >= grandTotal;
      const latestSettledCreditNoteType = String(
        i.creditNotes?.[0]?.settlementType || '',
      ).toUpperCase();

      let displayStatus = String(i.status || '').toUpperCase();
      let status = String(i.status || '').toUpperCase();
      const resolvedDocumentType =
        String(i.documentType || '')
          .trim()
          .toUpperCase() || (status === 'QUOTATION' ? 'QUO' : 'INV');
      if (isRefunded) {
        status = 'CANCELLED';
        displayStatus = 'REFUNDED';
      } else if (latestSettledCreditNoteType === 'ADJUST') {
        displayStatus = 'CN_ADJUSTED';
      } else if (latestSettledCreditNoteType === 'PARTIAL') {
        displayStatus = 'CN_PARTIAL';
      } else if (latestSettledCreditNoteType === 'CREDIT') {
        displayStatus = 'CN_CREDIT';
      }

      const profitMetrics = this.shouldRecalculateProfitSnapshot(i)
        ? this.getInvoiceProfitMetrics(i, costContext)
        : this.getStoredProfitSnapshot(i);
      const workflowMeta = this.parseInvoiceWorkflowMetadata(i.paymentTerms);
      const complianceMeta = this.parseInvoiceComplianceMetadata(
        i.paymentTerms,
      );

      return {
        ...profitMetrics,
        id: i.id,
        date: i.date,
        number: i.number,
        customer: i.customer?.name || 'Walk-in',
        customerEmail: i.customer?.email || null,
        customerPhone: i.customer?.phone || null,
        invoiceNote: i.deliveryNote || null,
        invoiceAttachments: this.parseInvoiceAttachments(null, i.paymentTerms),
        grandTotal,
        amount: grandTotal,
        dueDate: i.dueDate,
        amountPaid: i.amountPaid,
        balanceDue: i.balanceDue,
        discountPercent: i.discountPercent,
        discountAmount: i.discountAmount,
        tax: i.taxTotal,
        cgst: i.cgstTotal,
        sgst: i.sgstTotal,
        igst: i.igstTotal,
        status,
        displayStatus,
        isRefunded,
        refundedAmount,
        hasIssuedCreditNote: Number(i?._count?.creditNotes || 0) > 0,
        paymentStatus: i.paymentStatus,
        paymentMode: i.paymentMode,
        taxMode: i.taxMode,
        irn: i.irn,
        ackNo: i.ackNo,
        ewayBillNo: i.ewayBillNo,
        compliance: complianceMeta,
        documentType: resolvedDocumentType,
        convertedFromDocumentType: workflowMeta.convertedFromDocumentType,
        convertedFromDocumentNumber: workflowMeta.convertedFromDocumentNumber,
        inventoryPostedByDocumentType:
          workflowMeta.inventoryPostedByDocumentType,
        cancelledAt: i.cancelledAt,
        cancelReason: i.cancelReason,
      };
    });

    const invoicesToSync = results.filter((r, idx) =>
      this.shouldRecalculateProfitSnapshot(invoices[idx]),
    );

    if (invoicesToSync.length > 0) {
      Promise.all(
        invoicesToSync.map((inv) =>
          this.prisma.invoice
            .update({
              where: { id: inv.id },
              data: {
                costTotal: inv.estimatedCostAmount,
                profitAmount: inv.profitAmount,
                profitMarginPercent: inv.profitMarginPercent,
                profitCostCoveragePercent: inv.profitCostCoveragePercent,
                profitIsEstimated: inv.profitIsEstimated,
              },
            })
            .catch((e) =>
              console.error(`Failed to sync profit for invoice ${inv.id}:`, e),
            ),
        ),
      ).catch(() => {});
    }

    return results;
  }

  private getInvoiceProfitMetrics(
    invoice: {
      subtotal: unknown;
      items: Array<{
        itemId: string | null;
        description: string | null;
        quantity: unknown;
        total: unknown;
        cgst: unknown;
        sgst: unknown;
        igst: unknown;
      }>;
    },
    costContext: InventoryCostContext,
  ) {
    const revenue = this.roundMoney(Number(invoice.subtotal || 0));
    let inventoryRevenue = 0;
    let estimatedCost = 0;
    let revenueWithKnownCost = 0;

    invoice.items.forEach((line) => {
      const description = String(line.description || '').toLowerCase();

      // Explicitly skip delivery/service charges
      const isCharge =
        !line.itemId ||
        line.itemId === '' ||
        description.includes('delivery') ||
        description.includes('handling') ||
        description.includes('shipping') ||
        description.includes('service charge');

      if (isCharge) return;

      const resolvedCost = this.resolveUnitCostForItem(
        line.itemId as unknown as string,
        costContext,
      );
      // If we don't have cost data for an item, exclude its revenue from profit calculation too
      // to avoid treating the entire revenue as profit.
      if (!resolvedCost.hasResolvedCost) return;

      const lineRevenue = this.getLineTaxableAmount(line);
      inventoryRevenue += lineRevenue;

      const quantity = Number(line.quantity || 0);
      if (!Number.isFinite(quantity) || quantity <= 0) return;

      estimatedCost +=
        Math.max(0, Number(resolvedCost.unitCost || 0)) * quantity;
      revenueWithKnownCost += lineRevenue;
    });

    const roundedEstimatedCost = this.roundMoney(estimatedCost);
    // Profit = Revenue from inventory items - Cost of inventory items
    const profitAmount = this.roundMoney(
      inventoryRevenue - roundedEstimatedCost,
    );
    const profitMarginPercent =
      inventoryRevenue > 0
        ? this.roundMoney((profitAmount / inventoryRevenue) * 100)
        : 0;
    const costCoveragePercent =
      inventoryRevenue > 0
        ? this.roundMoney(
            Math.min(
              100,
              Math.max(0, (revenueWithKnownCost / inventoryRevenue) * 100),
            ),
          )
        : 100;

    return {
      estimatedCostAmount: roundedEstimatedCost,
      profitAmount,
      profitMarginPercent,
      profitCostCoveragePercent: costCoveragePercent,
      profitIsEstimated: costCoveragePercent < 100,
    };
  }

  private hasStoredProfitSnapshot(invoice: {
    costTotal: unknown;
    profitAmount: unknown;
    profitMarginPercent: unknown;
    profitCostCoveragePercent: unknown;
  }) {
    const costTotal = Number(invoice.costTotal || 0);
    const profitAmount = Number(invoice.profitAmount || 0);
    const profitMarginPercent = Number(invoice.profitMarginPercent || 0);
    const coverage = Number(invoice.profitCostCoveragePercent || 0);

    return (
      coverage > 0 ||
      costTotal > 0 ||
      profitAmount !== 0 ||
      profitMarginPercent !== 0
    );
  }

  private shouldRecalculateProfitSnapshot(invoice: {
    subtotal: unknown;
    costTotal: unknown;
    profitAmount: unknown;
    profitMarginPercent: unknown;
    profitCostCoveragePercent: unknown;
    profitIsEstimated: unknown;
  }) {
    // Force recalculate if estimated or if it's a suspicious "100% profit" snapshot (often old corrupted data)
    if (
      Boolean(invoice.profitIsEstimated) ||
      String(invoice.profitIsEstimated) === 'true'
    ) {
      return true;
    }

    const profit = Number(invoice.profitAmount || 0);
    const subtotal = Number(invoice.subtotal || 0);
    const coverage = Number(invoice.profitCostCoveragePercent || 0);

    // If coverage is 100 but profit equals subtotal and subtotal > 0, it's highly suspicious (missing costs)
    if (coverage >= 100 && profit === subtotal && subtotal > 0) {
      return true;
    }

    const costTotal = Number(invoice.costTotal || 0);

    // Suspect if 100% profit but subtotal > 0 (usually means costs were missing during first save)
    if (profit > 0 && costTotal === 0 && subtotal > 0) return true;

    // Suspect if profit exactly matches subtotal (same as above)
    if (profit === subtotal && subtotal > 0) return true;

    return !this.hasStoredProfitSnapshot(invoice);
  }

  private getStoredProfitSnapshot(invoice: {
    costTotal: unknown;
    profitAmount: unknown;
    profitMarginPercent: unknown;
    profitCostCoveragePercent: unknown;
    profitIsEstimated: unknown;
  }) {
    return {
      estimatedCostAmount: this.roundMoney(Number(invoice.costTotal || 0)),
      profitAmount: this.roundMoney(Number(invoice.profitAmount || 0)),
      profitMarginPercent: this.roundMoney(
        Number(invoice.profitMarginPercent || 0),
      ),
      profitCostCoveragePercent: this.roundMoney(
        Number(invoice.profitCostCoveragePercent || 0),
      ),
      profitIsEstimated: Boolean(invoice.profitIsEstimated),
    };
  }

  private getInvoiceLineCostMetrics(
    invoice: {
      items: Array<{
        itemId: string | null;
        quantity: unknown;
        costUnitPrice?: unknown;
        costTotal?: unknown;
      }>;
    },
    costContext: InventoryCostContext,
  ) {
    return invoice.items.map((line) => {
      if (!line.itemId) {
        return {
          estimatedCostUnitPrice: 0,
          estimatedCostAmount: 0,
          hasResolvedCost: false,
        };
      }

      const quantity = Number(line.quantity || 0);
      if (!Number.isFinite(quantity) || quantity <= 0) {
        return {
          estimatedCostUnitPrice: 0,
          estimatedCostAmount: 0,
          hasResolvedCost: false,
        };
      }

      const resolvedCost = this.resolveUnitCostForItem(
        line.itemId,
        costContext,
      );
      if (!resolvedCost.hasResolvedCost) {
        return {
          estimatedCostUnitPrice: 0,
          estimatedCostAmount: 0,
          hasResolvedCost: false,
        };
      }

      const unit = this.roundMoney(
        Math.max(0, Number(resolvedCost.unitCost || 0)),
      );
      const total = this.roundMoney(unit * quantity);
      return {
        estimatedCostUnitPrice: unit,
        estimatedCostAmount: total,
        hasResolvedCost: true,
      };
    });
  }

  async getDashboardMetrics(tenantId: string, start?: string, end?: string) {
    const { startDate, endDate } = this.resolveReportDateRange(start, end);

    const invoices = await this.prisma.invoice.findMany({
      where: {
        tenantId,
        date: { gte: startDate, lte: endDate },
        status: { notIn: ['DRAFT', 'QUOTATION', 'CANCELLED'] }, // Exclude drafts, quotations, cancelled
      },
      select: {
        grandTotal: true,
        amountPaid: true,
      },
    });

    const totalSales = invoices.reduce(
      (sum, inv) => sum + Number(inv.grandTotal),
      0,
    );
    const totalPaid = invoices.reduce(
      (sum, inv) => sum + Number(inv.amountPaid),
      0,
    );
    let totalOutstanding = 0;
    try {
      const outstandingRows = await this.getOutstandingReport(tenantId);
      totalOutstanding = outstandingRows.reduce(
        (sum, customer) => sum + Number(customer?.netDue || 0),
        0,
      );
    } catch (error) {
      console.error(
        '[DashboardMetrics] Failed to compute outstanding snapshot:',
        error,
      );
    }

    return {
      totalSales,
      totalPaid,
      totalOutstanding,
      invoiceCount: invoices.length,
    };
  }

  async getOutstandingReport(tenantId: string) {
    const customers = await this.prisma.customer.findMany({
      where: { tenantId },
      include: {
        invoices: {
          select: {
            id: true,
            number: true,
            date: true,
            grandTotal: true,
            balanceDue: true,
            amountPaid: true,
            status: true,
          },
        },
        ledgerEntries: {
          select: {
            type: true,
            refType: true,
            refId: true,
            amount: true,
          },
        },
      },
    });

    const normalizedGroupCount = new Map<string, number>();
    customers.forEach((c) => {
      const key = `${this.normalizeName(c.name)}|${this.normalizePhone(c.phone)}`;
      if (!key || key === '|') return;
      normalizedGroupCount.set(key, (normalizedGroupCount.get(key) || 0) + 1);
    });

    // Filter out customers with 0 balance
    return customers
      .map((c) => {
        const dueInvoices = c.invoices.filter(
          (inv) =>
            Number(inv.balanceDue || 0) > 0 &&
            !['QUOTATION', 'CANCELLED'].includes(String(inv.status || '')),
        );
        const totalDue = dueInvoices.reduce(
          (sum, inv) => sum + Number(inv.balanceDue),
          0,
        );
        const invoiceById = new Map(
          c.invoices.map((invoice) => [
            invoice.id,
            { amountPaid: invoice.amountPaid },
          ]),
        );
        const advanceCredits = c.ledgerEntries.reduce(
          (sum, entry) =>
            sum + this.getOutstandingCreditAmount(entry, invoiceById),
          0,
        );
        const netDue = Math.max(0, totalDue - advanceCredits);
        const unappliedCredits = advanceCredits;
        const totalPaidAgainstInvoices = dueInvoices.reduce(
          (sum, inv) => sum + Number(inv.amountPaid),
          0,
        );
        const duplicateKey = `${this.normalizeName(c.name)}|${this.normalizePhone(c.phone)}`;
        const duplicateCount = normalizedGroupCount.get(duplicateKey) || 0;

        return {
          id: c.id,
          name: c.name,
          phone: c.phone,
          totalDue,
          advanceCredits,
          totalPaidAgainstInvoices,
          unappliedCredits,
          netDue,
          hasDuplicateProfiles: duplicateCount > 1,
          duplicateProfileCount: duplicateCount,
          invoices: dueInvoices.map((i) => ({
            id: i.id,
            number: i.number,
            date: i.date,
            amount: i.grandTotal,
            due: i.balanceDue,
          })),
        };
      })
      .filter((c) => c.netDue > 0);
  }

  async getSalesSummary(
    tenantId: string,
    start?: string,
    end?: string,
    includeDraftDocuments = false,
  ) {
    return this.getSalesDocumentSummary(tenantId, start, end, {
      includeDraftDocuments,
    });
  }

  async getSalesRegisterSummary(
    tenantId: string,
    start?: string,
    end?: string,
  ) {
    return this.getSalesDocumentSummary(tenantId, start, end, {
      includeDraftDocuments: true,
    });
  }

  async getCustomerInvoices(tenantId: string, customerId: string) {
    const customer = await this.prisma.customer.findFirst({
      where: { id: customerId, tenantId },
      select: { id: true, name: true, phone: true, email: true },
    });

    if (!customer) {
      return {
        customer: null,
        invoices: [],
        totals: { totalInvoiced: 0, totalPaid: 0, totalDue: 0 },
      };
    }

    const invoices = await this.prisma.invoice.findMany({
      where: {
        tenantId,
        customerId,
        status: { notIn: ['DRAFT', 'QUOTATION', 'CANCELLED'] },
      },
      orderBy: { date: 'desc' },
      select: {
        id: true,
        number: true,
        date: true,
        status: true,
        paymentStatus: true,
        paymentMode: true,
        grandTotal: true,
        amountPaid: true,
        balanceDue: true,
      },
    });

    const normalized = invoices.map((invoice) => ({
      ...invoice,
      grandTotal: Number(invoice.grandTotal || 0),
      amountPaid: Number(invoice.amountPaid || 0),
      balanceDue: Number(invoice.balanceDue || 0),
    }));

    const totals = normalized.reduce(
      (acc, invoice) => {
        acc.totalInvoiced += invoice.grandTotal;
        acc.totalPaid += invoice.amountPaid;
        acc.totalDue += invoice.balanceDue;
        return acc;
      },
      { totalInvoiced: 0, totalPaid: 0, totalDue: 0 },
    );

    return { customer, invoices: normalized, totals };
  }

  async getGSTSummary(
    tenantId: string,
    start?: string,
    end?: string,
    branchId?: string,
  ) {
    try {
      console.log(
        `[GST Debug] Request - Tenant: ${tenantId}, Start: ${start}, End: ${end}`,
      );

      const tenant = await this.prisma.tenant.findUnique({
        where: { id: tenantId },
        select: { defaultTaxMode: true, businessConfig: true },
      });
      if (!tenant) {
        throw new BadRequestException('Tenant not found');
      }
      const branch = branchId
        ? await this.prisma.branch.findFirst({
            where: { id: branchId, tenantId },
            select: { taxMode: true, nonGstBillingMode: true },
          })
        : null;
      const taxContext = resolveTaxModeContext({
        tenant,
        branch,
      });
      if (taxContext.effectiveTaxMode === TaxMode.NON_GST) {
        throw new BadRequestException(
          'GST reports are not applicable while this branch is in Non-GST mode.',
        );
      }

      // Robust date parsing
      let startDate = new Date(0);
      if (start && start.trim() !== '' && start !== 'undefined') {
        startDate = new Date(start);
      }

      let endDate = new Date();
      if (end && end.trim() !== '' && end !== 'undefined') {
        endDate = new Date(end);
        endDate.setHours(23, 59, 59, 999);
      }

      console.log(
        `[GST Debug] Final Range - ${startDate.toISOString()} to ${endDate.toISOString()}`,
      );

      const [validInvoices, validPurchases] = await Promise.all([
        this.prisma.invoice.findMany({
          where: {
            tenantId,
            createdAt: { gte: startDate, lte: endDate },
            status: { notIn: ['DRAFT', 'QUOTATION', 'CANCELLED'] },
            taxMode: TaxMode.GST,
          },
          select: { id: true },
        }),
        this.prisma.purchase.findMany({
          where: {
            tenantId,
            date: { gte: startDate, lte: endDate },
            status: { not: 'DRAFT' },
          },
          select: { id: true, igst: true }, // Need igst to Determine tax type
        }),
      ]);

      console.log(
        `[GST Debug] Found ${validInvoices.length} invoices and ${validPurchases.length} purchases`,
      );

      const invoiceIds = validInvoices.map((i) => i.id);
      const purchaseIds = validPurchases.map((p) => p.id);

      // 1. Output Tax (Sales)
      let outputGroups: any[] = [];
      if (invoiceIds.length > 0) {
        // @ts-ignore - Prisma groupBy type definition issue workaround
        outputGroups = await this.prisma.invoiceItem.groupBy({
          by: ['taxRate'],
          where: {
            invoiceId: { in: invoiceIds },
          },
          _sum: {
            total: true,
            cgst: true,
            sgst: true,
            igst: true,
          },
        });
      }

      // 2. Input Tax (Purchases)
      // Function to fetch and aggregate purchase items locally since we need parent logic
      const inputTaxMap = new Map<
        number,
        { cgstSgst: number; igst: number; taxable: number }
      >();

      if (purchaseIds.length > 0) {
        const purchaseItems = await this.prisma.purchaseItem.findMany({
          where: {
            purchaseId: { in: purchaseIds },
          },
          include: {
            purchase: {
              select: { igst: true },
            },
          },
        });

        purchaseItems.forEach((item) => {
          const rate = Number(item.taxRate || 0);
          const taxAmt = Number(item.taxAmount || 0);
          const total = Number(item.total || 0);
          const taxable = total - taxAmt;

          const current = inputTaxMap.get(rate) || {
            cgstSgst: 0,
            igst: 0,
            taxable: 0,
          };

          // Determine if IGST or CGST/SGST based on parent Purchase
          // A simple heuristic: if purchase has IGST > 0, we assume items are IGST.
          // If purchase IGST is 0, we assume it's Intra-state (CGST+SGST).
          // This is an approximation if lines could theoretically mix, but usually a bill is one type.
          const isIgst = Number(item.purchase.igst || 0) > 0;

          if (isIgst) {
            current.igst += taxAmt;
          } else {
            current.cgstSgst += taxAmt;
          }
          current.taxable += taxable;

          inputTaxMap.set(rate, current);
        });
      }

      let totalOutputTax = 0;
      let totalInputTax = 0;
      let totalTaxableValue = 0; // Sales Taxable

      // Helper to get or create breakdown entry
      const breakdownMap = new Map<number, any>();

      // Process Output
      outputGroups.forEach((g) => {
        const rate = Number(g.taxRate || 0);
        const cgst = Number(g._sum.cgst || 0);
        const sgst = Number(g._sum.sgst || 0);
        const igst = Number(g._sum.igst || 0);
        const taxAmount = cgst + sgst + igst;
        const totalVal = Number(g._sum.total || 0);
        const taxable = totalVal - taxAmount;

        totalOutputTax += taxAmount;
        totalTaxableValue += taxable;

        breakdownMap.set(rate, {
          rate,
          name: `${rate}% GST`,
          outputTax: taxAmount,
          outputCgstSgst: cgst + sgst,
          outputIgst: igst,
          outputTaxable: taxable,
          inputTax: 0,
          inputCgstSgst: 0,
          inputIgst: 0,
          inputTaxable: 0,
        });
      });

      // Process Input
      inputTaxMap.forEach((val, rate) => {
        const existing = breakdownMap.get(rate) || {
          rate,
          name: `${rate}% GST`,
          outputTax: 0,
          outputCgstSgst: 0,
          outputIgst: 0,
          outputTaxable: 0,
          inputTax: 0,
          inputCgstSgst: 0,
          inputIgst: 0,
          inputTaxable: 0,
        };

        existing.inputCgstSgst = val.cgstSgst;
        existing.inputIgst = val.igst;
        existing.inputTaxable = val.taxable;
        existing.inputTax = val.cgstSgst + val.igst;

        totalInputTax += existing.inputTax;
        breakdownMap.set(rate, existing);
      });

      // Flatten and sort
      const breakdown = Array.from(breakdownMap.values())
        .filter((i) => i.outputTax > 0 || i.inputTax > 0)
        .sort((a, b) => b.outputTax - a.outputTax);

      // Backwards compatibility keys if frontend expects them
      // Frontend uses: value (total output tax?), cgstSgst, igst
      // We should map strictly to what charts expect or update charts.
      // Charts use: cgstSgst, igst. I will keep those for Output to not break things immediately,
      // but add specific keys for clarity.
      const finalBreakdown = breakdown.map((item) => ({
        ...item,
        // Legacy support (charts currently display output tax)
        value: item.outputTax,
        cgstSgst: item.outputCgstSgst,
        igst: item.outputIgst,
      }));

      return {
        totalOutputTax,
        totalInputTax,
        taxableValue: totalTaxableValue,
        breakdown: finalBreakdown,
      };
    } catch (error) {
      console.error(`[GST Debug] Error in getGSTSummary:`, error);
      throw error;
    }
  }

  async getProfitLoss(tenantId: string, start?: string, end?: string) {
    const startDate = start
      ? new Date(start)
      : new Date(new Date().getFullYear(), new Date().getMonth(), 1);
    const endDate = end ? new Date(end) : new Date();

    // If end is provided as a date string, set it to end of day
    if (end) endDate.setHours(23, 59, 59, 999);

    const [summary, expenseSummary, purchaseSummary] = await Promise.all([
      this.getDashboardMetrics(tenantId, start, end),
      this.prisma.expense.aggregate({
        where: {
          tenantId,
          date: { gte: startDate, lte: endDate },
        },
        _sum: {
          amount: true,
          gstAmount: true,
        },
      }),
      this.prisma.purchase.aggregate({
        where: {
          tenantId,
          date: { gte: startDate, lte: endDate },
          status: { not: 'DRAFT' },
        },
        _sum: {
          totalAmount: true,
        },
      }),
    ]);

    const operatingExpenses =
      Number(expenseSummary._sum.amount || 0) +
      Number(expenseSummary._sum.gstAmount || 0);
    const purchaseExpenses = Number(purchaseSummary._sum.totalAmount || 0);
    const totalExpenses = operatingExpenses + purchaseExpenses;
    const netProfit = summary.totalSales - totalExpenses;
    const netMargin =
      summary.totalSales > 0 ? (netProfit / summary.totalSales) * 100 : 0;

    return {
      revenue: summary.totalSales,
      operatingExpenses,
      purchaseExpenses,
      expenses: totalExpenses,
      netProfit,
      netMargin,
    };
  }

  async getSalesTrend(tenantId: string, start?: string, end?: string) {
    const startDate = start
      ? new Date(start)
      : new Date(new Date().setDate(new Date().getDate() - 30));
    const endDate = end ? new Date(end) : new Date();

    if (end) endDate.setHours(23, 59, 59, 999);

    // Group by created date (simplified to day in JS after fetch, or raw query)
    // Prisma groupBy is better
    const sales = await this.prisma.invoice.groupBy({
      by: ['createdAt'],
      where: {
        tenantId,
        createdAt: { gte: startDate, lte: endDate },
        status: { notIn: ['DRAFT', 'QUOTATION', 'CANCELLED'] }, // Sales only from posted invoices
      },
      _sum: {
        grandTotal: true,
      },
      orderBy: {
        createdAt: 'asc',
      },
    });

    // Aggregate by day manually since createdAt is timestamp
    const groupedMap = new Map<string, number>();
    sales.forEach((s) => {
      const day = s.createdAt.toISOString().split('T')[0];
      const current = groupedMap.get(day) || 0;
      groupedMap.set(day, current + Number(s._sum.grandTotal || 0));
    });

    return Array.from(groupedMap.entries()).map(([date, amount]) => ({
      date,
      amount,
    }));
  }

  async getPaymentSplit(tenantId: string, start?: string, end?: string) {
    const startDate = start ? new Date(start) : new Date(0);
    const endDate = end ? new Date(end) : new Date();

    if (end) endDate.setHours(23, 59, 59, 999);

    const split = await this.prisma.invoice.groupBy({
      by: ['paymentMode'],
      where: {
        tenantId,
        createdAt: { gte: startDate, lte: endDate },
        status: { notIn: ['DRAFT', 'QUOTATION', 'CANCELLED'] },
      },
      _sum: {
        grandTotal: true,
      },
    });

    return split.map((s) => ({
      name: s.paymentMode || 'Unknown',
      value: Number(s._sum.grandTotal || 0),
    }));
  }

  async getProductPerformance(tenantId: string, start?: string, end?: string) {
    const startDate = start ? new Date(start) : new Date(0);
    const endDate = end ? new Date(end) : new Date();

    if (end) endDate.setHours(23, 59, 59, 999);

    // 1. Get IDs of valid invoices in range
    const validInvoices = await this.prisma.invoice.findMany({
      where: {
        tenantId,
        createdAt: { gte: startDate, lte: endDate },
        status: { notIn: ['DRAFT', 'QUOTATION', 'CANCELLED'] },
      },
      select: { id: true },
    });

    const invoiceIds = validInvoices.map((i) => i.id);

    if (invoiceIds.length === 0) return [];

    // 2. Aggregate Items
    const groups = await this.prisma.invoiceItem.groupBy({
      by: ['description'],
      where: {
        invoiceId: { in: invoiceIds },
      },
      _sum: {
        total: true,
        quantity: true,
      },
      orderBy: {
        _sum: {
          total: 'desc',
        },
      },
      take: 5,
    });

    return groups.map((g) => ({
      name: g.description,
      sales: Number(g._sum.total || 0),
      quantity: Number(g._sum.quantity || 0),
    }));
  }

  async getOutstandingCategory(tenantId: string) {
    const invoices = await this.prisma.invoice.findMany({
      where: {
        tenantId,
        balanceDue: { gt: 0 },
        status: { notIn: ['DRAFT', 'QUOTATION', 'CANCELLED'] }, // Should be implied but good to be safe
      },
      select: {
        balanceDue: true,
        date: true, // Use invoice date for ageing
      },
    });

    // Buckets: 0-30, 31-60, 61-90, 90+
    const buckets = {
      '0-30 Days': 0,
      '31-60 Days': 0,
      '61-90 Days': 0,
      '90+ Days': 0,
    };

    const now = new Date();
    invoices.forEach((inv) => {
      const due = Number(inv.balanceDue);
      const ageInMs = now.getTime() - new Date(inv.date).getTime();
      const ageInDays = Math.floor(ageInMs / (1000 * 60 * 60 * 24));

      if (ageInDays <= 30) buckets['0-30 Days'] += due;
      else if (ageInDays <= 60) buckets['31-60 Days'] += due;
      else if (ageInDays <= 90) buckets['61-90 Days'] += due;
      else buckets['90+ Days'] += due;
    });

    return Object.entries(buckets).map(([name, value]) => ({ name, value }));
  }

  async getPayablesAging(tenantId: string) {
    const purchases = await this.prisma.purchase.findMany({
      where: {
        tenantId,
        balanceDue: { gt: 0 },
      },
      select: {
        balanceDue: true,
        date: true,
        dueDate: true,
        supplier: { select: { name: true } },
      },
    });

    const buckets = {
      '0-30 Days': 0,
      '31-60 Days': 0,
      '61-90 Days': 0,
      '90+ Days': 0,
    };

    const now = new Date();
    const supplierTotals: Record<string, number> = {};

    purchases.forEach((p) => {
      const due = Number(p.balanceDue);
      // Use dueDate if available, otherwise fall back to purchase date
      const referenceDate = p.dueDate ? new Date(p.dueDate) : new Date(p.date);
      const ageInMs = now.getTime() - referenceDate.getTime();
      const ageInDays = Math.floor(ageInMs / (1000 * 60 * 60 * 24));

      if (ageInDays <= 0) buckets['0-30 Days'] += due;
      else if (ageInDays <= 30) buckets['0-30 Days'] += due;
      else if (ageInDays <= 60) buckets['31-60 Days'] += due;
      else if (ageInDays <= 90) buckets['61-90 Days'] += due;
      else buckets['90+ Days'] += due;

      const supplierName = p.supplier?.name || 'Unknown';
      supplierTotals[supplierName] = (supplierTotals[supplierName] || 0) + due;
    });

    const topSuppliers = Object.entries(supplierTotals)
      .map(([name, amount]) => ({
        name,
        amount: Math.round(amount * 100) / 100,
      }))
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 5);

    const totalPayable = purchases.reduce(
      (sum, p) => sum + Number(p.balanceDue),
      0,
    );

    return {
      buckets: Object.entries(buckets).map(([name, value]) => ({
        name,
        value: Math.round(value * 100) / 100,
      })),
      totalPayable: Math.round(totalPayable * 100) / 100,
      purchaseCount: purchases.length,
      topSuppliers,
    };
  }

  async getInvoiceDetail(tenantId: string, id: string) {
    const invoice = await this.prisma.invoice.findFirst({
      where: { id, tenantId },
      select: {
        id: true,
        tenantId: true,
        customerId: true,
        number: true,
        date: true,
        dueDate: true,
        poNumber: true,
        poDate: true,
        deliveryNote: true,
        deliveryDate: true,
        ewayBillNo: true,
        vehicleNumber: true,
        transportMode: true,
        placeOfSupply: true,
        paymentTerms: true,
        subtotal: true,
        taxTotal: true,
        grandTotal: true,
        status: true,
        paymentStatus: true,
        createdAt: true,
        updatedAt: true,
        amountPaid: true,
        balanceDue: true,
        paymentMode: true,
        ackNo: true,
        branchId: true,
        taxMode: true,
        cgstTotal: true,
        documentType: true,
        financialYear: true,
        igstTotal: true,
        irn: true,
        placeOfDelivery: true,
        sgstTotal: true,
        discountPercent: true,
        discountAmount: true,
        costTotal: true,
        profitAmount: true,
        profitMarginPercent: true,
        profitCostCoveragePercent: true,
        profitIsEstimated: true,
        cancelledAt: true,
        cancelReason: true,
        cancelledById: true,
        customer: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            gstin: true,
            billing: true,
          },
        },
        items: {
          select: {
            id: true,
            itemId: true,
            description: true,
            hsnCode: true,
            quantity: true,
            unit: true,
            unitPrice: true,
            taxRate: true,
            discountType: true,
            discountValue: true,
            discountAmount: true,
            costUnitPrice: true,
            costTotal: true,
            profitAmount: true,
            total: true,
            cgst: true,
            sgst: true,
            igst: true,
          },
        },
      },
    });

    if (!invoice) return null;
    const invoiceAttachments = this.parseInvoiceAttachments(
      null,
      invoice.paymentTerms,
    );
    const poReferences = this.parseInvoicePoReferences(
      null,
      invoice.paymentTerms,
      invoice.poNumber,
      invoiceAttachments,
    );
    const workflowMeta = this.parseInvoiceWorkflowMetadata(
      invoice.paymentTerms,
    );
    const complianceMeta = this.parseInvoiceComplianceMetadata(
      invoice.paymentTerms,
    );
    const invoiceNote = invoice.deliveryNote || null;

    if (!this.shouldRecalculateProfitSnapshot(invoice)) {
      return {
        ...invoice,
        invoiceNote,
        invoiceAttachments,
        poReferences,
        compliance: complianceMeta,
        ...workflowMeta,
        ...this.getStoredProfitSnapshot(invoice),
        items: invoice.items.map((item) => ({
          ...item,
          estimatedCostUnitPrice: this.roundMoney(
            Number(item.costUnitPrice || 0),
          ),
          estimatedCostAmount: this.roundMoney(Number(item.costTotal || 0)),
          hasResolvedCost:
            Number(item.costUnitPrice || 0) > 0 ||
            Number(item.costTotal || 0) > 0,
        })),
      };
    }

    const costContext = await this.getInventoryCostContext(
      tenantId,
      invoice.items
        .map((item) => item.itemId)
        .filter((itemId): itemId is string => Boolean(itemId)),
    );
    const lineCosts = this.getInvoiceLineCostMetrics(invoice, costContext);

    return {
      ...invoice,
      invoiceNote,
      invoiceAttachments,
      poReferences,
      compliance: complianceMeta,
      ...workflowMeta,
      ...this.getInvoiceProfitMetrics(invoice, costContext),
      items: invoice.items.map((item, index) => ({
        ...item,
        estimatedCostUnitPrice: lineCosts[index]?.estimatedCostUnitPrice || 0,
        estimatedCostAmount: lineCosts[index]?.estimatedCostAmount || 0,
        hasResolvedCost: Boolean(lineCosts[index]?.hasResolvedCost),
      })),
    };
  }

  async exportGstAuditPackage(
    tenantId: string,
    options: {
      month?: number;
      year?: number;
      startDate?: string;
      endDate?: string;
    },
  ): Promise<Buffer> {
    let startDate: Date;
    let endDate: Date;

    if (options.month && options.year) {
      startDate = new Date(options.year, options.month - 1, 1, 0, 0, 0, 0);
      endDate = new Date(options.year, options.month, 0, 23, 59, 59, 999);
    } else if (options.startDate && options.endDate) {
      startDate = new Date(`${options.startDate}T00:00:00.000Z`);
      endDate = new Date(`${options.endDate}T23:59:59.999Z`);
    } else {
      const now = new Date();
      startDate = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
      endDate = new Date(
        now.getFullYear(),
        now.getMonth() + 1,
        0,
        23,
        59,
        59,
        999,
      );
    }

    const [invoices, purchases, creditNotes] = await Promise.all([
      this.prisma.invoice.findMany({
        where: {
          tenantId,
          date: { gte: startDate, lte: endDate },
          status: { notIn: ['DRAFT', 'QUOTATION', 'CANCELLED'] },
        },
        include: {
          customer: { select: { name: true, gstin: true } },
          items: true,
        },
        orderBy: { date: 'asc' },
      }),
      this.prisma.purchase.findMany({
        where: {
          tenantId,
          date: { gte: startDate, lte: endDate },
        },
        include: {
          supplier: { select: { name: true, gstin: true } },
          items: true,
        },
        orderBy: { date: 'asc' },
      }),
      this.prisma.creditNote.findMany({
        where: {
          tenantId,
          date: { gte: startDate, lte: endDate },
          status: { notIn: ['CANCELLED'] },
        },
        include: {
          customer: { select: { name: true, gstin: true } },
        },
        orderBy: { date: 'asc' },
      }),
    ]);

    // 1. Sales Register Sheet
    const salesSheet = invoices.map((inv) => ({
      'Invoice Date': inv.date.toISOString().split('T')[0],
      'Invoice Number': inv.number,
      'Customer Name': inv.customer?.name || 'Walk-in Customer',
      'Customer GSTIN': inv.customer?.gstin || 'URP',
      'Place of Supply': inv.placeOfSupply || '',
      'Taxable Value (₹)': Number(inv.subtotal || 0),
      'CGST (₹)': Number(inv.cgstTotal || 0),
      'SGST (₹)': Number(inv.sgstTotal || 0),
      'IGST (₹)': Number(inv.igstTotal || 0),
      'Total Amount (₹)': Number(inv.grandTotal || 0),
      'Payment Status': inv.paymentStatus || inv.status,
    }));

    // 2. Purchase Register Sheet
    const purchasesSheet = purchases.map((p) => ({
      'Bill Date': p.date.toISOString().split('T')[0],
      'Bill Number': p.invoiceNo,
      'Supplier Name': p.supplier?.name || 'Vendor',
      'Supplier GSTIN': p.supplier?.gstin || p.supplierGstinSnapshot || 'URP',
      'Taxable Value (₹)': Number(p.subtotal || 0),
      'CGST (₹)': Number(p.cgst || 0),
      'SGST (₹)': Number(p.sgst || 0),
      'IGST (₹)': Number(p.igst || 0),
      'Total Amount (₹)': Number(p.totalAmount || 0),
      'Payment Status': p.status,
    }));

    // 3. ITC Summary Sheet
    const totalInputCgst = purchases.reduce(
      (s, p) => s + Number(p.cgst || 0),
      0,
    );
    const totalInputSgst = purchases.reduce(
      (s, p) => s + Number(p.sgst || 0),
      0,
    );
    const totalInputIgst = purchases.reduce(
      (s, p) => s + Number(p.igst || 0),
      0,
    );
    const itcSheet = [
      {
        'Tax Head': 'Central Tax (CGST)',
        'Eligible ITC (₹)': this.roundMoney(totalInputCgst),
        Status: 'Available',
      },
      {
        'Tax Head': 'State Tax (SGST)',
        'Eligible ITC (₹)': this.roundMoney(totalInputSgst),
        Status: 'Available',
      },
      {
        'Tax Head': 'Integrated Tax (IGST)',
        'Eligible ITC (₹)': this.roundMoney(totalInputIgst),
        Status: 'Available',
      },
      {
        'Tax Head': 'Total Eligible ITC',
        'Eligible ITC (₹)': this.roundMoney(
          totalInputCgst + totalInputSgst + totalInputIgst,
        ),
        Status: 'Claimable',
      },
    ];

    // 4. Rate-wise GST Breakdown
    const rateMap = new Map<
      number,
      { outputTax: number; inputTax: number; taxable: number }
    >();
    for (const inv of invoices) {
      for (const item of inv.items) {
        const rate = Number(item.taxRate || 0);
        const curr = rateMap.get(rate) || {
          outputTax: 0,
          inputTax: 0,
          taxable: 0,
        };
        const tax =
          Number(item.cgst || 0) +
          Number(item.sgst || 0) +
          Number(item.igst || 0);
        curr.outputTax += tax;
        curr.taxable += Number(item.total || 0) - tax;
        rateMap.set(rate, curr);
      }
    }
    for (const p of purchases) {
      for (const item of p.items) {
        const rate = Number(item.taxRate || 0);
        const curr = rateMap.get(rate) || {
          outputTax: 0,
          inputTax: 0,
          taxable: 0,
        };
        curr.inputTax += Number(item.taxAmount || 0);
        rateMap.set(rate, curr);
      }
    }
    const rateWiseSheet = Array.from(rateMap.entries()).map(([rate, val]) => ({
      'Tax Slab': `${rate}% GST`,
      'Taxable Value (₹)': this.roundMoney(val.taxable),
      'Output Tax Liability (₹)': this.roundMoney(val.outputTax),
      'Input Tax Credit (₹)': this.roundMoney(val.inputTax),
      'Net Tax Payable (₹)': this.roundMoney(
        Math.max(0, val.outputTax - val.inputTax),
      ),
    }));

    // 5. HSN Summary Sheet
    const hsnMap = new Map<
      string,
      {
        desc: string;
        qty: number;
        uqc: string;
        taxable: number;
        igst: number;
        cgst: number;
        sgst: number;
        tax: number;
      }
    >();
    for (const inv of invoices) {
      for (const item of inv.items) {
        const code = item.hsnCode || 'N/A';
        const curr = hsnMap.get(code) || {
          desc: item.description || '',
          qty: 0,
          uqc: item.unit || 'NOS',
          taxable: 0,
          igst: 0,
          cgst: 0,
          sgst: 0,
          tax: 0,
        };
        curr.qty += Number(item.quantity || 0);
        const tax =
          Number(item.cgst || 0) +
          Number(item.sgst || 0) +
          Number(item.igst || 0);
        curr.taxable += Number(item.total || 0) - tax;
        curr.cgst += Number(item.cgst || 0);
        curr.sgst += Number(item.sgst || 0);
        curr.igst += Number(item.igst || 0);
        curr.tax += tax;
        hsnMap.set(code, curr);
      }
    }
    const hsnSheet = Array.from(hsnMap.entries()).map(([code, val]) => ({
      'HSN / SAC': code,
      Description: val.desc,
      'Total Quantity': val.qty,
      UQC: val.uqc,
      'Taxable Value (₹)': this.roundMoney(val.taxable),
      'CGST (₹)': this.roundMoney(val.cgst),
      'SGST (₹)': this.roundMoney(val.sgst),
      'IGST (₹)': this.roundMoney(val.igst),
      'Total Tax (₹)': this.roundMoney(val.tax),
      'Gross Total (₹)': this.roundMoney(val.taxable + val.tax),
    }));

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(
        salesSheet.length
          ? sanitizeSheetData(salesSheet)
          : [{ Info: 'No sales records' }],
      ),
      'Sales Register',
    );
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(
        purchasesSheet.length
          ? sanitizeSheetData(purchasesSheet)
          : [{ Info: 'No purchase records' }],
      ),
      'Purchase Register',
    );
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(sanitizeSheetData(itcSheet)),
      'ITC Claim Summary',
    );
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(
        rateWiseSheet.length
          ? sanitizeSheetData(rateWiseSheet)
          : [{ Info: 'No tax slab data' }],
      ),
      'Rate-wise GST',
    );
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(
        hsnSheet.length
          ? sanitizeSheetData(hsnSheet)
          : [{ Info: 'No HSN data' }],
      ),
      'HSN Summary',
    );

    return XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
  }

  async getReceivablesAgeingReport(tenantId: string) {
    const invoices = await this.prisma.invoice.findMany({
      where: {
        tenantId,
        status: { in: ['UNPAID', 'PARTIAL', 'OVERDUE', 'ISSUED'] },
        balanceDue: { gt: 0 },
      },
      include: {
        customer: { select: { id: true, name: true, phone: true } },
      },
    });

    const now = new Date();
    const customerMap = new Map<
      string,
      {
        customerName: string;
        phone: string;
        current: number;
        bucket0_30: number;
        bucket31_60: number;
        bucket61_90: number;
        bucket90Plus: number;
        total: number;
        isHighRisk: boolean;
      }
    >();

    for (const inv of invoices) {
      const custId = inv.customerId || inv.customer?.id || 'UNASSIGNED';
      const custName = inv.customer?.name || 'Walk-in Customer';
      const custPhone = inv.customer?.phone || '';
      const balance = Number(inv.balanceDue || 0);
      if (balance <= 0) continue;

      const dueDate = inv.dueDate ? new Date(inv.dueDate) : new Date(inv.date);
      const daysOverdue = Math.floor(
        (now.getTime() - dueDate.getTime()) / (1000 * 60 * 60 * 24),
      );

      const curr = customerMap.get(custId) || {
        customerName: custName,
        phone: custPhone,
        current: 0,
        bucket0_30: 0,
        bucket31_60: 0,
        bucket61_90: 0,
        bucket90Plus: 0,
        total: 0,
        isHighRisk: false,
      };

      if (daysOverdue <= 0) {
        curr.current += balance;
      } else if (daysOverdue <= 30) {
        curr.bucket0_30 += balance;
      } else if (daysOverdue <= 60) {
        curr.bucket31_60 += balance;
      } else if (daysOverdue <= 90) {
        curr.bucket61_90 += balance;
      } else {
        curr.bucket90Plus += balance;
      }

      curr.total += balance;
      if (curr.bucket61_90 > 0 || curr.bucket90Plus > 0) {
        curr.isHighRisk = true;
      }
      customerMap.set(custId, curr);
    }

    return Array.from(customerMap.values()).map((row) => ({
      customerName: row.customerName,
      phone: row.phone,
      current: this.roundMoney(row.current),
      bucket0_30: this.roundMoney(row.bucket0_30),
      bucket31_60: this.roundMoney(row.bucket31_60),
      bucket61_90: this.roundMoney(row.bucket61_90),
      bucket90Plus: this.roundMoney(row.bucket90Plus),
      total: this.roundMoney(row.total),
      isHighRisk: row.isHighRisk,
    }));
  }

  async getGstr1Report(tenantId: string, start?: string, end?: string) {
    const startDate = start ? new Date(`${start}T00:00:00.000Z`) : undefined;
    const endDate = end ? new Date(`${end}T23:59:59.999Z`) : undefined;

    const invoices = await this.prisma.invoice.findMany({
      where: {
        tenantId,
        ...(startDate && endDate
          ? { date: { gte: startDate, lte: endDate } }
          : {}),
        status: { notIn: ['DRAFT', 'QUOTATION', 'CANCELLED'] },
        taxMode: 'GST',
      },
      include: {
        customer: { select: { name: true, gstin: true } },
      },
      orderBy: { date: 'asc' },
    });

    const b2bTable: any[] = [];
    const b2clTable: any[] = [];
    const b2csTable: any[] = [];

    let b2bCount = 0,
      b2bTaxable = 0,
      b2bTax = 0;
    let b2clCount = 0,
      b2clTaxable = 0,
      b2clTax = 0;
    let b2csCount = 0,
      b2csTaxable = 0,
      b2csTax = 0;

    for (const inv of invoices) {
      const gstin = inv.customer?.gstin?.trim() || '';
      const isRegistered = gstin.length === 15;
      const taxable = Number(inv.subtotal || 0);
      const total = Number(inv.grandTotal || 0);
      const igst = Number(inv.igstTotal || 0);
      const cgst = Number(inv.cgstTotal || 0);
      const sgst = Number(inv.sgstTotal || 0);
      const tax = igst + cgst + sgst;

      if (isRegistered) {
        b2bCount++;
        b2bTaxable += taxable;
        b2bTax += tax;
        b2bTable.push({
          ctin: gstin,
          inum: inv.number,
          idt: inv.date.toISOString().split('T')[0],
          txval: taxable,
          iamt: igst,
          camt: cgst,
          samt: sgst,
        });
      } else if (igst > 0 && total > 250000) {
        b2clCount++;
        b2clTaxable += taxable;
        b2clTax += tax;
        b2clTable.push({
          inum: inv.number,
          idt: inv.date.toISOString().split('T')[0],
          txval: taxable,
          iamt: igst,
        });
      } else {
        b2csCount++;
        b2csTaxable += taxable;
        b2csTax += tax;
        b2csTable.push({
          inum: inv.number,
          idt: inv.date.toISOString().split('T')[0],
          txval: taxable,
          iamt: igst,
          camt: cgst,
          samt: sgst,
        });
      }
    }

    return {
      summary: {
        b2b: {
          count: b2bCount,
          taxable: this.roundMoney(b2bTaxable),
          tax: this.roundMoney(b2bTax),
        },
        b2cl: {
          count: b2clCount,
          taxable: this.roundMoney(b2clTaxable),
          tax: this.roundMoney(b2clTax),
        },
        b2cs: {
          count: b2csCount,
          taxable: this.roundMoney(b2csTaxable),
          tax: this.roundMoney(b2csTax),
        },
      },
      b2bTable,
      b2clTable,
      b2csTable,
    };
  }

  async getGstr9Report(tenantId: string, start?: string, end?: string) {
    const startDate = start ? new Date(`${start}T00:00:00.000Z`) : undefined;
    const endDate = end ? new Date(`${end}T23:59:59.999Z`) : undefined;

    const [invoices, purchases] = await Promise.all([
      this.prisma.invoice.findMany({
        where: {
          tenantId,
          ...(startDate && endDate
            ? { date: { gte: startDate, lte: endDate } }
            : {}),
          status: { notIn: ['DRAFT', 'QUOTATION', 'CANCELLED'] },
          taxMode: 'GST',
        },
        include: { customer: { select: { gstin: true } } },
      }),
      this.prisma.purchase.findMany({
        where: {
          tenantId,
          ...(startDate && endDate
            ? { date: { gte: startDate, lte: endDate } }
            : {}),
        },
      }),
    ]);

    let b2bTurnover = 0;
    let b2cTurnover = 0;
    let totalOutputTax = 0;

    for (const inv of invoices) {
      const taxable = Number(inv.subtotal || 0);
      const tax = Number(inv.taxTotal || 0);
      totalOutputTax += tax;
      if (inv.customer?.gstin?.length === 15) {
        b2bTurnover += taxable;
      } else {
        b2cTurnover += taxable;
      }
    }

    const itcCgst = purchases.reduce((s, p) => s + Number(p.cgst || 0), 0);
    const itcSgst = purchases.reduce((s, p) => s + Number(p.sgst || 0), 0);
    const itcIgst = purchases.reduce((s, p) => s + Number(p.igst || 0), 0);
    const itcTotal = itcCgst + itcSgst + itcIgst;

    return {
      outwardSupplies: {
        b2b: this.roundMoney(b2bTurnover),
        b2c: this.roundMoney(b2cTurnover),
        exports: 0,
        nilRated: 0,
        totalTurnover: this.roundMoney(b2bTurnover + b2cTurnover),
        totalTax: this.roundMoney(totalOutputTax),
      },
      itcClaimed: {
        b2b: this.roundMoney(itcTotal),
        imports: 0,
        cgst: this.roundMoney(itcCgst),
        sgst: this.roundMoney(itcSgst),
        igst: this.roundMoney(itcIgst),
        total: this.roundMoney(itcTotal),
      },
      liability: {
        totalPayable: this.roundMoney(totalOutputTax),
        netCashPayable: this.roundMoney(Math.max(0, totalOutputTax - itcTotal)),
      },
      taxPayable: {
        cgst: this.roundMoney(
          invoices.reduce((s, inv) => s + Number(inv.cgstTotal || 0), 0),
        ),
        sgst: this.roundMoney(
          invoices.reduce((s, inv) => s + Number(inv.sgstTotal || 0), 0),
        ),
        igst: this.roundMoney(
          invoices.reduce((s, inv) => s + Number(inv.igstTotal || 0), 0),
        ),
      },
    };
  }

  async getHsnSummaryReport(tenantId: string, start?: string, end?: string) {
    const startDate = start ? new Date(`${start}T00:00:00.000Z`) : undefined;
    const endDate = end ? new Date(`${end}T23:59:59.999Z`) : undefined;

    const invoices = await this.prisma.invoice.findMany({
      where: {
        tenantId,
        ...(startDate && endDate
          ? { date: { gte: startDate, lte: endDate } }
          : {}),
        status: { notIn: ['DRAFT', 'QUOTATION', 'CANCELLED'] },
      },
      include: { items: true },
    });

    const hsnMap = new Map<
      string,
      {
        hsnCode: string;
        description: string;
        totalQty: number;
        uqc: string;
        taxableValue: number;
        igstAmount: number;
        cgstAmount: number;
        sgstAmount: number;
        totalTaxAmount: number;
      }
    >();

    for (const inv of invoices) {
      for (const item of inv.items) {
        const code = item.hsnCode || 'N/A';
        const curr = hsnMap.get(code) || {
          hsnCode: code,
          description: item.description || 'General Supplies',
          totalQty: 0,
          uqc: item.unit || 'NOS',
          taxableValue: 0,
          igstAmount: 0,
          cgstAmount: 0,
          sgstAmount: 0,
          totalTaxAmount: 0,
        };

        const tax =
          Number(item.cgst || 0) +
          Number(item.sgst || 0) +
          Number(item.igst || 0);
        curr.totalQty += Number(item.quantity || 0);
        curr.taxableValue += Number(item.total || 0) - tax;
        curr.cgstAmount += Number(item.cgst || 0);
        curr.sgstAmount += Number(item.sgst || 0);
        curr.igstAmount += Number(item.igst || 0);
        curr.totalTaxAmount += tax;

        hsnMap.set(code, curr);
      }
    }

    return Array.from(hsnMap.values()).map((row) => ({
      hsnCode: row.hsnCode,
      description: row.description,
      totalQty: row.totalQty,
      uqc: row.uqc,
      taxableValue: this.roundMoney(row.taxableValue),
      igstAmount: this.roundMoney(row.igstAmount),
      cgstAmount: this.roundMoney(row.cgstAmount),
      sgstAmount: this.roundMoney(row.sgstAmount),
      totalTaxAmount: this.roundMoney(row.totalTaxAmount),
    }));
  }
}
