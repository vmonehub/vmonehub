import { BadRequestException, Injectable } from '@nestjs/common';
import { TaxMode } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { resolveTaxModeContext } from '../common/config/tax-mode.config';

type InventoryCostingMethod =
  | 'MOVING_AVERAGE'
  | 'STANDARD_COST'
  | 'FIFO'
  | 'FEFO'
  | 'BATCH_LOT';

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
    let startDate = start ? new Date(start) : new Date(new Date().getFullYear(), new Date().getMonth(), 1);
    if (isNaN(startDate.getTime())) {
      startDate = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
    }
    
    let endDate = end ? new Date(end) : new Date();
    if (isNaN(endDate.getTime())) {
      endDate = new Date();
    }
    endDate.setHours(23, 59, 59, 999);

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

    // Outstanding snapshot should reflect net receivables after usable credits.
    const customersWithDueOrAdvance = await this.prisma.customer.findMany({
      where: { tenantId },
      include: {
        invoices: {
          select: {
            id: true,
            status: true,
            balanceDue: true,
            amountPaid: true,
          },
        },
        ledgerEntries: {
          where: {
            type: 'CREDIT',
            refType: { in: ['ADVANCE', 'ADJUSTMENT'] },
          },
          select: { amount: true, refType: true, refId: true, type: true },
        },
      },
    });

    const totalOutstanding = customersWithDueOrAdvance.reduce((sum, c) => {
      const dueInvoices = c.invoices.filter(
        (inv) =>
          Number(inv.balanceDue || 0) > 0 &&
          !['QUOTATION', 'CANCELLED'].includes(String(inv.status || '')),
      );
      const grossDue = dueInvoices.reduce(
        (acc, inv) => acc + Number(inv.balanceDue || 0),
        0,
      );
      const invoiceById = new Map(
        c.invoices.map((invoice) => [
          invoice.id,
          { amountPaid: invoice.amountPaid },
        ]),
      );
      const credits = c.ledgerEntries.reduce(
        (acc, entry) =>
          acc + this.getOutstandingCreditAmount(entry, invoiceById),
        0,
      );
      return sum + Math.max(0, grossDue - credits);
    }, 0);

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

  async getSalesSummary(tenantId: string, start?: string, end?: string) {
    let startDate = start ? new Date(start) : new Date(0); // All time if not specified
    if (isNaN(startDate.getTime())) {
      startDate = new Date(0);
    }
    
    let endDate = end ? new Date(end) : new Date();
    if (isNaN(endDate.getTime())) {
      endDate = new Date();
    }
    endDate.setHours(23, 59, 59, 999);

    const invoices = await this.prisma.invoice.findMany({
      where: {
        tenantId,
        date: { gte: startDate, lte: endDate },
        status: { not: 'QUOTATION' },
      },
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
        // Treat fully refunded invoices as cancelled bucket in listing filters.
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
        documentType: i.documentType,
        cancelledAt: i.cancelledAt,
        cancelReason: i.cancelReason,
      };
    });

    // Background: Persist recalculated snapshots to the database
    const invoicesToSync = results.filter((r, idx) =>
      this.shouldRecalculateProfitSnapshot(invoices[idx]),
    );

    if (invoicesToSync.length > 0) {
      // Fire and forget (optional but safe here as we have the result for the frontend)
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
    const invoiceNote = invoice.deliveryNote || null;

    if (!this.shouldRecalculateProfitSnapshot(invoice)) {
      return {
        ...invoice,
        invoiceNote,
        invoiceAttachments,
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
      ...this.getInvoiceProfitMetrics(invoice, costContext),
      items: invoice.items.map((item, index) => ({
        ...item,
        estimatedCostUnitPrice: lineCosts[index]?.estimatedCostUnitPrice || 0,
        estimatedCostAmount: lineCosts[index]?.estimatedCostAmount || 0,
        hasResolvedCost: Boolean(lineCosts[index]?.hasResolvedCost),
      })),
    };
  }

  async getQuotationsSummary(tenantId: string, start?: string, end?: string) {
    const startDate = start ? new Date(start) : new Date(0);
    const endDate = end ? new Date(end) : new Date();
    if (end) endDate.setHours(23, 59, 59, 999);

    const quotations = await this.prisma.invoice.findMany({
      where: {
        tenantId,
        status: 'QUOTATION',
        createdAt: { gte: startDate, lte: endDate },
      },
      select: {
        id: true,
        date: true,
        number: true,
        grandTotal: true,
        status: true,
        customer: {
          select: {
            id: true,
            name: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return quotations.map((q) => ({
      id: q.id,
      date: q.date,
      number: q.number,
      customerId: q.customer?.id || null,
      customer: q.customer?.name || 'Walk-in',
      amount: q.grandTotal,
      status: q.status,
    }));
  }
}
