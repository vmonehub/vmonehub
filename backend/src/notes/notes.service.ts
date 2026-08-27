import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InventoryTxnType, Prisma } from '@prisma/client';
import { AccountingService } from '../accounting/accounting.service';
import { BranchInventoryService } from '../branch-inventory/branch-inventory.service';
import { LedgerService } from '../ledger/ledger.service';
import { PrismaService } from '../prisma/prisma.service';

type TxClient = Prisma.TransactionClient;

type InvoiceAllocation = {
  invoiceId: string;
  amount: number;
};

type PurchaseAllocation = {
  purchaseId: string;
  amount: number;
};

type NoteActor = {
  id?: string;
};

type CreditNoteLine = {
  invoiceItemId: string | null;
  productId: string | null;
  description: string;
  qty: number;
  rate: number;
  gstRate: number;
  taxableAmount: number;
  gstAmount: number;
  amount: number;
  costUnitPrice: number;
  meta?: Prisma.InputJsonValue;
};

type DebitNoteLine = {
  invoiceItemId: string | null;
  purchaseItemId: string | null;
  productId: string | null;
  description: string;
  qty: number;
  rate: number;
  gstRate: number;
  taxableAmount: number;
  gstAmount: number;
  amount: number;
  meta?: Prisma.InputJsonValue;
};

@Injectable()
export class NotesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly accountingService: AccountingService,
    private readonly ledgerService: LedgerService,
    private readonly branchInventoryService: BranchInventoryService,
  ) {}

  private roundMoney(value: number) {
    if (!Number.isFinite(value)) return 0;
    return Math.round((value + Number.EPSILON) * 100) / 100;
  }

  private toNumber(value: unknown) {
    const parsed = Number(value || 0);
    if (!Number.isFinite(parsed)) return 0;
    return parsed;
  }

  private normalizeOptionalDate(value: unknown) {
    if (!value) return null;
    const parsed = new Date(value as any);
    if (Number.isNaN(parsed.getTime())) {
      throw new BadRequestException('Invalid date value');
    }
    return parsed;
  }

  private normalizeRequiredId(value: unknown, label: string) {
    const id = String(value || '').trim();
    if (!id) {
      throw new BadRequestException(`${label} is required`);
    }
    return id;
  }

  private normalizeReason(value: unknown) {
    const reason = String(value || '').trim();
    if (!reason) {
      throw new BadRequestException('Reason is required');
    }
    return reason;
  }

  private isIssuedCreditNoteUniqueViolation(error: unknown) {
    if (!(error instanceof Prisma.PrismaClientKnownRequestError)) {
      return false;
    }
    if (error.code !== 'P2002') {
      return false;
    }
    const message = String(error.message || '');
    if (message.includes('CreditNote_invoiceId_issued_unique')) {
      return true;
    }
    const target = (error.meta as { target?: unknown } | undefined)?.target;
    if (Array.isArray(target)) {
      return target.some((entry) =>
        String(entry || '').includes('CreditNote_invoiceId_issued_unique'),
      );
    }
    return String(target || '').includes('CreditNote_invoiceId_issued_unique');
  }

  private getInvoiceItemTaxableAmount(item: {
    total: unknown;
    cgst: unknown;
    sgst: unknown;
    igst: unknown;
  }) {
    const lineTotal = this.toNumber(item.total);
    const lineTax =
      this.toNumber(item.cgst) +
      this.toNumber(item.sgst) +
      this.toNumber(item.igst);
    return this.roundMoney(Math.max(0, lineTotal - lineTax));
  }

  private getPurchaseItemTaxableAmount(item: {
    total: unknown;
    taxAmount: unknown;
  }) {
    const lineTotal = this.toNumber(item.total);
    const lineTax = this.toNumber(item.taxAmount);
    return this.roundMoney(Math.max(0, lineTotal - lineTax));
  }

  async findIssuedCreditNoteByInvoice(tenantId: string, invoiceId: string) {
    const normalizedInvoiceId = this.normalizeRequiredId(
      invoiceId,
      'invoiceId',
    );
    return this.prisma.creditNote.findFirst({
      where: {
        tenantId,
        invoiceId: normalizedInvoiceId,
        status: 'ISSUED',
      },
      orderBy: { createdAt: 'desc' },
      include: {
        items: true,
        invoice: {
          select: {
            id: true,
            number: true,
            grandTotal: true,
            amountPaid: true,
            balanceDue: true,
          },
        },
      },
    });
  }

  async getCreditNoteRegister(tenantId: string, query: any) {
    const pageRaw = Number(query?.page ?? 1);
    const limitRaw = Number(query?.limit ?? 20);
    const page =
      Number.isFinite(pageRaw) && pageRaw > 0 ? Math.floor(pageRaw) : 1;
    const limit = Number.isFinite(limitRaw)
      ? Math.min(100, Math.max(5, Math.floor(limitRaw)))
      : 20;
    const skip = (page - 1) * limit;

    const status = String(query?.status || 'ALL')
      .trim()
      .toUpperCase();
    if (!['ALL', 'ISSUED', 'SETTLED', 'CANCELLED'].includes(status)) {
      throw new BadRequestException('Invalid credit note status filter');
    }

    const settlementType = String(
      query?.settlementType ?? query?.settlement_type ?? 'ALL',
    )
      .trim()
      .toUpperCase();
    if (
      !['ALL', 'REFUND', 'ADJUST', 'CREDIT', 'PARTIAL'].includes(settlementType)
    ) {
      throw new BadRequestException(
        'Invalid credit note settlement type filter',
      );
    }

    const search = String(query?.search || '').trim();
    const startDate = this.normalizeOptionalDate(
      query?.startDate ?? query?.start_date,
    );
    const endDate = this.normalizeOptionalDate(
      query?.endDate ?? query?.end_date,
    );
    const endDateInclusive = endDate ? new Date(endDate) : null;
    if (endDateInclusive) {
      endDateInclusive.setHours(23, 59, 59, 999);
    }

    const where: Prisma.CreditNoteWhereInput = {
      tenantId,
    };

    if (status !== 'ALL') {
      where.status = status as any;
    }
    if (settlementType !== 'ALL') {
      where.settlementType = settlementType as any;
    }
    if (startDate || endDateInclusive) {
      where.date = {
        ...(startDate ? { gte: startDate } : {}),
        ...(endDateInclusive ? { lte: endDateInclusive } : {}),
      };
    }
    if (search) {
      where.OR = [
        { id: { contains: search, mode: 'insensitive' } },
        { reason: { contains: search, mode: 'insensitive' } },
        {
          invoice: {
            number: { contains: search, mode: 'insensitive' },
          },
        },
        {
          customer: {
            name: { contains: search, mode: 'insensitive' },
          },
        },
      ];
    }

    const [
      total,
      rows,
      amountAgg,
      statusGroups,
      refundAgg,
      adjustmentAgg,
      creditAgg,
    ] = await Promise.all([
      this.prisma.creditNote.count({ where }),
      this.prisma.creditNote.findMany({
        where,
        orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
        skip,
        take: limit,
        include: {
          invoice: {
            select: {
              id: true,
              number: true,
              grandTotal: true,
              status: true,
              paymentStatus: true,
              date: true,
            },
          },
          customer: {
            select: {
              id: true,
              name: true,
              phone: true,
            },
          },
          originalBranch: {
            select: {
              id: true,
              name: true,
              code: true,
            },
          },
          receivingBranch: {
            select: {
              id: true,
              name: true,
              code: true,
            },
          },
          createdBy: {
            select: {
              id: true,
              email: true,
              phone: true,
            },
          },
          approvedBy: {
            select: {
              id: true,
              email: true,
              phone: true,
            },
          },
          items: {
            select: {
              id: true,
              qty: true,
              amount: true,
            },
          },
          adjustments: {
            select: {
              amount: true,
            },
          },
          refunds: {
            select: {
              amount: true,
            },
          },
          customerCredit: {
            select: {
              balanceAmount: true,
            },
          },
        },
      }),
      this.prisma.creditNote.aggregate({
        where,
        _sum: {
          totalAmount: true,
          gstAmount: true,
        },
      }),
      this.prisma.creditNote.groupBy({
        by: ['status'],
        where,
        _count: {
          _all: true,
        },
      }),
      this.prisma.refund.aggregate({
        where: {
          creditNote: where,
        },
        _sum: {
          amount: true,
        },
      }),
      this.prisma.creditAdjustment.aggregate({
        where: {
          creditNote: where,
        },
        _sum: {
          amount: true,
        },
      }),
      this.prisma.customerCredit.aggregate({
        where: {
          creditNote: where,
        },
        _sum: {
          balanceAmount: true,
        },
      }),
    ]);

    const statusCountMap = statusGroups.reduce(
      (acc, row) => {
        acc[row.status] = row._count._all;
        return acc;
      },
      {} as Record<string, number>,
    );

    const items = rows.map((note) => {
      const refundedAmount = this.roundMoney(
        note.refunds.reduce((sum, row) => sum + this.toNumber(row.amount), 0),
      );
      const adjustedAmount = this.roundMoney(
        note.adjustments.reduce(
          (sum, row) => sum + this.toNumber(row.amount),
          0,
        ),
      );
      const carryCreditAmount = this.roundMoney(
        this.toNumber(note.customerCredit?.balanceAmount),
      );
      const totalQty = this.roundMoney(
        note.items.reduce((sum, row) => sum + this.toNumber(row.qty), 0),
      );

      return {
        id: note.id,
        noteNumber: `CN-${note.id.slice(0, 8).toUpperCase()}`,
        date: note.date,
        reason: note.reason,
        status: note.status,
        settlementType: note.settlementType || null,
        subtotal: this.roundMoney(this.toNumber(note.subtotal)),
        totalAmount: this.roundMoney(this.toNumber(note.totalAmount)),
        gstAmount: this.roundMoney(this.toNumber(note.gstAmount)),
        refundedAmount,
        adjustedAmount,
        carryCreditAmount,
        itemCount: note.items.length,
        totalQty,
        originalBranch: note.originalBranch
          ? {
              id: note.originalBranch.id,
              name: note.originalBranch.name,
              code: note.originalBranch.code,
            }
          : null,
        receivingBranch: note.receivingBranch
          ? {
              id: note.receivingBranch.id,
              name: note.receivingBranch.name,
              code: note.receivingBranch.code,
            }
          : null,
        invoice: note.invoice
          ? {
              id: note.invoice.id,
              number: note.invoice.number,
              date: note.invoice.date,
              grandTotal: this.roundMoney(
                this.toNumber(note.invoice.grandTotal),
              ),
              status: note.invoice.status,
              paymentStatus: note.invoice.paymentStatus,
            }
          : null,
        customer: note.customer
          ? {
              id: note.customer.id,
              name: note.customer.name,
              phone: note.customer.phone,
            }
          : null,
        createdBy: note.createdBy
          ? {
              id: note.createdBy.id,
              name: note.createdBy.email || note.createdBy.phone || null,
              email: note.createdBy.email || null,
            }
          : null,
        approvedBy: note.approvedBy
          ? {
              id: note.approvedBy.id,
              name: note.approvedBy.email || note.approvedBy.phone || null,
              email: note.approvedBy.email || null,
            }
          : null,
        settledAt: note.settledAt,
        createdAt: note.createdAt,
      };
    });

    const totalPages = Math.max(1, Math.ceil(total / limit));
    return {
      items,
      pagination: {
        page,
        limit,
        total,
        totalPages,
      },
      summary: {
        totalRecords: total,
        totalAmount: this.roundMoney(this.toNumber(amountAgg._sum.totalAmount)),
        totalGstAmount: this.roundMoney(
          this.toNumber(amountAgg._sum.gstAmount),
        ),
        issuedCount: Number(statusCountMap.ISSUED || 0),
        settledCount: Number(statusCountMap.SETTLED || 0),
        cancelledCount: Number(statusCountMap.CANCELLED || 0),
        refundedAmount: this.roundMoney(this.toNumber(refundAgg._sum.amount)),
        adjustedAmount: this.roundMoney(
          this.toNumber(adjustmentAgg._sum.amount),
        ),
        carryCreditAmount: this.roundMoney(
          this.toNumber(creditAgg._sum.balanceAmount),
        ),
      },
      appliedFilters: {
        status,
        settlementType,
        search,
        startDate: startDate ? startDate.toISOString() : null,
        endDate: endDateInclusive ? endDateInclusive.toISOString() : null,
      },
    };
  }

  async getCreditNoteById(tenantId: string, id: string) {
    const creditNoteId = this.normalizeRequiredId(id, 'credit note id');
    const note = await this.prisma.creditNote.findFirst({
      where: {
        id: creditNoteId,
        tenantId,
      },
      include: {
        invoice: {
          select: {
            id: true,
            number: true,
            date: true,
            grandTotal: true,
            amountPaid: true,
            balanceDue: true,
            status: true,
            paymentStatus: true,
            cancelledAt: true,
            cancelReason: true,
          },
        },
        customer: {
          select: {
            id: true,
            name: true,
            phone: true,
            email: true,
            gstin: true,
          },
        },
        originalBranch: {
          select: {
            id: true,
            name: true,
            code: true,
          },
        },
        receivingBranch: {
          select: {
            id: true,
            name: true,
            code: true,
          },
        },
        createdBy: {
          select: {
            id: true,
            email: true,
            phone: true,
          },
        },
        approvedBy: {
          select: {
            id: true,
            email: true,
            phone: true,
          },
        },
        items: {
          orderBy: [{ createdAt: 'asc' }],
          include: {
            product: {
              select: {
                id: true,
                name: true,
                unit: true,
              },
            },
            invoiceItem: {
              select: {
                id: true,
                quantity: true,
                unitPrice: true,
                total: true,
              },
            },
          },
        },
        adjustments: {
          orderBy: [{ createdAt: 'asc' }],
          include: {
            invoice: {
              select: {
                id: true,
                number: true,
              },
            },
          },
        },
        refunds: {
          orderBy: [{ date: 'asc' }],
          select: {
            id: true,
            amount: true,
            mode: true,
            reference: true,
            date: true,
            createdAt: true,
          },
        },
        customerCredit: true,
      },
    });

    if (!note) {
      throw new NotFoundException('Credit note not found');
    }

    return {
      id: note.id,
      noteNumber: `CN-${note.id.slice(0, 8).toUpperCase()}`,
      date: note.date,
      reason: note.reason,
      status: note.status,
      settlementType: note.settlementType || null,
      subtotal: this.roundMoney(this.toNumber(note.subtotal)),
      totalAmount: this.roundMoney(this.toNumber(note.totalAmount)),
      gstAmount: this.roundMoney(this.toNumber(note.gstAmount)),
      settledAt: note.settledAt,
      metadata: note.metadata ?? null,
      createdAt: note.createdAt,
      updatedAt: note.updatedAt,
      invoice: note.invoice
        ? {
            id: note.invoice.id,
            number: note.invoice.number,
            date: note.invoice.date,
            grandTotal: this.roundMoney(this.toNumber(note.invoice.grandTotal)),
            amountPaid: this.roundMoney(this.toNumber(note.invoice.amountPaid)),
            balanceDue: this.roundMoney(this.toNumber(note.invoice.balanceDue)),
            status: note.invoice.status,
            paymentStatus: note.invoice.paymentStatus,
            cancelledAt: note.invoice.cancelledAt,
            cancelReason: note.invoice.cancelReason,
          }
        : null,
      customer: note.customer
        ? {
            id: note.customer.id,
            name: note.customer.name,
            phone: note.customer.phone,
            email: note.customer.email,
            gstin: note.customer.gstin,
          }
        : null,
      originalBranch: note.originalBranch
        ? {
            id: note.originalBranch.id,
            name: note.originalBranch.name,
            code: note.originalBranch.code,
          }
        : null,
      receivingBranch: note.receivingBranch
        ? {
            id: note.receivingBranch.id,
            name: note.receivingBranch.name,
            code: note.receivingBranch.code,
          }
        : null,
      createdBy: note.createdBy
        ? {
            id: note.createdBy.id,
            name: note.createdBy.email || note.createdBy.phone || null,
            email: note.createdBy.email || null,
          }
        : null,
      approvedBy: note.approvedBy
        ? {
            id: note.approvedBy.id,
            name: note.approvedBy.email || note.approvedBy.phone || null,
            email: note.approvedBy.email || null,
          }
        : null,
      items: note.items.map((row) => ({
        id: row.id,
        description: row.description || row.product?.name || 'Item',
        productId: row.productId,
        productName: row.product?.name || null,
        unit: row.product?.unit || null,
        invoiceItemId: row.invoiceItemId,
        qty: this.roundMoney(this.toNumber(row.qty)),
        rate: this.roundMoney(this.toNumber(row.rate)),
        gstRate: this.roundMoney(this.toNumber(row.gstRate)),
        taxableAmount: this.roundMoney(this.toNumber(row.taxableAmount)),
        gstAmount: this.roundMoney(this.toNumber(row.gstAmount)),
        amount: this.roundMoney(this.toNumber(row.amount)),
        meta: row.meta ?? null,
      })),
      adjustments: note.adjustments.map((row) => ({
        id: row.id,
        amount: this.roundMoney(this.toNumber(row.amount)),
        invoiceId: row.invoiceId,
        invoiceNumber: row.invoice?.number || null,
        createdAt: row.createdAt,
      })),
      refunds: note.refunds.map((row) => ({
        id: row.id,
        amount: this.roundMoney(this.toNumber(row.amount)),
        mode: row.mode,
        date: row.date,
      })),
      customerCredit: note.customerCredit
        ? {
            id: note.customerCredit.id,
            balanceAmount: this.roundMoney(
              this.toNumber(note.customerCredit.balanceAmount),
            ),
            createdAt: note.customerCredit.createdAt,
            updatedAt: note.customerCredit.updatedAt,
          }
        : null,
    };
  }

  private normalizeCreditSettlementType(value: unknown) {
    const normalized = String(value || '')
      .trim()
      .toUpperCase();
    if (
      normalized === 'REFUND' ||
      normalized === 'ADJUST' ||
      normalized === 'CREDIT' ||
      normalized === 'PARTIAL'
    ) {
      return normalized;
    }
    throw new BadRequestException('Invalid credit note settlement type');
  }

  private normalizeDebitSettlementType(value: unknown) {
    const normalized = String(value || '')
      .trim()
      .toUpperCase();
    if (
      normalized === 'ADD_TO_DUE' ||
      normalized === 'NEXT_INVOICE' ||
      normalized === 'PARTIAL' ||
      normalized === 'REDUCE_PAYABLE' ||
      normalized === 'SUPPLIER_CREDIT'
    ) {
      return normalized;
    }
    throw new BadRequestException('Invalid debit note settlement type');
  }

  private buildInvoicePaymentState(grandTotal: number, amountPaid: number) {
    const safeGrandTotal = this.roundMoney(Math.max(0, grandTotal));
    const safeAmountPaid = this.roundMoney(Math.max(0, amountPaid));
    const balanceDue = this.roundMoney(
      Math.max(0, safeGrandTotal - safeAmountPaid),
    );

    if (balanceDue <= 0.009) {
      return {
        amountPaid: safeGrandTotal,
        balanceDue: 0,
        status: 'PAID',
        paymentStatus: 'PAID',
      };
    }

    if (safeAmountPaid > 0) {
      return {
        amountPaid: safeAmountPaid,
        balanceDue,
        status: 'PARTIAL',
        paymentStatus: 'PARTIALLY_PAID',
      };
    }

    return {
      amountPaid: 0,
      balanceDue,
      status: 'UNPAID',
      paymentStatus: 'UNPAID',
    };
  }

  private buildPurchasePaymentState(totalAmount: number, paidAmount: number) {
    const safeTotal = this.roundMoney(Math.max(0, totalAmount));
    const safePaid = this.roundMoney(Math.max(0, paidAmount));
    const balanceDue = this.roundMoney(Math.max(0, safeTotal - safePaid));

    if (balanceDue <= 0.009) {
      return {
        paidAmount: safeTotal,
        balanceDue: 0,
        status: 'PAID',
      };
    }

    if (safePaid > 0) {
      return {
        paidAmount: safePaid,
        balanceDue,
        status: 'PARTIAL',
      };
    }

    return {
      paidAmount: 0,
      balanceDue,
      status: 'UNPAID',
    };
  }

  private calculateMovingAverageCost(
    currentQty: number,
    currentUnitCost: number,
    incomingQty: number,
    incomingUnitCost: number,
  ) {
    const safeCurrentQty = Number.isFinite(currentQty)
      ? Math.max(0, currentQty)
      : 0;
    const safeIncomingQty = Number.isFinite(incomingQty)
      ? Math.max(0, incomingQty)
      : 0;
    const safeCurrentUnitCost = Number.isFinite(currentUnitCost)
      ? Math.max(0, currentUnitCost)
      : 0;
    const safeIncomingUnitCost = Number.isFinite(incomingUnitCost)
      ? Math.max(0, incomingUnitCost)
      : 0;

    const totalQty = safeCurrentQty + safeIncomingQty;
    if (totalQty <= 0) return null;

    return this.roundMoney(
      (safeCurrentQty * safeCurrentUnitCost +
        safeIncomingQty * safeIncomingUnitCost) /
        totalQty,
    );
  }

  private async getInvoiceCreditCapacity(
    tx: TxClient,
    tenantId: string,
    invoiceId: string,
    invoiceGrandTotal: number,
  ) {
    const [creditAgg, debitAgg] = await Promise.all([
      tx.creditNote.aggregate({
        where: {
          tenantId,
          invoiceId,
          status: { in: ['ISSUED', 'SETTLED'] },
        },
        _sum: { totalAmount: true },
      }),
      tx.debitNote.aggregate({
        where: {
          tenantId,
          invoiceId,
          sourceType: 'SALES',
          status: { in: ['ISSUED', 'SETTLED'] },
        },
        _sum: { totalAmount: true },
      }),
    ]);

    const credited = this.toNumber(creditAgg._sum.totalAmount);
    const debited = this.toNumber(debitAgg._sum.totalAmount);
    return this.roundMoney(Math.max(0, invoiceGrandTotal + debited - credited));
  }

  private async getPriorReturnedQtyByInvoiceItem(
    tx: TxClient,
    tenantId: string,
    invoiceId: string,
    invoiceItemIds: string[],
  ) {
    if (invoiceItemIds.length === 0) {
      return new Map<string, number>();
    }

    const rows = await tx.creditNoteItem.findMany({
      where: {
        invoiceItemId: { in: invoiceItemIds },
        creditNote: {
          tenantId,
          invoiceId,
          status: { in: ['ISSUED', 'SETTLED'] },
        },
      },
      select: {
        invoiceItemId: true,
        qty: true,
      },
    });

    const qtyByItemId = new Map<string, number>();
    rows.forEach((row) => {
      if (!row.invoiceItemId) return;
      const existing = qtyByItemId.get(row.invoiceItemId) || 0;
      qtyByItemId.set(
        row.invoiceItemId,
        this.roundMoney(existing + this.toNumber(row.qty)),
      );
    });
    return qtyByItemId;
  }

  private async getPriorReturnedQtyByPurchaseItem(
    tx: TxClient,
    tenantId: string,
    purchaseId: string,
    purchaseItemIds: string[],
  ) {
    if (purchaseItemIds.length === 0) {
      return new Map<string, number>();
    }

    const rows = await tx.debitNoteItem.findMany({
      where: {
        purchaseItemId: { in: purchaseItemIds },
        debitNote: {
          tenantId,
          purchaseId,
          sourceType: 'PURCHASE',
          status: { in: ['ISSUED', 'SETTLED'] },
        },
      },
      select: {
        purchaseItemId: true,
        qty: true,
      },
    });

    const qtyByItemId = new Map<string, number>();
    rows.forEach((row) => {
      if (!row.purchaseItemId) return;
      const existing = qtyByItemId.get(row.purchaseItemId) || 0;
      qtyByItemId.set(
        row.purchaseItemId,
        this.roundMoney(existing + this.toNumber(row.qty)),
      );
    });

    return qtyByItemId;
  }

  private async buildAutoInvoiceAllocations(
    tx: TxClient,
    tenantId: string,
    customerId: string,
    requiredAmount: number,
  ): Promise<InvoiceAllocation[]> {
    const safeRequiredAmount = this.roundMoney(Math.max(0, requiredAmount));
    if (safeRequiredAmount <= 0) return [];

    const invoices = await tx.invoice.findMany({
      where: {
        tenantId,
        customerId,
        balanceDue: { gt: 0 },
        status: { notIn: ['QUOTATION', 'CANCELLED', 'DRAFT'] },
      },
      select: {
        id: true,
        balanceDue: true,
      },
      orderBy: [{ date: 'asc' }, { createdAt: 'asc' }],
    });

    let remaining = safeRequiredAmount;
    const allocations: InvoiceAllocation[] = [];

    for (const invoice of invoices) {
      if (remaining <= 0) break;
      const due = this.roundMoney(this.toNumber(invoice.balanceDue));
      if (due <= 0) continue;
      const used = this.roundMoney(Math.min(due, remaining));
      if (used <= 0) continue;
      allocations.push({ invoiceId: invoice.id, amount: used });
      remaining = this.roundMoney(remaining - used);
    }

    if (remaining > 0.009) {
      throw new BadRequestException(
        'Cannot apply adjustment greater than outstanding dues',
      );
    }

    return allocations;
  }

  private parseInvoiceAllocations(value: unknown): InvoiceAllocation[] {
    if (!Array.isArray(value)) return [];

    return value
      .map((row: any) => {
        const invoiceId = String(
          row?.invoice_id || row?.invoiceId || '',
        ).trim();
        const amount = this.roundMoney(this.toNumber(row?.amount));
        if (!invoiceId || amount <= 0) return null;
        return { invoiceId, amount };
      })
      .filter((row): row is InvoiceAllocation => Boolean(row));
  }

  private parsePurchaseAllocations(value: unknown): PurchaseAllocation[] {
    if (!Array.isArray(value)) return [];

    return value
      .map((row: any) => {
        const purchaseId = String(
          row?.purchase_id || row?.purchaseId || '',
        ).trim();
        const amount = this.roundMoney(this.toNumber(row?.amount));
        if (!purchaseId || amount <= 0) return null;
        return { purchaseId, amount };
      })
      .filter((row): row is PurchaseAllocation => Boolean(row));
  }

  private sumAmounts(rows: Array<{ amount: number }>) {
    return this.roundMoney(
      rows.reduce((sum, row) => sum + this.toNumber(row.amount), 0),
    );
  }

  private async applyCreditAllocations(
    tx: TxClient,
    tenantId: string,
    customerId: string,
    creditNoteId: string,
    allocations: InvoiceAllocation[],
  ) {
    for (const allocation of allocations) {
      const amount = this.roundMoney(this.toNumber(allocation.amount));
      if (amount <= 0) continue;

      const invoice = await tx.invoice.findFirst({
        where: {
          id: allocation.invoiceId,
          tenantId,
          customerId,
          status: { notIn: ['QUOTATION', 'CANCELLED', 'DRAFT'] },
        },
      });

      if (!invoice) {
        throw new BadRequestException(
          `Invalid adjustment invoice: ${allocation.invoiceId}`,
        );
      }

      const currentDue = this.roundMoney(this.toNumber(invoice.balanceDue));
      if (amount > currentDue + 0.009) {
        throw new BadRequestException(
          `Adjustment amount exceeds outstanding dues for invoice ${invoice.number}`,
        );
      }

      const nextAmountPaid = this.roundMoney(
        this.toNumber(invoice.amountPaid) + amount,
      );
      const nextState = this.buildInvoicePaymentState(
        this.toNumber(invoice.grandTotal),
        nextAmountPaid,
      );

      await tx.invoice.update({
        where: { id: invoice.id },
        data: {
          amountPaid: nextState.amountPaid,
          balanceDue: nextState.balanceDue,
          status: nextState.status,
          paymentStatus: nextState.paymentStatus,
        },
      });

      await tx.creditAdjustment.create({
        data: {
          creditNoteId,
          invoiceId: invoice.id,
          amount,
        },
      });
    }
  }

  private async applySalesDebitAllocations(
    tx: TxClient,
    tenantId: string,
    customerId: string,
    debitNoteId: string,
    allocations: InvoiceAllocation[],
  ) {
    for (const allocation of allocations) {
      const amount = this.roundMoney(this.toNumber(allocation.amount));
      if (amount <= 0) continue;

      const invoice = await tx.invoice.findFirst({
        where: {
          id: allocation.invoiceId,
          tenantId,
          customerId,
          status: { notIn: ['QUOTATION', 'CANCELLED', 'DRAFT'] },
        },
      });

      if (!invoice) {
        throw new BadRequestException(
          `Invalid invoice for debit adjustment: ${allocation.invoiceId}`,
        );
      }

      const nextGrandTotal = this.roundMoney(
        this.toNumber(invoice.grandTotal) + amount,
      );
      const nextBalanceDue = this.roundMoney(
        this.toNumber(invoice.balanceDue) + amount,
      );
      const paidAmount = this.roundMoney(this.toNumber(invoice.amountPaid));

      let status = 'UNPAID';
      let paymentStatus = 'UNPAID';
      if (nextBalanceDue <= 0.009) {
        status = 'PAID';
        paymentStatus = 'PAID';
      } else if (paidAmount > 0) {
        status = 'PARTIAL';
        paymentStatus = 'PARTIALLY_PAID';
      }

      await tx.invoice.update({
        where: { id: invoice.id },
        data: {
          grandTotal: nextGrandTotal,
          balanceDue: nextBalanceDue,
          status,
          paymentStatus,
        },
      });

      await tx.debitAdjustment.create({
        data: {
          debitNoteId,
          invoiceId: invoice.id,
          amount,
        },
      });
    }
  }

  private async applyPurchaseDebitAllocations(
    tx: TxClient,
    tenantId: string,
    supplierId: string,
    debitNoteId: string,
    allocations: PurchaseAllocation[],
  ) {
    for (const allocation of allocations) {
      const amount = this.roundMoney(this.toNumber(allocation.amount));
      if (amount <= 0) continue;

      const purchase = await tx.purchase.findFirst({
        where: {
          id: allocation.purchaseId,
          tenantId,
          supplierId,
        },
      });

      if (!purchase) {
        throw new BadRequestException(
          `Invalid purchase for debit adjustment: ${allocation.purchaseId}`,
        );
      }

      const currentDue = this.roundMoney(this.toNumber(purchase.balanceDue));
      if (amount > currentDue + 0.009) {
        throw new BadRequestException(
          `Adjustment amount exceeds supplier outstanding for purchase ${purchase.invoiceNo}`,
        );
      }

      const nextPaidAmount = this.roundMoney(
        this.toNumber(purchase.paidAmount) + amount,
      );
      const nextState = this.buildPurchasePaymentState(
        this.toNumber(purchase.totalAmount),
        nextPaidAmount,
      );

      await tx.purchase.update({
        where: { id: purchase.id },
        data: {
          paidAmount: nextState.paidAmount,
          balanceDue: nextState.balanceDue,
          status: nextState.status as any,
        },
      });

      await tx.debitAdjustment.create({
        data: {
          debitNoteId,
          purchaseId: purchase.id,
          amount,
        },
      });
    }
  }

  private async addSalesReturnStock(
    tx: TxClient,
    tenantId: string,
    creditNoteId: string,
    lines: CreditNoteLine[],
    branchId: string | null,
    adjustedAt: Date,
  ) {
    const stockLines = lines.filter((line) => line.productId && line.qty > 0);
    if (stockLines.length === 0) return;

    const itemIds = Array.from(
      new Set(stockLines.map((line) => String(line.productId))),
    );

    const items = await tx.item.findMany({
      where: { tenantId, id: { in: itemIds } },
      select: {
        id: true,
        stock: true,
        averageCost: true,
        price: true,
      },
    });

    const itemMap = new Map(items.map((item) => [item.id, item]));
    const branchRequirements = new Map<string, number>();

    for (const line of stockLines) {
      const itemId = String(line.productId);
      const item = itemMap.get(itemId);
      if (!item) continue;

      const currentStock = this.toNumber(item.stock);
      const currentAverageCost =
        item.averageCost !== null && item.averageCost !== undefined
          ? this.toNumber(item.averageCost)
          : this.toNumber(item.price);
      const unitCost = this.roundMoney(
        Math.max(0, this.toNumber(line.costUnitPrice || line.rate)),
      );
      const nextAverageCost = this.calculateMovingAverageCost(
        currentStock,
        currentAverageCost,
        line.qty,
        unitCost,
      );

      await tx.item.update({
        where: { id: itemId },
        data: {
          stock: { increment: this.roundMoney(line.qty) },
          ...(nextAverageCost !== null ? { averageCost: nextAverageCost } : {}),
        },
      });

      await tx.stockAdjustment.create({
        data: {
          tenantId,
          itemId,
          branchId,
          type: 'RETURN',
          quantity: this.roundMoney(line.qty),
          reason: `Sales return via credit note ${creditNoteId}`,
          referenceNo: creditNoteId,
          adjustedAt,
        },
      });

      const existingQty = this.toNumber(branchRequirements.get(itemId) || 0);
      branchRequirements.set(
        itemId,
        this.roundMoney(existingQty + this.toNumber(line.qty)),
      );
    }

    if (branchId && branchRequirements.size > 0) {
      await this.branchInventoryService.applyRequirementMovement(tx, {
        tenantId,
        branchId,
        requirements: branchRequirements,
        direction: 'IN',
        txnType: InventoryTxnType.SALE_RETURN,
        referenceType: 'CREDIT_NOTE',
        referenceId: creditNoteId,
        metadata: {
          reason: 'Customer sales return',
        } as Prisma.InputJsonValue,
      });
    }
  }

  private async reversePurchaseStock(
    tx: TxClient,
    tenantId: string,
    debitNoteId: string,
    purchaseId: string,
    lines: DebitNoteLine[],
    adjustedAt: Date,
  ) {
    const stockLines = lines.filter((line) => line.productId && line.qty > 0);
    if (stockLines.length === 0) return;
    const branchRequirements = new Map<string, number>();
    const branchId = await this.branchInventoryService.resolvePrimaryBranchId(
      tenantId,
      tx,
    );

    for (const line of stockLines) {
      const itemId = String(line.productId);
      const qty = this.roundMoney(line.qty);
      if (qty <= 0) continue;

      const item = await tx.item.findFirst({
        where: { id: itemId, tenantId },
        select: { stock: true },
      });
      if (!item) continue;

      const availableStock = this.roundMoney(this.toNumber(item.stock));
      if (qty > availableStock + 0.009) {
        throw new BadRequestException(
          'Purchase return qty cannot exceed available stock',
        );
      }

      let remaining = qty;
      const layers = await tx.stockLayer.findMany({
        where: {
          tenantId,
          purchaseId,
          itemId,
          remainingQty: { gt: 0 },
        },
        select: {
          id: true,
          remainingQty: true,
        },
        orderBy: [{ receivedAt: 'asc' }, { createdAt: 'asc' }],
      });

      for (const layer of layers) {
        if (remaining <= 0) break;
        const layerRemaining = this.roundMoney(
          this.toNumber(layer.remainingQty),
        );
        if (layerRemaining <= 0) continue;
        const consume = this.roundMoney(Math.min(layerRemaining, remaining));
        if (consume <= 0) continue;

        const updated = await tx.stockLayer.updateMany({
          where: {
            id: layer.id,
            remainingQty: { gte: consume },
          },
          data: {
            remainingQty: { decrement: consume },
          },
        });

        if (updated.count === 0) {
          throw new BadRequestException(
            'Inventory changed while processing purchase return. Retry request.',
          );
        }

        remaining = this.roundMoney(remaining - consume);
      }

      if (remaining > 0.009) {
        throw new BadRequestException(
          'Returned qty exceeds available batch quantity from source purchase',
        );
      }

      await tx.item.update({
        where: { id: itemId },
        data: {
          stock: { decrement: qty },
        },
      });

      await tx.stockAdjustment.create({
        data: {
          tenantId,
          itemId,
          branchId,
          type: 'SUBTRACTION',
          quantity: qty,
          reason: `Purchase return via debit note ${debitNoteId}`,
          referenceNo: debitNoteId,
          adjustedAt,
        },
      });

      const existingQty = this.toNumber(branchRequirements.get(itemId) || 0);
      branchRequirements.set(itemId, this.roundMoney(existingQty + qty));
    }

    if (branchRequirements.size > 0) {
      await this.branchInventoryService.applyRequirementMovement(tx, {
        tenantId,
        branchId,
        requirements: branchRequirements,
        direction: 'OUT',
        txnType: InventoryTxnType.PURCHASE_RETURN,
        referenceType: 'DEBIT_NOTE',
        referenceId: debitNoteId,
        metadata: {
          purchaseId,
        } as Prisma.InputJsonValue,
      });
    }
  }

  async getDebitNoteRegister(tenantId: string, query: any) {
    const pageRaw = Number(query?.page ?? 1);
    const limitRaw = Number(query?.limit ?? 20);
    const page =
      Number.isFinite(pageRaw) && pageRaw > 0 ? Math.floor(pageRaw) : 1;
    const limit = Number.isFinite(limitRaw)
      ? Math.min(100, Math.max(5, Math.floor(limitRaw)))
      : 20;
    const skip = (page - 1) * limit;

    const status = String(query?.status || 'ALL')
      .trim()
      .toUpperCase();
    if (!['ALL', 'ISSUED', 'SETTLED', 'CANCELLED'].includes(status)) {
      throw new BadRequestException('Invalid debit note status filter');
    }

    const sourceType = String(query?.sourceType || 'ALL')
      .trim()
      .toUpperCase();
    if (!['ALL', 'SALES', 'PURCHASE'].includes(sourceType)) {
      throw new BadRequestException('Invalid debit note sourceType filter');
    }

    const search = String(query?.search || '').trim();
    const startDate = this.normalizeOptionalDate(
      query?.startDate ?? query?.start_date,
    );
    const endDate = this.normalizeOptionalDate(
      query?.endDate ?? query?.end_date,
    );
    const endDateInclusive = endDate ? new Date(endDate) : null;
    if (endDateInclusive) {
      endDateInclusive.setHours(23, 59, 59, 999);
    }

    const where: Prisma.DebitNoteWhereInput = { tenantId };
    if (status !== 'ALL') where.status = status as any;
    if (sourceType !== 'ALL') where.sourceType = sourceType as any;
    if (startDate || endDateInclusive) {
      where.date = {
        ...(startDate ? { gte: startDate } : {}),
        ...(endDateInclusive ? { lte: endDateInclusive } : {}),
      };
    }
    if (search) {
      where.OR = [
        { id: { contains: search, mode: 'insensitive' } },
        { reason: { contains: search, mode: 'insensitive' } },
        { invoice: { number: { contains: search, mode: 'insensitive' } } },
        { purchase: { invoiceNo: { contains: search, mode: 'insensitive' } } },
        { customer: { name: { contains: search, mode: 'insensitive' } } },
        { supplier: { name: { contains: search, mode: 'insensitive' } } },
      ];
    }

    const [total, rows, amountAgg, statusGroups, adjustmentAgg] =
      await Promise.all([
        this.prisma.debitNote.count({ where }),
        this.prisma.debitNote.findMany({
          where,
          orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
          skip,
          take: limit,
          include: {
            invoice: {
              select: {
                id: true,
                number: true,
                grandTotal: true,
                status: true,
                paymentStatus: true,
                date: true,
              },
            },
            purchase: {
              select: {
                id: true,
                invoiceNo: true,
                totalAmount: true,
                status: true,
                date: true,
              },
            },
            customer: { select: { id: true, name: true, phone: true } },
            supplier: { select: { id: true, name: true, phone: true } },
            createdBy: { select: { id: true, email: true, phone: true } },
            approvedBy: { select: { id: true, email: true, phone: true } },
            items: { select: { id: true, qty: true, amount: true } },
            adjustments: { select: { amount: true } },
            supplierCredit: { select: { balanceAmount: true } },
          },
        }),
        this.prisma.debitNote.aggregate({
          where,
          _sum: { totalAmount: true, gstAmount: true },
        }),
        this.prisma.debitNote.groupBy({
          by: ['status'],
          where,
          _count: { _all: true },
        }),
        this.prisma.debitAdjustment.aggregate({
          where: { debitNote: where },
          _sum: { amount: true },
        }),
      ]);

    const statusCountMap = statusGroups.reduce(
      (acc, row) => {
        acc[row.status] = row._count._all;
        return acc;
      },
      {} as Record<string, number>,
    );

    const items = rows.map((note) => {
      const adjustedAmount = this.roundMoney(
        note.adjustments.reduce(
          (sum, row) => sum + this.toNumber(row.amount),
          0,
        ),
      );
      const carryCreditAmount = this.roundMoney(
        this.toNumber(note.supplierCredit?.balanceAmount),
      );
      const totalQty = this.roundMoney(
        note.items.reduce((sum, row) => sum + this.toNumber(row.qty), 0),
      );

      return {
        id: note.id,
        noteNumber: `DN-${note.id.slice(0, 8).toUpperCase()}`,
        sourceType: note.sourceType,
        date: note.date,
        reason: note.reason,
        status: note.status,
        settlementType: note.settlementType || null,
        subtotal: this.roundMoney(this.toNumber(note.subtotal)),
        totalAmount: this.roundMoney(this.toNumber(note.totalAmount)),
        gstAmount: this.roundMoney(this.toNumber(note.gstAmount)),
        adjustedAmount,
        carryCreditAmount,
        itemCount: note.items.length,
        totalQty,
        invoice: note.invoice
          ? {
              id: note.invoice.id,
              number: note.invoice.number,
              date: note.invoice.date,
              grandTotal: this.roundMoney(
                this.toNumber(note.invoice.grandTotal),
              ),
              status: note.invoice.status,
              paymentStatus: note.invoice.paymentStatus,
            }
          : null,
        purchase: note.purchase
          ? {
              id: note.purchase.id,
              invoiceNo: note.purchase.invoiceNo,
              date: note.purchase.date,
              totalAmount: this.roundMoney(
                this.toNumber(note.purchase.totalAmount),
              ),
              status: note.purchase.status,
              paymentStatus: undefined,
            }
          : null,
        customer: note.customer
          ? {
              id: note.customer.id,
              name: note.customer.name,
              phone: note.customer.phone,
            }
          : null,
        supplier: note.supplier
          ? {
              id: note.supplier.id,
              name: note.supplier.name,
              phone: note.supplier.phone,
            }
          : null,
        createdBy: note.createdBy
          ? {
              id: note.createdBy.id,
              name: note.createdBy.email || note.createdBy.phone || null,
              email: note.createdBy.email || null,
            }
          : null,
        approvedBy: note.approvedBy
          ? {
              id: note.approvedBy.id,
              name: note.approvedBy.email || note.approvedBy.phone || null,
              email: note.approvedBy.email || null,
            }
          : null,
        settledAt: note.settledAt,
        createdAt: note.createdAt,
      };
    });

    const totalPages = Math.max(1, Math.ceil(total / limit));
    return {
      items,
      pagination: { page, limit, total, totalPages },
      summary: {
        totalRecords: total,
        totalAmount: this.roundMoney(this.toNumber(amountAgg._sum.totalAmount)),
        totalGstAmount: this.roundMoney(
          this.toNumber(amountAgg._sum.gstAmount),
        ),
        issuedCount: Number(statusCountMap.ISSUED || 0),
        settledCount: Number(statusCountMap.SETTLED || 0),
        cancelledCount: Number(statusCountMap.CANCELLED || 0),
        adjustedAmount: this.roundMoney(
          this.toNumber(adjustmentAgg._sum.amount),
        ),
      },
      appliedFilters: {
        status,
        sourceType,
        search,
        startDate: startDate ? startDate.toISOString() : null,
        endDate: endDateInclusive ? endDateInclusive.toISOString() : null,
      },
    };
  }

  async getDebitNoteById(tenantId: string, id: string) {
    const note = await this.prisma.debitNote.findFirst({
      where: { id, tenantId },
      include: {
        invoice: {
          select: {
            id: true,
            number: true,
            grandTotal: true,
            status: true,
            paymentStatus: true,
            date: true,
          },
        },
        purchase: {
          select: {
            id: true,
            invoiceNo: true,
            totalAmount: true,
            status: true,
            date: true,
          },
        },
        customer: { select: { id: true, name: true, phone: true } },
        supplier: { select: { id: true, name: true, phone: true } },
        createdBy: { select: { id: true, email: true, phone: true } },
        approvedBy: { select: { id: true, email: true, phone: true } },
        items: {
          include: { product: { select: { id: true, name: true } } },
          orderBy: { createdAt: 'asc' },
        },
        adjustments: { orderBy: { createdAt: 'asc' } },
        refunds: {
          orderBy: { createdAt: 'asc' },
          select: {
            id: true,
            amount: true,
            mode: true,
            reference: true,
            date: true,
            createdAt: true,
          },
        },
        supplierCredit: true,
      },
    });

    if (!note) throw new NotFoundException('Debit note not found');

    const basicInfo = {
      id: note.id,
      noteNumber: `DN-${note.id.slice(0, 8).toUpperCase()}`,
      sourceType: note.sourceType,
      date: note.date,
      reason: note.reason,
      status: note.status,
      settlementType: note.settlementType || null,
      subtotal: this.roundMoney(this.toNumber(note.subtotal)),
      totalAmount: this.roundMoney(this.toNumber(note.totalAmount)),
      gstAmount: this.roundMoney(this.toNumber(note.gstAmount)),
      settledAt: note.settledAt,
      createdAt: note.createdAt,
    };

    return {
      ...basicInfo,
      items: note.items.map((it) => ({
        id: it.id,
        productId: it.productId,
        productName: it.product?.name || null,
        description: it.description,
        qty: this.roundMoney(this.toNumber(it.qty)),
        rate: this.roundMoney(this.toNumber(it.rate)),
        gstRate: this.roundMoney(this.toNumber(it.gstRate)),
        taxableAmount: this.roundMoney(this.toNumber(it.taxableAmount)),
        gstAmount: this.roundMoney(this.toNumber(it.gstAmount)),
        amount: this.roundMoney(this.toNumber(it.amount)),
      })),
      adjustments: note.adjustments.map((a) => ({
        id: a.id,
        purchaseId: a.purchaseId,
        invoiceId: a.invoiceId,
        amount: this.roundMoney(this.toNumber(a.amount)),
        date: a.createdAt,
      })),
      refunds: note.refunds.map((r) => ({
        id: r.id,
        amount: this.roundMoney(this.toNumber(r.amount)),
        mode: r.mode,
        reference: r.reference,
        date: r.date,
        createdAt: r.createdAt,
      })),
      supplierCredit: note.supplierCredit
        ? {
            id: note.supplierCredit.id,
            balanceAmount: this.roundMoney(
              this.toNumber(note.supplierCredit.balanceAmount),
            ),
          }
        : null,
      invoice: note.invoice,
      purchase: note.purchase,
      customer: note.customer,
      supplier: note.supplier,
      createdBy: note.createdBy,
      approvedBy: note.approvedBy,
    };
  }

  async createCreditNote(tenantId: string, data: any, actor?: NoteActor) {
    const invoiceId = this.normalizeRequiredId(
      data?.invoice_id ?? data?.invoiceId,
      'invoice_id',
    );
    const reason = this.normalizeReason(data?.reason);
    const noteDate = this.normalizeOptionalDate(data?.date) || new Date();

    try {
      return await this.prisma.$transaction(async (tx) => {
        const invoice = await tx.invoice.findFirst({
          where: { id: invoiceId, tenantId },
          include: {
            items: true,
          },
        });

        if (!invoice) {
          throw new NotFoundException('Invoice not found');
        }

        if (!invoice.customerId) {
          throw new BadRequestException(
            'Credit note can be created only for customer invoices',
          );
        }

        if (
          ['DRAFT', 'QUOTATION', 'CANCELLED'].includes(
            String(invoice.status || ''),
          )
        ) {
          throw new BadRequestException(
            `Credit note cannot be created for ${String(invoice.status || '').toLowerCase()} invoice`,
          );
        }

        const existingIssuedCreditNote = await tx.creditNote.findFirst({
          where: {
            tenantId,
            invoiceId: invoice.id,
            status: 'ISSUED',
          },
          select: {
            id: true,
          },
        });
        if (existingIssuedCreditNote) {
          throw new BadRequestException(
            'An issued credit note already exists for this invoice. Settle or cancel it before creating a new one.',
          );
        }

        const requestedReceivingBranchId = String(
          data?.receiving_branch_id ??
            data?.receivingBranchId ??
            data?.return_branch_id ??
            data?.returnBranchId ??
            '',
        ).trim();
        const returnToOriginalBranch = Boolean(
          data?.return_to_original_branch ??
          data?.returnToOriginalBranch ??
          !requestedReceivingBranchId,
        );
        const originalBranchId = invoice.branchId || null;
        let receivingBranchId: string | null = null;

        if (returnToOriginalBranch && originalBranchId) {
          receivingBranchId = originalBranchId;
        } else if (requestedReceivingBranchId) {
          receivingBranchId = requestedReceivingBranchId;
        } else if (originalBranchId) {
          receivingBranchId = originalBranchId;
        } else {
          receivingBranchId =
            await this.branchInventoryService.resolvePrimaryBranchId(
              tenantId,
              tx,
            );
        }

        if (receivingBranchId) {
          await this.branchInventoryService.assertBranchBelongsToTenant(
            tenantId,
            receivingBranchId,
            tx,
          );
        }

        const requestedItems = Array.isArray(data?.items) ? data.items : [];
        const fullCancel = Boolean(data?.full_cancel ?? data?.fullCancel);
        const invoiceItemIds = invoice.items.map((item) => item.id);
        const returnedQtyByItem = await this.getPriorReturnedQtyByInvoiceItem(
          tx,
          tenantId,
          invoice.id,
          invoiceItemIds,
        );
        const invoiceItemMap = new Map(
          invoice.items.map((item) => [item.id, item]),
        );

        const normalizedItemRequests = (
          fullCancel
            ? invoice.items.map((line) => ({
                itemId: line.id,
                qty: this.roundMoney(
                  this.toNumber(line.quantity) -
                    this.toNumber(returnedQtyByItem.get(line.id) || 0),
                ),
              }))
            : requestedItems.map((row: any) => ({
                itemId: String(row?.item_id || row?.itemId || '').trim(),
                qty: this.roundMoney(this.toNumber(row?.qty)),
              }))
        ).filter((row: any) => row.itemId && row.qty > 0);

        const lineItems: CreditNoteLine[] = [];

        for (const row of normalizedItemRequests) {
          const invoiceItem = invoiceItemMap.get(row.itemId);
          if (!invoiceItem) {
            throw new BadRequestException(
              `Invalid invoice item: ${row.itemId}`,
            );
          }

          const originalQty = this.roundMoney(
            this.toNumber(invoiceItem.quantity),
          );
          if (originalQty <= 0) {
            throw new BadRequestException(
              `Cannot credit note zero qty line: ${invoiceItem.description}`,
            );
          }

          const alreadyReturned = this.roundMoney(
            this.toNumber(returnedQtyByItem.get(invoiceItem.id) || 0),
          );
          const availableQty = this.roundMoney(
            Math.max(0, originalQty - alreadyReturned),
          );

          if (row.qty > availableQty + 0.009) {
            throw new BadRequestException(
              `Credit note qty exceeds available return qty for ${invoiceItem.description}`,
            );
          }

          const ratio = this.roundMoney(row.qty / originalQty);
          const taxableAmount = this.roundMoney(
            this.getInvoiceItemTaxableAmount(invoiceItem) * ratio,
          );
          const cgstAmount = this.roundMoney(
            this.toNumber(invoiceItem.cgst) * ratio,
          );
          const sgstAmount = this.roundMoney(
            this.toNumber(invoiceItem.sgst) * ratio,
          );
          const igstAmount = this.roundMoney(
            this.toNumber(invoiceItem.igst) * ratio,
          );
          const gstAmount = this.roundMoney(
            cgstAmount + sgstAmount + igstAmount,
          );
          const amount = this.roundMoney(taxableAmount + gstAmount);

          lineItems.push({
            invoiceItemId: invoiceItem.id,
            productId: invoiceItem.itemId || null,
            description: String(invoiceItem.description || 'Credit note item'),
            qty: this.roundMoney(row.qty),
            rate:
              row.qty > 0
                ? this.roundMoney(taxableAmount / row.qty)
                : this.roundMoney(this.toNumber(invoiceItem.unitPrice)),
            gstRate: this.roundMoney(this.toNumber(invoiceItem.taxRate)),
            taxableAmount,
            gstAmount,
            amount,
            costUnitPrice: this.roundMoney(
              this.toNumber(invoiceItem.costUnitPrice),
            ),
            meta: {
              invoiceQty: originalQty,
              creditedQty: row.qty,
              alreadyReturnedQty: alreadyReturned,
              cgstAmount,
              sgstAmount,
              igstAmount,
            } as Prisma.InputJsonValue,
          });
        }

        const manualTaxableAmount = this.roundMoney(
          this.toNumber(
            data?.manual_amount ?? data?.manualAmount ?? data?.amount ?? 0,
          ),
        );
        const manualGstAmount = this.roundMoney(
          this.toNumber(
            data?.manual_gst_amount ??
              data?.manualGstAmount ??
              data?.gst_amount ??
              0,
          ),
        );

        if (manualTaxableAmount < 0 || manualGstAmount < 0) {
          throw new BadRequestException(
            'Manual credit note amounts cannot be negative',
          );
        }

        if (manualTaxableAmount > 0 || manualGstAmount > 0) {
          lineItems.push({
            invoiceItemId: null,
            productId: null,
            description: 'Manual value correction',
            qty: 1,
            rate: manualTaxableAmount,
            gstRate:
              manualTaxableAmount > 0
                ? this.roundMoney((manualGstAmount / manualTaxableAmount) * 100)
                : 0,
            taxableAmount: manualTaxableAmount,
            gstAmount: manualGstAmount,
            amount: this.roundMoney(manualTaxableAmount + manualGstAmount),
            costUnitPrice: 0,
            meta: {
              isManual: true,
            } as Prisma.InputJsonValue,
          });
        }

        if (lineItems.length === 0) {
          throw new BadRequestException(
            'Provide at least one return item or manual amount to create credit note',
          );
        }

        const subtotal = this.roundMoney(
          lineItems.reduce(
            (sum, row) => sum + this.toNumber(row.taxableAmount),
            0,
          ),
        );
        const gstAmount = this.roundMoney(
          lineItems.reduce((sum, row) => sum + this.toNumber(row.gstAmount), 0),
        );
        const totalAmount = this.roundMoney(subtotal + gstAmount);

        if (totalAmount <= 0) {
          throw new BadRequestException(
            'Credit note amount must be greater than zero',
          );
        }

        const availableCapacity = await this.getInvoiceCreditCapacity(
          tx,
          tenantId,
          invoice.id,
          this.toNumber(invoice.grandTotal),
        );

        if (totalAmount > availableCapacity + 0.009) {
          throw new BadRequestException(
            'Credit note amount exceeds remaining creditable value for this invoice',
          );
        }

        const creditNote = await tx.creditNote.create({
          data: {
            tenantId,
            invoiceId: invoice.id,
            customerId: invoice.customerId,
            originalBranchId,
            receivingBranchId,
            date: noteDate,
            reason,
            subtotal,
            totalAmount,
            gstAmount,
            status: 'ISSUED',
            createdById: actor?.id || null,
            items: {
              create: lineItems.map((line) => ({
                invoiceItemId: line.invoiceItemId,
                productId: line.productId,
                description: line.description,
                qty: line.qty,
                rate: line.rate,
                gstRate: line.gstRate,
                taxableAmount: line.taxableAmount,
                gstAmount: line.gstAmount,
                amount: line.amount,
                meta: line.meta,
              })),
            },
          },
        });

        await this.addSalesReturnStock(
          tx,
          tenantId,
          creditNote.id,
          lineItems,
          receivingBranchId,
          noteDate,
        );

        await this.ledgerService.addEntryUsingTransaction(tx, {
          tenantId,
          customerId: invoice.customerId,
          type: 'CREDIT',
          refType: 'CREDIT_NOTE',
          refId: creditNote.id,
          amount: totalAmount,
          description: `Credit note against invoice ${invoice.number}`,
          date: noteDate,
        });

        await this.accountingService.postCreditNoteJournal(
          tenantId,
          {
            creditNoteId: creditNote.id,
            referenceNo: creditNote.id,
            amount: totalAmount,
            gstAmount,
            date: noteDate,
          },
          tx,
        );

        return tx.creditNote.findFirst({
          where: { id: creditNote.id, tenantId },
          include: {
            invoice: {
              select: {
                id: true,
                number: true,
                date: true,
                grandTotal: true,
                balanceDue: true,
                gstr1Filed: true,
              },
            },
            customer: {
              select: {
                id: true,
                name: true,
                phone: true,
              },
            },
            originalBranch: {
              select: {
                id: true,
                name: true,
                code: true,
              },
            },
            receivingBranch: {
              select: {
                id: true,
                name: true,
                code: true,
              },
            },
            items: true,
          },
        });
      });
    } catch (error) {
      if (this.isIssuedCreditNoteUniqueViolation(error)) {
        throw new BadRequestException(
          'An issued credit note already exists for this invoice. Settle or cancel it before creating a new one.',
        );
      }
      throw error;
    }
  }

  async settleCreditNote(tenantId: string, data: any, actor?: NoteActor) {
    const creditNoteId = this.normalizeRequiredId(
      data?.credit_note_id ?? data?.creditNoteId,
      'credit_note_id',
    );
    const settlementType = this.normalizeCreditSettlementType(
      data?.settlement_type ?? data?.settlementType,
    );

    return this.prisma.$transaction(async (tx) => {
      const creditNote = await tx.creditNote.findFirst({
        where: {
          id: creditNoteId,
          tenantId,
        },
        include: {
          invoice: true,
          adjustments: true,
          refunds: true,
          customerCredit: true,
        },
      });

      if (!creditNote) {
        throw new NotFoundException('Credit note not found');
      }

      if (creditNote.status !== 'ISSUED') {
        throw new BadRequestException(
          'Credit note is already settled/cancelled and locked from edits',
        );
      }

      const totalAmount = this.roundMoney(
        this.toNumber(creditNote.totalAmount),
      );
      const requestedAdjustAmount = this.roundMoney(
        this.toNumber(data?.adjust_amount ?? data?.adjustAmount),
      );
      const requestedRefundAmount = this.roundMoney(
        this.toNumber(data?.refund_amount ?? data?.refundAmount),
      );

      let autoConsumedAmount = 0;
      let pendingCreditAmount = 0;
      const allocationsInput = this.parseInvoiceAllocations(data?.adjustments);

      if (settlementType === 'REFUND') {
        const refundAmount =
          requestedRefundAmount > 0 ? requestedRefundAmount : totalAmount;

        if (Math.abs(refundAmount - totalAmount) > 0.009) {
          throw new BadRequestException(
            'Refund settlement must refund full credit note amount',
          );
        }

        const mode =
          String(data?.mode || data?.refund_mode || 'Bank').trim() || 'Bank';
        const refundDate = this.normalizeOptionalDate(data?.date) || new Date();

        await tx.refund.create({
          data: {
            creditNoteId: creditNote.id,
            amount: refundAmount,
            mode,
            date: refundDate,
          },
        });

        await this.ledgerService.addEntryUsingTransaction(tx, {
          tenantId,
          customerId: creditNote.customerId,
          type: 'DEBIT',
          refType: 'REFUND',
          refId: creditNote.id,
          amount: refundAmount,
          description: `Credit note refund (${mode})`,
          date: refundDate,
        });

        await this.accountingService.postCreditNoteRefundJournal(
          tenantId,
          {
            creditNoteId: creditNote.id,
            referenceNo: creditNote.id,
            paymentMode: mode,
            amount: refundAmount,
            date: refundDate,
          },
          tx,
        );
      }

      if (settlementType === 'ADJUST' || settlementType === 'PARTIAL') {
        let targetAdjustAmount = 0;
        if (allocationsInput.length > 0) {
          targetAdjustAmount = this.sumAmounts(allocationsInput);
        } else if (settlementType === 'ADJUST') {
          targetAdjustAmount = totalAmount;
        } else {
          targetAdjustAmount = requestedAdjustAmount;
        }

        if (settlementType === 'ADJUST' && targetAdjustAmount <= 0) {
          throw new BadRequestException(
            'Adjust amount must be greater than zero',
          );
        }

        if (targetAdjustAmount > totalAmount + 0.009) {
          throw new BadRequestException(
            'Adjust amount cannot exceed credit note amount',
          );
        }

        const allocations =
          allocationsInput.length > 0
            ? allocationsInput
            : await this.buildAutoInvoiceAllocations(
                tx,
                tenantId,
                creditNote.customerId,
                targetAdjustAmount,
              );

        const allocatedAmount = this.sumAmounts(allocations);
        if (Math.abs(allocatedAmount - targetAdjustAmount) > 0.009) {
          throw new BadRequestException(
            'Settlement amounts do not match requested adjust amount',
          );
        }

        await this.applyCreditAllocations(
          tx,
          tenantId,
          creditNote.customerId,
          creditNote.id,
          allocations,
        );

        autoConsumedAmount = allocatedAmount;
        pendingCreditAmount = this.roundMoney(totalAmount - autoConsumedAmount);

        if (settlementType === 'ADJUST' && pendingCreditAmount > 0.009) {
          throw new BadRequestException(
            'Cannot apply adjustment greater than outstanding dues',
          );
        }

        if (settlementType === 'PARTIAL') {
          if (autoConsumedAmount <= 0) {
            throw new BadRequestException(
              'Partial settlement requires a positive adjustment amount',
            );
          }
          if (pendingCreditAmount <= 0) {
            throw new BadRequestException(
              'Partial settlement requires remaining amount to carry as customer credit',
            );
          }
        }

        if (autoConsumedAmount > 0) {
          await this.ledgerService.addEntryUsingTransaction(tx, {
            tenantId,
            customerId: creditNote.customerId,
            type: 'DEBIT',
            refType: 'CREDIT_NOTE',
            refId: creditNote.id,
            amount: autoConsumedAmount,
            description: 'Credit note adjusted against outstanding dues',
            date: new Date(),
          });
        }
      }

      if (settlementType === 'CREDIT') {
        pendingCreditAmount = totalAmount;
      }

      if (
        (settlementType === 'CREDIT' || settlementType === 'PARTIAL') &&
        pendingCreditAmount > 0
      ) {
        await tx.customerCredit.create({
          data: {
            tenantId,
            customerId: creditNote.customerId,
            creditNoteId: creditNote.id,
            balanceAmount: pendingCreditAmount,
          },
        });
      }

      const settled = await tx.creditNote.update({
        where: { id: creditNote.id },
        data: {
          settlementType: settlementType as any,
          status: 'SETTLED',
          settledAt: new Date(),
          approvedById: actor?.id || null,
        },
      });

      // Move invoice into cancelled bucket when settled CN fully offsets net invoice value.
      // This keeps listing/filter behavior consistent across refund/adjust/credit settlements.
      if (creditNote.invoiceId && creditNote.invoice) {
        const [creditAgg, debitAgg] = await Promise.all([
          tx.creditNote.aggregate({
            where: {
              tenantId,
              invoiceId: creditNote.invoiceId,
              status: 'SETTLED',
            },
            _sum: { totalAmount: true },
          }),
          tx.debitNote.aggregate({
            where: {
              tenantId,
              invoiceId: creditNote.invoiceId,
              sourceType: 'SALES',
              status: 'SETTLED',
            },
            _sum: { totalAmount: true },
          }),
        ]);

        const settledCreditTotal = this.roundMoney(
          this.toNumber(creditAgg._sum.totalAmount),
        );
        const settledSalesDebitTotal = this.roundMoney(
          this.toNumber(debitAgg._sum.totalAmount),
        );
        const invoiceValue = this.roundMoney(
          this.toNumber(creditNote.invoice.grandTotal),
        );
        const netCancelableValue = this.roundMoney(
          Math.max(0, invoiceValue + settledSalesDebitTotal),
        );

        if (
          netCancelableValue > 0 &&
          settledCreditTotal + 0.009 >= netCancelableValue
        ) {
          await tx.invoice.update({
            where: { id: creditNote.invoiceId },
            data: {
              status: 'CANCELLED',
              paymentStatus: 'CANCELLED',
              balanceDue: 0,
              cancelledAt: creditNote.invoice.cancelledAt || new Date(),
              cancelReason:
                creditNote.invoice.cancelReason ||
                `Cancelled via credit note settlement ${creditNote.id} (${settlementType})`,
              cancelledById:
                actor?.id || creditNote.invoice.cancelledById || null,
            },
          });
        }
      }

      return tx.creditNote.findFirst({
        where: { id: settled.id, tenantId },
        include: {
          invoice: {
            select: {
              id: true,
              number: true,
              grandTotal: true,
              balanceDue: true,
            },
          },
          customer: {
            select: {
              id: true,
              name: true,
            },
          },
          items: true,
          adjustments: true,
          refunds: true,
          customerCredit: true,
        },
      });
    });
  }

  async createDebitNote(tenantId: string, data: any, actor?: NoteActor) {
    const reason = this.normalizeReason(data?.reason);
    const noteDate = this.normalizeOptionalDate(data?.date) || new Date();
    const salesInvoiceId = String(
      data?.invoice_id ?? data?.invoiceId ?? '',
    ).trim();
    const purchaseId = String(
      data?.purchase_id ?? data?.purchaseId ?? '',
    ).trim();

    const isPurchaseSide = Boolean(purchaseId);

    return this.prisma.$transaction(async (tx) => {
      if (!isPurchaseSide) {
        if (!salesInvoiceId) {
          throw new BadRequestException(
            'invoice_id is required for sales-side debit note',
          );
        }

        const invoice = await tx.invoice.findFirst({
          where: {
            id: salesInvoiceId,
            tenantId,
          },
          include: {
            items: true,
          },
        });

        if (!invoice) {
          throw new NotFoundException('Invoice not found');
        }

        if (!invoice.customerId) {
          throw new BadRequestException(
            'Sales-side debit note needs an invoice customer',
          );
        }

        if (
          ['DRAFT', 'QUOTATION', 'CANCELLED'].includes(
            String(invoice.status || ''),
          )
        ) {
          throw new BadRequestException(
            `Debit note cannot be created for ${String(invoice.status || '').toLowerCase()} invoice`,
          );
        }

        const increaseItems = Array.isArray(data?.increase_items)
          ? data.increase_items
          : Array.isArray(data?.increaseItems)
            ? data.increaseItems
            : [];
        const additionalCharges = Array.isArray(data?.additional_charges)
          ? data.additional_charges
          : Array.isArray(data?.additionalCharges)
            ? data.additionalCharges
            : [];

        const invoiceItemMap = new Map(
          invoice.items.map((line) => [line.id, line]),
        );
        const lines: DebitNoteLine[] = [];

        for (const row of increaseItems) {
          const invoiceItemId = String(
            row?.item_id || row?.itemId || '',
          ).trim();
          if (!invoiceItemId) {
            throw new BadRequestException(
              'increase_items[].item_id is required',
            );
          }

          const invoiceItem = invoiceItemMap.get(invoiceItemId);
          if (!invoiceItem) {
            throw new BadRequestException(
              `Invalid invoice item: ${invoiceItemId}`,
            );
          }

          const extraQty = this.roundMoney(
            this.toNumber(row?.extra_qty ?? row?.extraQty ?? 0),
          );
          const rateChange = this.roundMoney(
            this.toNumber(row?.rate_change ?? row?.rateChange ?? 0),
          );

          if (extraQty < 0 || rateChange < 0) {
            throw new BadRequestException(
              'extra_qty and rate_change must be >= 0',
            );
          }

          const originalQty = this.roundMoney(
            this.toNumber(invoiceItem.quantity),
          );
          const originalRate = this.roundMoney(
            this.toNumber(invoiceItem.unitPrice),
          );

          const quantityIncreaseValue = this.roundMoney(
            extraQty * originalRate,
          );
          const rateIncreaseValue = this.roundMoney(originalQty * rateChange);
          const taxableAmount = this.roundMoney(
            quantityIncreaseValue + rateIncreaseValue,
          );

          if (taxableAmount <= 0) continue;

          const gstRate = this.roundMoney(this.toNumber(invoiceItem.taxRate));
          const gstAmount = this.roundMoney((taxableAmount * gstRate) / 100);
          const amount = this.roundMoney(taxableAmount + gstAmount);

          lines.push({
            invoiceItemId: invoiceItem.id,
            purchaseItemId: null,
            productId: invoiceItem.itemId || null,
            description: String(invoiceItem.description || 'Value increase'),
            qty: extraQty > 0 ? extraQty : originalQty,
            rate: rateChange > 0 ? rateChange : originalRate,
            gstRate,
            taxableAmount,
            gstAmount,
            amount,
            meta: {
              originalQty,
              originalRate,
              extraQty,
              rateChange,
            } as Prisma.InputJsonValue,
          });
        }

        for (const row of additionalCharges) {
          const chargeAmount = this.roundMoney(this.toNumber(row?.amount));
          const gstRate = this.roundMoney(
            this.toNumber(row?.gst_rate ?? row?.gstRate ?? 0),
          );

          if (chargeAmount < 0 || gstRate < 0) {
            throw new BadRequestException(
              'Additional charge amount and gst_rate must be >= 0',
            );
          }

          if (chargeAmount <= 0) continue;

          const gstAmount = this.roundMoney((chargeAmount * gstRate) / 100);
          const amount = this.roundMoney(chargeAmount + gstAmount);

          lines.push({
            invoiceItemId: null,
            purchaseItemId: null,
            productId: null,
            description:
              String(row?.name || 'Additional charge').trim() ||
              'Additional charge',
            qty: 1,
            rate: chargeAmount,
            gstRate,
            taxableAmount: chargeAmount,
            gstAmount,
            amount,
            meta: {
              isAdditionalCharge: true,
            } as Prisma.InputJsonValue,
          });
        }

        if (lines.length === 0) {
          throw new BadRequestException(
            'Provide at least one increase item or additional charge',
          );
        }

        const subtotal = this.roundMoney(
          lines.reduce(
            (sum, line) => sum + this.toNumber(line.taxableAmount),
            0,
          ),
        );
        const gstAmount = this.roundMoney(
          lines.reduce((sum, line) => sum + this.toNumber(line.gstAmount), 0),
        );
        const totalAmount = this.roundMoney(subtotal + gstAmount);

        if (totalAmount <= 0) {
          throw new BadRequestException(
            'Debit note amount must be greater than zero',
          );
        }

        if (totalAmount > 100000000) {
          throw new BadRequestException(
            'Debit note amount exceeds logical max limit',
          );
        }

        const debitNote = await tx.debitNote.create({
          data: {
            tenantId,
            sourceType: 'SALES',
            invoiceId: invoice.id,
            customerId: invoice.customerId,
            date: noteDate,
            reason,
            subtotal,
            gstAmount,
            totalAmount,
            status: 'ISSUED',
            createdById: actor?.id || null,
            items: {
              create: lines.map((line) => ({
                invoiceItemId: line.invoiceItemId,
                purchaseItemId: line.purchaseItemId,
                productId: line.productId,
                description: line.description,
                qty: line.qty,
                rate: line.rate,
                gstRate: line.gstRate,
                taxableAmount: line.taxableAmount,
                gstAmount: line.gstAmount,
                amount: line.amount,
                meta: line.meta,
              })),
            },
          },
        });

        await this.ledgerService.addEntryUsingTransaction(tx, {
          tenantId,
          customerId: invoice.customerId,
          type: 'DEBIT',
          refType: 'DEBIT_NOTE',
          refId: debitNote.id,
          amount: totalAmount,
          description: `Debit note against invoice ${invoice.number}`,
          date: noteDate,
        });

        await this.accountingService.postDebitNoteJournal(
          tenantId,
          {
            debitNoteId: debitNote.id,
            referenceNo: debitNote.id,
            amount: totalAmount,
            gstAmount,
            date: noteDate,
          },
          tx,
        );

        return tx.debitNote.findFirst({
          where: { id: debitNote.id, tenantId },
          include: {
            invoice: {
              select: {
                id: true,
                number: true,
                grandTotal: true,
                balanceDue: true,
              },
            },
            customer: {
              select: {
                id: true,
                name: true,
              },
            },
            items: true,
          },
        });
      }

      const purchase = await tx.purchase.findFirst({
        where: {
          id: purchaseId,
          tenantId,
        },
        include: {
          items: true,
        },
      });

      if (!purchase) {
        throw new NotFoundException('Purchase not found');
      }

      const returnItems = Array.isArray(data?.return_items)
        ? data.return_items
        : Array.isArray(data?.items) &&
            data.items.some((i: any) => i.purchase_item_id || i.purchaseItemId)
          ? data.items
          : [];

      const additionalCharges = Array.isArray(data?.additional_charges)
        ? data.additional_charges
        : Array.isArray(data?.items) &&
            data.items.some(
              (i: any) => !i.purchase_item_id && !i.purchaseItemId,
            )
          ? data.items.filter(
              (i: any) => !i.purchase_item_id && !i.purchaseItemId,
            )
          : [];

      if (returnItems.length === 0 && additionalCharges.length === 0) {
        throw new BadRequestException(
          'return_items or additional_charges are required for purchase-side debit note',
        );
      }

      const purchaseItemMap = new Map(
        purchase.items.map((line) => [line.id, line]),
      );
      const purchaseItemIds = purchase.items.map((line) => line.id);
      const priorReturnedQtyByItem =
        await this.getPriorReturnedQtyByPurchaseItem(
          tx,
          tenantId,
          purchase.id,
          purchaseItemIds,
        );

      const lines: DebitNoteLine[] = [];

      for (const row of returnItems) {
        const purchaseItemId = String(
          row?.purchase_item_id ||
            row?.purchaseItemId ||
            row?.item_id ||
            row?.itemId ||
            '',
        ).trim();
        if (!purchaseItemId) {
          throw new BadRequestException(
            'return_items[].purchase_item_id is required',
          );
        }

        const purchaseItem = purchaseItemMap.get(purchaseItemId);
        if (!purchaseItem) {
          throw new BadRequestException(
            `Invalid purchase item: ${purchaseItemId}`,
          );
        }

        const qty = this.roundMoney(
          this.toNumber(row?.qty ?? row?.return_qty ?? row?.returnQty),
        );
        if (qty <= 0) {
          throw new BadRequestException('Return qty must be greater than zero');
        }

        const originalQty = this.roundMoney(this.toNumber(purchaseItem.qty));
        const alreadyReturned = this.roundMoney(
          this.toNumber(priorReturnedQtyByItem.get(purchaseItem.id) || 0),
        );
        const availableQty = this.roundMoney(
          Math.max(0, originalQty - alreadyReturned),
        );

        if (qty > availableQty + 0.009) {
          throw new BadRequestException(
            `Returned qty exceeds available quantity for ${purchaseItem.name}`,
          );
        }

        const ratio = this.roundMoney(qty / originalQty);
        const taxableAmount = this.roundMoney(
          this.getPurchaseItemTaxableAmount(purchaseItem) * ratio,
        );
        const gstAmount = this.roundMoney(
          this.toNumber(purchaseItem.taxAmount) * ratio,
        );
        const amount = this.roundMoney(taxableAmount + gstAmount);

        lines.push({
          invoiceItemId: null,
          purchaseItemId: purchaseItem.id,
          productId: purchaseItem.itemId || null,
          description: String(purchaseItem.name || 'Purchase return item'),
          qty,
          rate:
            qty > 0
              ? this.roundMoney(taxableAmount / qty)
              : this.roundMoney(this.toNumber(purchaseItem.unitPrice)),
          gstRate: this.roundMoney(this.toNumber(purchaseItem.taxRate)),
          taxableAmount,
          gstAmount,
          amount,
          meta: {
            originalQty,
            returnedQty: qty,
            alreadyReturnedQty: alreadyReturned,
          } as Prisma.InputJsonValue,
        });
      }

      for (const charge of additionalCharges) {
        const qty = this.roundMoney(this.toNumber(charge?.qty) || 1);
        const rate = this.roundMoney(this.toNumber(charge?.rate));
        const gstRate = this.roundMoney(this.toNumber(charge?.gstRate) || 0);

        const taxableAmount = this.roundMoney(qty * rate);
        const gstAmount = this.roundMoney((taxableAmount * gstRate) / 100);
        const amount = this.roundMoney(taxableAmount + gstAmount);

        lines.push({
          invoiceItemId: null,
          purchaseItemId: null,
          productId: null,
          description: String(charge?.description || 'Additional charge'),
          qty,
          rate,
          gstRate,
          taxableAmount,
          gstAmount,
          amount,
          meta: {} as Prisma.InputJsonValue,
        });
      }

      const subtotal = this.roundMoney(
        lines.reduce((sum, line) => sum + this.toNumber(line.taxableAmount), 0),
      );
      const gstAmount = this.roundMoney(
        lines.reduce((sum, line) => sum + this.toNumber(line.gstAmount), 0),
      );
      const totalAmount = this.roundMoney(subtotal + gstAmount);

      if (totalAmount <= 0) {
        throw new BadRequestException(
          'Debit note amount must be greater than zero',
        );
      }

      const debitNote = await tx.debitNote.create({
        data: {
          tenantId,
          sourceType: 'PURCHASE',
          purchaseId: purchase.id,
          supplierId: purchase.supplierId,
          date: noteDate,
          reason,
          subtotal,
          gstAmount,
          totalAmount,
          status: 'ISSUED',
          createdById: actor?.id || null,
          items: {
            create: lines.map((line) => ({
              invoiceItemId: null,
              purchaseItemId: line.purchaseItemId,
              productId: line.productId,
              description: line.description,
              qty: line.qty,
              rate: line.rate,
              gstRate: line.gstRate,
              taxableAmount: line.taxableAmount,
              gstAmount: line.gstAmount,
              amount: line.amount,
              meta: line.meta,
            })),
          },
        },
      });

      await this.reversePurchaseStock(
        tx,
        tenantId,
        debitNote.id,
        purchase.id,
        lines,
        noteDate,
      );

      await this.accountingService.postPurchaseDebitNoteJournal(
        tenantId,
        {
          debitNoteId: debitNote.id,
          referenceNo: debitNote.id,
          amount: totalAmount,
          gstAmount,
          date: noteDate,
        },
        tx,
      );

      return tx.debitNote.findFirst({
        where: { id: debitNote.id, tenantId },
        include: {
          purchase: {
            select: {
              id: true,
              invoiceNo: true,
              totalAmount: true,
              balanceDue: true,
            },
          },
          supplier: {
            select: {
              id: true,
              name: true,
            },
          },
          items: true,
        },
      });
    });
  }

  async settleDebitNote(tenantId: string, data: any, actor?: NoteActor) {
    const debitNoteId = this.normalizeRequiredId(
      data?.debit_note_id ?? data?.debitNoteId,
      'debit_note_id',
    );
    const settlementType = this.normalizeDebitSettlementType(
      data?.settlement_type ?? data?.settlementType,
    );

    return this.prisma.$transaction(async (tx) => {
      const debitNote = await tx.debitNote.findFirst({
        where: { id: debitNoteId, tenantId },
        include: {
          invoice: true,
          purchase: true,
          adjustments: true,
          supplierCredit: true,
        },
      });

      if (!debitNote) {
        throw new NotFoundException('Debit note not found');
      }

      if (debitNote.status !== 'ISSUED') {
        throw new BadRequestException(
          'Debit note is already settled/cancelled and locked from edits',
        );
      }

      const totalAmount = this.roundMoney(this.toNumber(debitNote.totalAmount));
      const requestedAdjustAmount = this.roundMoney(
        this.toNumber(data?.adjust_amount ?? data?.adjustAmount),
      );
      const requestedRefundAmount = this.roundMoney(
        this.toNumber(data?.refund_amount ?? data?.refundAmount),
      );

      const invoiceAllocations = this.parseInvoiceAllocations(
        data?.adjustments,
      );
      const purchaseAllocations = this.parsePurchaseAllocations(
        data?.adjustments,
      );

      let appliedAmount = 0;
      let pendingAmount = 0;

      if (debitNote.sourceType === 'SALES') {
        if (!debitNote.customerId) {
          throw new BadRequestException(
            'Sales-side debit note is missing customer context',
          );
        }

        if (
          !['ADD_TO_DUE', 'NEXT_INVOICE', 'PARTIAL'].includes(settlementType)
        ) {
          throw new BadRequestException(
            'Invalid settlement type for sales-side debit note',
          );
        }

        let targetAdjustAmount = 0;
        let allocations: InvoiceAllocation[] = [];

        if (settlementType === 'ADD_TO_DUE') {
          targetAdjustAmount = totalAmount;
          allocations =
            invoiceAllocations.length > 0
              ? invoiceAllocations
              : debitNote.invoiceId
                ? [{ invoiceId: debitNote.invoiceId, amount: totalAmount }]
                : [];
          if (allocations.length === 0) {
            throw new BadRequestException(
              'No invoice available for debit adjustment',
            );
          }
        }

        if (settlementType === 'PARTIAL') {
          targetAdjustAmount =
            invoiceAllocations.length > 0
              ? this.sumAmounts(invoiceAllocations)
              : requestedAdjustAmount;
          if (targetAdjustAmount <= 0 || targetAdjustAmount >= totalAmount) {
            throw new BadRequestException(
              'Partial settlement requires adjust_amount between 0 and debit note amount',
            );
          }
          allocations =
            invoiceAllocations.length > 0
              ? invoiceAllocations
              : debitNote.invoiceId
                ? [
                    {
                      invoiceId: debitNote.invoiceId,
                      amount: targetAdjustAmount,
                    },
                  ]
                : [];
          if (allocations.length === 0) {
            throw new BadRequestException(
              'No invoice available for partial adjustment',
            );
          }
        }

        if (settlementType === 'NEXT_INVOICE') {
          if (invoiceAllocations.length > 0) {
            targetAdjustAmount = this.sumAmounts(invoiceAllocations);
            if (targetAdjustAmount > totalAmount + 0.009) {
              throw new BadRequestException(
                'Adjust amount cannot exceed debit note amount',
              );
            }
            allocations = invoiceAllocations;
          } else {
            targetAdjustAmount = 0;
            allocations = [];
          }
        }

        if (allocations.length > 0) {
          const totalAllocated = this.sumAmounts(allocations);
          if (Math.abs(totalAllocated - targetAdjustAmount) > 0.009) {
            throw new BadRequestException(
              'Settlement amounts must sum correctly',
            );
          }

          await this.applySalesDebitAllocations(
            tx,
            tenantId,
            debitNote.customerId,
            debitNote.id,
            allocations,
          );
          appliedAmount = totalAllocated;
        }

        pendingAmount = this.roundMoney(
          Math.max(0, totalAmount - appliedAmount),
        );
      } else {
        if (!debitNote.supplierId) {
          throw new BadRequestException(
            'Purchase-side debit note is missing supplier context',
          );
        }

        if (
          ![
            'REDUCE_PAYABLE',
            'SUPPLIER_CREDIT',
            'ADD_TO_DUE',
            'NEXT_INVOICE',
            'PARTIAL',
          ].includes(settlementType)
        ) {
          throw new BadRequestException(
            'Invalid settlement type for purchase-side debit note',
          );
        }

        if (settlementType === 'ADD_TO_DUE') {
          const refundAmount =
            requestedRefundAmount > 0 ? requestedRefundAmount : totalAmount;
          if (Math.abs(refundAmount - totalAmount) > 0.009) {
            throw new BadRequestException(
              'Refund settlement must equal full debit note amount',
            );
          }

          const mode =
            String(data?.mode || data?.refund_mode || 'Bank').trim() || 'Bank';
          const refundDate =
            this.normalizeOptionalDate(data?.date) || new Date();
          const reference =
            String(data?.refund_reference || data?.reference || '').trim() ||
            null;

          await tx.refund.create({
            data: {
              debitNoteId: debitNote.id,
              amount: refundAmount,
              mode,
              reference,
              date: refundDate,
            },
          });

          appliedAmount = refundAmount;
          pendingAmount = 0;
        }

        if (
          settlementType === 'NEXT_INVOICE' ||
          settlementType === 'PARTIAL' ||
          settlementType === 'REDUCE_PAYABLE'
        ) {
          let targetAdjustAmount = 0;
          if (purchaseAllocations.length > 0) {
            targetAdjustAmount = this.sumAmounts(purchaseAllocations);
            if (targetAdjustAmount > totalAmount + 0.009) {
              throw new BadRequestException(
                'Adjust amount cannot exceed debit note amount',
              );
            }
          } else if (
            settlementType === 'REDUCE_PAYABLE' &&
            debitNote.purchaseId
          ) {
            targetAdjustAmount = totalAmount;
            purchaseAllocations.push({
              purchaseId: debitNote.purchaseId,
              amount: totalAmount,
            });
          } else if (settlementType === 'REDUCE_PAYABLE') {
            throw new BadRequestException(
              'No purchase available for debit adjustment',
            );
          } else {
            targetAdjustAmount = requestedAdjustAmount;
          }

          let targetRefundAmount = 0;
          if (settlementType === 'PARTIAL') {
            targetRefundAmount = requestedRefundAmount;
            if (targetAdjustAmount < 0 || targetRefundAmount < 0) {
              throw new BadRequestException(
                'Adjust/refund amounts cannot be negative',
              );
            }
            if (targetAdjustAmount + targetRefundAmount <= 0) {
              throw new BadRequestException(
                'Partial settlement requires a positive adjustment or refund amount',
              );
            }
            if (targetAdjustAmount + targetRefundAmount > totalAmount + 0.009) {
              throw new BadRequestException(
                'Partial settlement amount cannot exceed debit note total amount',
              );
            }
          } else if (settlementType === 'REDUCE_PAYABLE') {
            if (Math.abs(targetAdjustAmount - totalAmount) > 0.009) {
              throw new BadRequestException(
                'Settlement amounts must match debit note amount',
              );
            }
          } else {
            targetRefundAmount = requestedRefundAmount;
            if (targetRefundAmount > 0) {
              throw new BadRequestException(
                'NEXT_INVOICE settlement does not support refund amount',
              );
            }
          }

          if (
            targetAdjustAmount > 0 &&
            purchaseAllocations.length === 0 &&
            settlementType === 'PARTIAL' &&
            debitNote.purchaseId
          ) {
            purchaseAllocations.push({
              purchaseId: debitNote.purchaseId,
              amount: targetAdjustAmount,
            });
          }

          if (targetAdjustAmount > 0 && purchaseAllocations.length === 0) {
            throw new BadRequestException(
              'Provide purchase allocations for adjustment amount',
            );
          }

          if (purchaseAllocations.length > 0) {
            const totalAllocated = this.sumAmounts(purchaseAllocations);
            if (Math.abs(totalAllocated - targetAdjustAmount) > 0.009) {
              throw new BadRequestException(
                'Settlement amounts must sum correctly',
              );
            }
          }

          if (targetRefundAmount > 0) {
            const mode =
              String(data?.mode || data?.refund_mode || 'Bank').trim() ||
              'Bank';
            const refundDate =
              this.normalizeOptionalDate(data?.date ?? data?.refund_date) ||
              new Date();
            const reference =
              String(data?.refund_reference || data?.reference || '').trim() ||
              null;
            await tx.refund.create({
              data: {
                debitNoteId: debitNote.id,
                amount: targetRefundAmount,
                mode,
                reference,
                date: refundDate,
              },
            });
          }

          if (targetAdjustAmount > 0 && purchaseAllocations.length > 0) {
            await this.applyPurchaseDebitAllocations(
              tx,
              tenantId,
              debitNote.supplierId,
              debitNote.id,
              purchaseAllocations,
            );
          }

          appliedAmount = this.roundMoney(
            targetAdjustAmount + targetRefundAmount,
          );
          if (appliedAmount > totalAmount + 0.009) {
            throw new BadRequestException(
              'Settlement amount cannot exceed debit note total amount',
            );
          }
          pendingAmount = this.roundMoney(
            Math.max(0, totalAmount - appliedAmount),
          );

          if (
            pendingAmount > 0 &&
            (settlementType === 'NEXT_INVOICE' || settlementType === 'PARTIAL')
          ) {
            await tx.supplierCredit.create({
              data: {
                tenantId,
                supplierId: debitNote.supplierId,
                debitNoteId: debitNote.id,
                balanceAmount: pendingAmount,
              },
            });
          }
        }

        if (settlementType === 'SUPPLIER_CREDIT') {
          await tx.supplierCredit.create({
            data: {
              tenantId,
              supplierId: debitNote.supplierId,
              debitNoteId: debitNote.id,
              balanceAmount: totalAmount,
            },
          });

          appliedAmount = 0;
          pendingAmount = totalAmount;
        }
      }

      const mergedMetadata = {
        ...(debitNote.metadata && typeof debitNote.metadata === 'object'
          ? (debitNote.metadata as Record<string, unknown>)
          : {}),
        settlement: {
          appliedAmount,
          pendingAmount,
        },
      };

      const settled = await tx.debitNote.update({
        where: { id: debitNote.id },
        data: {
          settlementType: settlementType as any,
          status: 'SETTLED',
          settledAt: new Date(),
          approvedById: actor?.id || null,
          metadata: mergedMetadata as Prisma.InputJsonValue,
        },
      });

      return tx.debitNote.findFirst({
        where: { id: settled.id, tenantId },
        include: {
          invoice: {
            select: {
              id: true,
              number: true,
              grandTotal: true,
              balanceDue: true,
            },
          },
          purchase: {
            select: {
              id: true,
              invoiceNo: true,
              totalAmount: true,
              balanceDue: true,
            },
          },
          customer: {
            select: {
              id: true,
              name: true,
            },
          },
          supplier: {
            select: {
              id: true,
              name: true,
            },
          },
          items: true,
          adjustments: true,
          supplierCredit: true,
        },
      });
    });
  }
}
