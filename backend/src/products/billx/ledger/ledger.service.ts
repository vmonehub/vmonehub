import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../core/prisma/prisma.service';

@Injectable()
export class LedgerService {
  constructor(private prisma: PrismaService) {}

  private normalizeRefType(value: string) {
    const normalized = String(value || '')
      .trim()
      .toUpperCase();
    if (
      normalized === 'INVOICE' ||
      normalized === 'PAYMENT' ||
      normalized === 'ADVANCE' ||
      normalized === 'ADJUSTMENT' ||
      normalized === 'CREDIT_NOTE' ||
      normalized === 'DEBIT_NOTE' ||
      normalized === 'REFUND'
    ) {
      return normalized;
    }
    return 'ADJUSTMENT';
  }

  async addEntry(params: {
    tenantId: string;
    customerId: string;
    type: 'DEBIT' | 'CREDIT';
    refType:
      | 'INVOICE'
      | 'PAYMENT'
      | 'ADVANCE'
      | 'ADJUSTMENT'
      | 'CREDIT_NOTE'
      | 'DEBIT_NOTE'
      | 'REFUND';
    refId?: string;
    amount: number;
    description?: string;
    date?: Date;
  }) {
    return this.prisma.customerLedger.create({
      data: {
        tenantId: params.tenantId,
        customerId: params.customerId,
        type: params.type,
        refType: this.normalizeRefType(params.refType),
        refId: params.refId,
        amount: params.amount,
        description: params.description,
        date: params.date || new Date(),
      },
    });
  }

  async addEntryUsingTransaction(
    tx: any,
    params: {
      tenantId: string;
      customerId: string;
      type: 'DEBIT' | 'CREDIT';
      refType:
        | 'INVOICE'
        | 'PAYMENT'
        | 'ADVANCE'
        | 'ADJUSTMENT'
        | 'CREDIT_NOTE'
        | 'DEBIT_NOTE'
        | 'REFUND';
      refId?: string;
      amount: number;
      description?: string;
      date?: Date;
    },
  ) {
    return tx.customerLedger.create({
      data: {
        tenantId: params.tenantId,
        customerId: params.customerId,
        type: params.type,
        refType: this.normalizeRefType(params.refType),
        refId: params.refId,
        amount: params.amount,
        description: params.description,
        date: params.date || new Date(),
      },
    });
  }

  async getHistory(
    tenantId: string,
    customerId: string,
    filters: {
      startDate?: string;
      endDate?: string;
      type?: string;
    } = {},
  ) {
    const where: any = {
      tenantId,
      customerId,
    };

    if (filters.startDate || filters.endDate) {
      where.date = {};
      if (filters.startDate) where.date.gte = new Date(filters.startDate);
      if (filters.endDate) where.date.lte = new Date(filters.endDate);
    }

    if (filters.type) {
      where.type = filters.type;
    }

    const entries = await this.prisma.customerLedger.findMany({
      where,
      orderBy: { date: 'desc' },
    });

    // Calculate summary
    const summary = entries.reduce(
      (acc, curr) => {
        if (curr.type === 'DEBIT') acc.totalDebit += Number(curr.amount);
        else acc.totalCredit += Number(curr.amount);
        return acc;
      },
      { totalDebit: 0, totalCredit: 0 },
    );

    return {
      entries,
      summary: {
        ...summary,
        balance: summary.totalDebit - summary.totalCredit,
      },
    };
  }

  async closeInvoiceManually(
    tenantId: string,
    invoiceId: string,
    closingAmount: number,
    description: string,
  ) {
    const invoice = await this.prisma.invoice.findFirst({
      where: { id: invoiceId, tenantId },
      include: { customer: true },
    });

    if (!invoice) throw new Error('Invoice not found');
    if (!invoice.customerId) throw new Error('Invoice has no customer');

    // Update invoice
    await this.prisma.invoice.update({
      where: { id: invoiceId },
      data: {
        balanceDue: 0,
        paymentStatus: 'PAID',
      },
    });

    // Add ledger entry for the adjustment
    return this.addEntry({
      tenantId,
      customerId: invoice.customerId,
      type: 'CREDIT',
      refType: 'ADJUSTMENT',
      refId: invoiceId,
      amount: closingAmount,
      description: description || 'Manual invoice closure',
    });
  }

  async recordAdvance(
    tenantId: string,
    customerId: string,
    amount: number,
    paymentMode: string,
    description?: string,
  ) {
    return this.addEntry({
      tenantId,
      customerId,
      type: 'CREDIT',
      refType: 'ADVANCE',
      amount,
      description: `Advance Payment via ${paymentMode}${description ? ': ' + description : ''}`,
    });
  }
}
