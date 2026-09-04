import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AccountType, JournalSourceType, Prisma } from '@prisma/client';
import { PrismaService } from '../../../core/prisma/prisma.service';

type TxClient = Prisma.TransactionClient;
type DbClient = PrismaService | TxClient;

const DEFAULT_ACCOUNT_SEED: Array<{
  code: string;
  name: string;
  type: AccountType;
  category?: string;
  isBankAccount?: boolean;
  isCashAccount?: boolean;
  isSystem?: boolean;
}> = [
  {
    code: '1000',
    name: 'Cash In Hand',
    type: 'ASSET',
    category: 'Current Assets',
    isCashAccount: true,
    isSystem: true,
  },
  {
    code: '1010',
    name: 'Bank Account',
    type: 'ASSET',
    category: 'Current Assets',
    isBankAccount: true,
    isSystem: true,
  },
  {
    code: '1100',
    name: 'Accounts Receivable',
    type: 'ASSET',
    category: 'Current Assets',
    isSystem: true,
  },
  {
    code: '2000',
    name: 'Accounts Payable',
    type: 'LIABILITY',
    category: 'Current Liabilities',
    isSystem: true,
  },
  {
    code: '3000',
    name: 'Owner Equity',
    type: 'EQUITY',
    category: 'Equity',
    isSystem: true,
  },
  {
    code: '4000',
    name: 'Sales',
    type: 'INCOME',
    category: 'Operating Income',
    isSystem: true,
  },
  {
    code: '4010',
    name: 'Sales Returns',
    type: 'INCOME',
    category: 'Contra Income',
    isSystem: true,
  },
  {
    code: '5010',
    name: 'Purchase Returns',
    type: 'EXPENSE',
    category: 'Contra Expense',
    isSystem: true,
  },
  {
    code: '5000',
    name: 'Purchase Expense',
    type: 'EXPENSE',
    category: 'Cost Of Goods Sold',
    isSystem: true,
  },
  {
    code: '1150',
    name: 'Input GST',
    type: 'ASSET',
    category: 'Current Assets',
    isSystem: true,
  },
  {
    code: '2100',
    name: 'Output GST',
    type: 'LIABILITY',
    category: 'Current Liabilities',
    isSystem: true,
  },
  {
    code: '5100',
    name: 'Operating Expense',
    type: 'EXPENSE',
    category: 'Operating Expense',
    isSystem: true,
  },
];

@Injectable()
export class AccountingService {
  constructor(private readonly prisma: PrismaService) {}

  private getDb(tx?: TxClient): DbClient {
    return tx ?? this.prisma;
  }

  private toNumber(value: unknown): number {
    const parsed = Number(value || 0);
    if (!Number.isFinite(parsed)) return 0;
    return parsed;
  }

  private round2(value: number): number {
    return Math.round((value + Number.EPSILON) * 100) / 100;
  }

  private normalizeAccountType(value: unknown): AccountType {
    const normalized = String(value || '')
      .trim()
      .toUpperCase();
    if (
      normalized === 'ASSET' ||
      normalized === 'LIABILITY' ||
      normalized === 'EQUITY' ||
      normalized === 'INCOME' ||
      normalized === 'EXPENSE'
    ) {
      return normalized;
    }
    throw new BadRequestException('Invalid account type');
  }

  private normalizeSourceType(value: unknown): JournalSourceType {
    const normalized = String(value || '')
      .trim()
      .toUpperCase();

    if (
      normalized === 'INVOICE' ||
      normalized === 'PAYMENT' ||
      normalized === 'PURCHASE' ||
      normalized === 'EXPENSE' ||
      normalized === 'CREDIT_NOTE' ||
      normalized === 'DEBIT_NOTE' ||
      normalized === 'OPENING_BALANCE' ||
      normalized === 'ADJUSTMENT'
    ) {
      return normalized;
    }

    return 'MANUAL';
  }

  private normalizeDateRange(startDate?: string, endDate?: string) {
    const start = startDate ? new Date(startDate) : null;
    const end = endDate ? new Date(endDate) : null;
    if (end) {
      end.setHours(23, 59, 59, 999);
    }
    return { start, end };
  }

  private getSignedOpeningBalance(account: {
    openingBalance: unknown;
    openingBalanceType: string;
    type: AccountType;
  }) {
    const opening = this.round2(this.toNumber(account.openingBalance));
    if (opening <= 0) return 0;
    const side = String(account.openingBalanceType || 'DEBIT').toUpperCase();

    if (side === 'CREDIT') return this.round2(-opening);
    return opening;
  }

  private async generateVoucherNo(
    tenantId: string,
    date: Date,
    prefix: string,
    tx?: TxClient,
  ) {
    const db = this.getDb(tx);
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const monthPrefix = `${prefix}-${y}${m}`;

    const monthStart = new Date(date.getFullYear(), date.getMonth(), 1);
    const monthEnd = new Date(date.getFullYear(), date.getMonth() + 1, 0);
    monthEnd.setHours(23, 59, 59, 999);

    const count = await db.journalEntry.count({
      where: {
        tenantId,
        date: {
          gte: monthStart,
          lte: monthEnd,
        },
        voucherNo: {
          startsWith: monthPrefix,
        },
      },
    });

    const next = String(count + 1).padStart(5, '0');
    return `${monthPrefix}-${next}`;
  }

  async ensureDefaultAccounts(tenantId: string, tx?: TxClient) {
    const db = this.getDb(tx);
    await db.account.createMany({
      data: DEFAULT_ACCOUNT_SEED.map((seed) => ({
        tenantId,
        code: seed.code,
        name: seed.name,
        type: seed.type,
        category: seed.category,
        isBankAccount: Boolean(seed.isBankAccount),
        isCashAccount: Boolean(seed.isCashAccount),
        isSystem: seed.isSystem !== false,
      })),
      skipDuplicates: true,
    });
  }

  private async getSystemAccountMap(tenantId: string, tx?: TxClient) {
    await this.ensureDefaultAccounts(tenantId, tx);
    const db = this.getDb(tx);
    const rows = await db.account.findMany({
      where: {
        tenantId,
        code: {
          in: [
            '1000',
            '1010',
            '1100',
            '1150',
            '2000',
            '2100',
            '3000',
            '4000',
            '4010',
            '5000',
            '5010',
            '5100',
          ],
        },
      },
    });

    const map = new Map<string, (typeof rows)[number]>();
    rows.forEach((row) => map.set(row.code, row));
    return map;
  }

  async resolveCashOrBankAccount(
    tenantId: string,
    paymentMode: string,
    tx?: TxClient,
  ) {
    await this.ensureDefaultAccounts(tenantId, tx);
    const db = this.getDb(tx);
    const normalized = String(paymentMode || '')
      .trim()
      .toUpperCase();

    const preferredBank =
      normalized.includes('BANK') ||
      normalized.includes('UPI') ||
      normalized.includes('CARD') ||
      normalized.includes('ONLINE') ||
      normalized.includes('NET');

    const account = await db.account.findFirst({
      where: {
        tenantId,
        isActive: true,
        ...(preferredBank ? { isBankAccount: true } : { isCashAccount: true }),
      },
      orderBy: [{ isSystem: 'desc' }, { code: 'asc' }],
    });

    if (account) return account;

    const fallback = await db.account.findFirst({
      where: {
        tenantId,
        isActive: true,
        OR: [{ isBankAccount: true }, { isCashAccount: true }],
      },
      orderBy: [{ isSystem: 'desc' }, { code: 'asc' }],
    });

    if (!fallback) {
      throw new BadRequestException('No active cash/bank account configured');
    }

    return fallback;
  }

  async listChartOfAccounts(tenantId: string) {
    await this.ensureDefaultAccounts(tenantId);
    return this.prisma.account.findMany({
      where: { tenantId },
      orderBy: [{ type: 'asc' }, { code: 'asc' }, { name: 'asc' }],
    });
  }

  async createAccount(tenantId: string, payload: any) {
    const code = String(payload?.code || '')
      .trim()
      .toUpperCase();
    const name = String(payload?.name || '').trim();

    if (!code || !name) {
      throw new BadRequestException('Code and name are required');
    }

    return this.prisma.account.create({
      data: {
        tenantId,
        code,
        name,
        type: this.normalizeAccountType(payload?.type),
        category: payload?.category?.trim() || null,
        description: payload?.description?.trim() || null,
        openingBalance: this.round2(this.toNumber(payload?.openingBalance)),
        openingBalanceType:
          String(payload?.openingBalanceType || 'DEBIT').toUpperCase() ===
          'CREDIT'
            ? 'CREDIT'
            : 'DEBIT',
        isBankAccount: Boolean(payload?.isBankAccount),
        isCashAccount: Boolean(payload?.isCashAccount),
        isSystem: Boolean(payload?.isSystem),
        isActive: payload?.isActive !== false,
      },
    });
  }

  async updateAccount(tenantId: string, accountId: string, payload: any) {
    const existing = await this.prisma.account.findFirst({
      where: { id: accountId, tenantId },
    });
    if (!existing) {
      throw new NotFoundException('Account not found');
    }

    if (existing.isSystem && payload?.isSystem === false) {
      throw new BadRequestException('System account flag cannot be disabled');
    }

    return this.prisma.account.update({
      where: { id: accountId },
      data: {
        code:
          payload?.code !== undefined
            ? String(payload.code).trim().toUpperCase()
            : undefined,
        name:
          payload?.name !== undefined ? String(payload.name).trim() : undefined,
        type:
          payload?.type !== undefined
            ? this.normalizeAccountType(payload.type)
            : undefined,
        category:
          payload?.category !== undefined
            ? String(payload.category || '').trim() || null
            : undefined,
        description:
          payload?.description !== undefined
            ? String(payload.description || '').trim() || null
            : undefined,
        openingBalance:
          payload?.openingBalance !== undefined
            ? this.round2(this.toNumber(payload.openingBalance))
            : undefined,
        openingBalanceType:
          payload?.openingBalanceType !== undefined
            ? String(payload.openingBalanceType).trim().toUpperCase() ===
              'CREDIT'
              ? 'CREDIT'
              : 'DEBIT'
            : undefined,
        isBankAccount:
          payload?.isBankAccount !== undefined
            ? Boolean(payload.isBankAccount)
            : undefined,
        isCashAccount:
          payload?.isCashAccount !== undefined
            ? Boolean(payload.isCashAccount)
            : undefined,
        isActive:
          payload?.isActive !== undefined
            ? Boolean(payload.isActive)
            : undefined,
      },
    });
  }

  async deleteAccount(tenantId: string, accountId: string) {
    const account = await this.prisma.account.findFirst({
      where: { id: accountId, tenantId },
    });
    if (!account) {
      throw new NotFoundException('Account not found');
    }
    if (account.isSystem) {
      throw new BadRequestException('System account cannot be deleted');
    }

    const lineCount = await this.prisma.journalLine.count({
      where: { accountId },
    });
    if (lineCount > 0) {
      throw new BadRequestException(
        'Cannot delete account with posted journal transactions',
      );
    }

    await this.prisma.account.delete({ where: { id: accountId } });
    return { success: true };
  }

  private normalizeJournalLines(lines: any[]) {
    if (!Array.isArray(lines) || lines.length < 2) {
      throw new BadRequestException('At least two journal lines are required');
    }

    const normalized = lines.map((line) => {
      const accountId = String(line?.accountId || '').trim();
      const debit = this.round2(Math.max(0, this.toNumber(line?.debit)));
      const credit = this.round2(Math.max(0, this.toNumber(line?.credit)));

      if (!accountId) {
        throw new BadRequestException('Account is required for each line');
      }
      if (debit <= 0 && credit <= 0) {
        throw new BadRequestException(
          'Each line must have debit or credit value',
        );
      }
      if (debit > 0 && credit > 0) {
        throw new BadRequestException(
          'A line cannot have both debit and credit',
        );
      }

      return {
        accountId,
        debit,
        credit,
        description:
          line?.description !== undefined
            ? String(line.description || '').trim() || null
            : null,
      };
    });

    const totalDebit = this.round2(
      normalized.reduce((sum, row) => sum + row.debit, 0),
    );
    const totalCredit = this.round2(
      normalized.reduce((sum, row) => sum + row.credit, 0),
    );

    if (Math.abs(totalDebit - totalCredit) > 0.009) {
      throw new BadRequestException('Total debit and credit must be equal');
    }

    return { lines: normalized, totalDebit, totalCredit };
  }

  async createJournalEntry(
    tenantId: string,
    userId: string | undefined,
    payload: any,
    tx?: TxClient,
  ) {
    const db = this.getDb(tx);
    await this.ensureDefaultAccounts(tenantId, tx);

    const { lines, totalDebit, totalCredit } = this.normalizeJournalLines(
      payload?.lines,
    );

    const accountRows = await db.account.findMany({
      where: {
        tenantId,
        id: { in: lines.map((line) => line.accountId) },
        isActive: true,
      },
      select: { id: true },
    });

    const accountIdSet = new Set(accountRows.map((row) => row.id));
    if (accountIdSet.size !== lines.length) {
      throw new BadRequestException(
        'One or more accounts are invalid/inactive for this tenant',
      );
    }

    const journalDate = payload?.date ? new Date(payload.date) : new Date();
    if (Number.isNaN(journalDate.getTime())) {
      throw new BadRequestException('Invalid journal date');
    }

    const sourceType = this.normalizeSourceType(payload?.sourceType);
    const prefix = sourceType === 'MANUAL' ? 'JV' : 'SYS';
    const voucherNo =
      String(payload?.voucherNo || '').trim() ||
      (await this.generateVoucherNo(tenantId, journalDate, prefix, tx));

    const entry = await db.journalEntry.create({
      data: {
        tenantId,
        voucherNo,
        date: journalDate,
        sourceType,
        sourceId: payload?.sourceId ? String(payload.sourceId) : null,
        narration:
          payload?.narration !== undefined
            ? String(payload.narration || '').trim() || null
            : null,
        status: 'POSTED',
        createdById: userId || null,
        lines: {
          create: lines.map((line) => ({
            accountId: line.accountId,
            debit: line.debit,
            credit: line.credit,
            description: line.description,
          })),
        },
      },
      include: {
        lines: {
          include: {
            account: true,
          },
        },
      },
    });

    return {
      ...entry,
      totalDebit,
      totalCredit,
    };
  }

  async listJournalEntries(
    tenantId: string,
    filters: { startDate?: string; endDate?: string; sourceType?: string } = {},
  ) {
    await this.ensureDefaultAccounts(tenantId);
    const { start, end } = this.normalizeDateRange(
      filters.startDate,
      filters.endDate,
    );

    return this.prisma.journalEntry.findMany({
      where: {
        tenantId,
        ...(filters.sourceType
          ? { sourceType: this.normalizeSourceType(filters.sourceType) }
          : {}),
        ...(start || end
          ? {
              date: {
                ...(start ? { gte: start } : {}),
                ...(end ? { lte: end } : {}),
              },
            }
          : {}),
      },
      include: {
        lines: {
          include: {
            account: true,
          },
        },
      },
      orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
    });
  }

  async postInvoiceJournal(
    tenantId: string,
    invoice: { id: string; number: string; date: Date; grandTotal: unknown },
    tx?: TxClient,
  ) {
    const amount = this.round2(this.toNumber(invoice.grandTotal));
    if (amount <= 0) return null;

    const accounts = await this.getSystemAccountMap(tenantId, tx);
    const receivable = accounts.get('1100');
    const sales = accounts.get('4000');

    if (!receivable || !sales) {
      throw new BadRequestException(
        'System accounts are not configured properly',
      );
    }

    return this.createJournalEntry(
      tenantId,
      undefined,
      {
        date: invoice.date,
        sourceType: 'INVOICE',
        sourceId: invoice.id,
        narration: `Invoice ${invoice.number}`,
        lines: [
          {
            accountId: receivable.id,
            debit: amount,
            credit: 0,
          },
          {
            accountId: sales.id,
            debit: 0,
            credit: amount,
          },
        ],
      },
      tx,
    );
  }

  async postInvoicePaymentJournal(
    tenantId: string,
    payload: {
      invoiceId: string;
      invoiceNumber: string;
      paymentMode: string;
      amount: number;
      paidAt?: Date;
    },
    tx?: TxClient,
  ) {
    const amount = this.round2(this.toNumber(payload.amount));
    if (amount <= 0) return null;

    const accounts = await this.getSystemAccountMap(tenantId, tx);
    const receivable = accounts.get('1100');
    if (!receivable) {
      throw new BadRequestException('Accounts receivable account missing');
    }

    const cashOrBank = await this.resolveCashOrBankAccount(
      tenantId,
      payload.paymentMode,
      tx,
    );

    return this.createJournalEntry(
      tenantId,
      undefined,
      {
        date: payload.paidAt || new Date(),
        sourceType: 'PAYMENT',
        sourceId: payload.invoiceId,
        narration: `Payment for ${payload.invoiceNumber} (${payload.paymentMode})`,
        lines: [
          {
            accountId: cashOrBank.id,
            debit: amount,
            credit: 0,
          },
          {
            accountId: receivable.id,
            debit: 0,
            credit: amount,
          },
        ],
      },
      tx,
    );
  }

  async postInvoiceCancellationJournal(
    tenantId: string,
    payload: {
      invoiceId: string;
      invoiceNumber: string;
      amount: number;
      cancelledAt?: Date;
    },
    tx?: TxClient,
  ) {
    const amount = this.round2(this.toNumber(payload.amount));
    if (amount <= 0) return null;

    const accounts = await this.getSystemAccountMap(tenantId, tx);
    const receivable = accounts.get('1100');
    const sales = accounts.get('4000');

    if (!receivable || !sales) {
      throw new BadRequestException(
        'System accounts are not configured properly',
      );
    }

    return this.createJournalEntry(
      tenantId,
      undefined,
      {
        date: payload.cancelledAt || new Date(),
        sourceType: 'ADJUSTMENT',
        sourceId: payload.invoiceId,
        narration: `Cancellation of ${payload.invoiceNumber}`,
        lines: [
          {
            accountId: sales.id,
            debit: amount,
            credit: 0,
          },
          {
            accountId: receivable.id,
            debit: 0,
            credit: amount,
          },
        ],
      },
      tx,
    );
  }

  async postCreditNoteJournal(
    tenantId: string,
    payload: {
      creditNoteId: string;
      referenceNo?: string;
      amount: number;
      gstAmount?: number;
      date?: Date;
    },
    tx?: TxClient,
  ) {
    const amount = this.round2(this.toNumber(payload.amount));
    if (amount <= 0) return null;
    const gstAmount = this.round2(this.toNumber(payload.gstAmount));
    const taxableAmount = this.round2(Math.max(0, amount - gstAmount));

    const accounts = await this.getSystemAccountMap(tenantId, tx);
    const receivable = accounts.get('1100');
    const salesReturns = accounts.get('4010');
    const outputGst = accounts.get('2100');
    if (!receivable || !salesReturns) {
      throw new BadRequestException(
        'System accounts are not configured properly',
      );
    }
    if (gstAmount > 0 && !outputGst) {
      throw new BadRequestException('Output GST account missing');
    }

    const lines: Array<{
      accountId: string;
      debit: number;
      credit: number;
    }> = [
      {
        accountId: salesReturns.id,
        debit: taxableAmount,
        credit: 0,
      },
    ];
    if (gstAmount > 0 && outputGst) {
      lines.push({
        accountId: outputGst.id,
        debit: gstAmount,
        credit: 0,
      });
    }
    lines.push({
      accountId: receivable.id,
      debit: 0,
      credit: amount,
    });

    return this.createJournalEntry(
      tenantId,
      undefined,
      {
        date: payload.date || new Date(),
        sourceType: 'CREDIT_NOTE',
        sourceId: payload.creditNoteId,
        narration: `Credit note ${payload.referenceNo || payload.creditNoteId}`,
        lines,
      },
      tx,
    );
  }

  async postCreditNoteRefundJournal(
    tenantId: string,
    payload: {
      creditNoteId: string;
      referenceNo?: string;
      paymentMode: string;
      amount: number;
      date?: Date;
    },
    tx?: TxClient,
  ) {
    const amount = this.round2(this.toNumber(payload.amount));
    if (amount <= 0) return null;

    const accounts = await this.getSystemAccountMap(tenantId, tx);
    const receivable = accounts.get('1100');
    if (!receivable) {
      throw new BadRequestException('Accounts receivable account missing');
    }
    const cashOrBank = await this.resolveCashOrBankAccount(
      tenantId,
      payload.paymentMode,
      tx,
    );

    return this.createJournalEntry(
      tenantId,
      undefined,
      {
        date: payload.date || new Date(),
        sourceType: 'CREDIT_NOTE',
        sourceId: payload.creditNoteId,
        narration: `Credit note refund ${payload.referenceNo || payload.creditNoteId}`,
        lines: [
          {
            accountId: receivable.id,
            debit: amount,
            credit: 0,
          },
          {
            accountId: cashOrBank.id,
            debit: 0,
            credit: amount,
          },
        ],
      },
      tx,
    );
  }

  async postDebitNoteJournal(
    tenantId: string,
    payload: {
      debitNoteId: string;
      referenceNo?: string;
      amount: number;
      gstAmount?: number;
      date?: Date;
    },
    tx?: TxClient,
  ) {
    const amount = this.round2(this.toNumber(payload.amount));
    if (amount <= 0) return null;
    const gstAmount = this.round2(this.toNumber(payload.gstAmount));
    const taxableAmount = this.round2(Math.max(0, amount - gstAmount));

    const accounts = await this.getSystemAccountMap(tenantId, tx);
    const receivable = accounts.get('1100');
    const sales = accounts.get('4000');
    const outputGst = accounts.get('2100');
    if (!receivable || !sales) {
      throw new BadRequestException(
        'System accounts are not configured properly',
      );
    }
    if (gstAmount > 0 && !outputGst) {
      throw new BadRequestException('Output GST account missing');
    }

    const lines: Array<{
      accountId: string;
      debit: number;
      credit: number;
    }> = [
      {
        accountId: receivable.id,
        debit: amount,
        credit: 0,
      },
      {
        accountId: sales.id,
        debit: 0,
        credit: taxableAmount,
      },
    ];
    if (gstAmount > 0 && outputGst) {
      lines.push({
        accountId: outputGst.id,
        debit: 0,
        credit: gstAmount,
      });
    }

    return this.createJournalEntry(
      tenantId,
      undefined,
      {
        date: payload.date || new Date(),
        sourceType: 'DEBIT_NOTE',
        sourceId: payload.debitNoteId,
        narration: `Debit note ${payload.referenceNo || payload.debitNoteId}`,
        lines,
      },
      tx,
    );
  }

  async postPurchaseDebitNoteJournal(
    tenantId: string,
    payload: {
      debitNoteId: string;
      referenceNo?: string;
      amount: number;
      gstAmount?: number;
      date?: Date;
    },
    tx?: TxClient,
  ) {
    const amount = this.round2(this.toNumber(payload.amount));
    if (amount <= 0) return null;
    const gstAmount = this.round2(this.toNumber(payload.gstAmount));
    const taxableAmount = this.round2(Math.max(0, amount - gstAmount));

    const accounts = await this.getSystemAccountMap(tenantId, tx);
    const payable = accounts.get('2000');
    const purchaseReturns = accounts.get('5010') || accounts.get('5000');
    const inputGst = accounts.get('1150');
    if (!payable || !purchaseReturns) {
      throw new BadRequestException(
        'System accounts are not configured properly',
      );
    }
    if (gstAmount > 0 && !inputGst) {
      throw new BadRequestException('Input GST account missing');
    }

    const lines: Array<{
      accountId: string;
      debit: number;
      credit: number;
    }> = [
      {
        accountId: payable.id,
        debit: amount,
        credit: 0,
      },
      {
        accountId: purchaseReturns.id,
        debit: 0,
        credit: taxableAmount,
      },
    ];
    if (gstAmount > 0 && inputGst) {
      lines.push({
        accountId: inputGst.id,
        debit: 0,
        credit: gstAmount,
      });
    }

    return this.createJournalEntry(
      tenantId,
      undefined,
      {
        date: payload.date || new Date(),
        sourceType: 'DEBIT_NOTE',
        sourceId: payload.debitNoteId,
        narration: `Purchase debit note ${payload.referenceNo || payload.debitNoteId}`,
        lines,
      },
      tx,
    );
  }

  private async computeAccountBalances(
    tenantId: string,
    options?: {
      endDate?: Date | null;
      startDate?: Date | null;
    },
  ) {
    await this.ensureDefaultAccounts(tenantId);

    const accounts = await this.prisma.account.findMany({
      where: { tenantId, isActive: true },
      orderBy: [{ type: 'asc' }, { code: 'asc' }],
    });

    const lines = await this.prisma.journalLine.findMany({
      where: {
        account: {
          tenantId,
        },
        journalEntry: {
          status: 'POSTED',
          ...(options?.endDate
            ? {
                date: { lte: options.endDate },
              }
            : {}),
        },
      },
      include: {
        journalEntry: {
          select: {
            date: true,
            voucherNo: true,
            sourceType: true,
            sourceId: true,
            narration: true,
          },
        },
      },
      orderBy: [{ journalEntry: { date: 'asc' } }, { createdAt: 'asc' }],
    });

    const totalsByAccount = new Map<
      string,
      {
        debit: number;
        credit: number;
        beforeStartDebit: number;
        beforeStartCredit: number;
      }
    >();

    lines.forEach((line) => {
      const bucket = totalsByAccount.get(line.accountId) || {
        debit: 0,
        credit: 0,
        beforeStartDebit: 0,
        beforeStartCredit: 0,
      };

      const debit = this.round2(this.toNumber(line.debit));
      const credit = this.round2(this.toNumber(line.credit));
      const lineDate = new Date(line.journalEntry.date);

      if (options?.startDate && lineDate < options.startDate) {
        bucket.beforeStartDebit += debit;
        bucket.beforeStartCredit += credit;
      } else {
        bucket.debit += debit;
        bucket.credit += credit;
      }

      totalsByAccount.set(line.accountId, bucket);
    });

    const rows = accounts.map((account) => {
      const bucket = totalsByAccount.get(account.id) || {
        debit: 0,
        credit: 0,
        beforeStartDebit: 0,
        beforeStartCredit: 0,
      };
      const openingSigned = this.getSignedOpeningBalance(account);
      const beforeStartSigned = this.round2(
        openingSigned + bucket.beforeStartDebit - bucket.beforeStartCredit,
      );
      const periodSigned = this.round2(bucket.debit - bucket.credit);
      const closingSigned = this.round2(beforeStartSigned + periodSigned);

      return {
        account,
        openingSigned,
        beforeStartSigned,
        periodDebit: this.round2(bucket.debit),
        periodCredit: this.round2(bucket.credit),
        periodSigned,
        closingSigned,
      };
    });

    return { rows, lines };
  }

  async getGeneralLedger(
    tenantId: string,
    accountId: string,
    startDate?: string,
    endDate?: string,
  ) {
    const account = await this.prisma.account.findFirst({
      where: { id: accountId, tenantId },
    });
    if (!account) {
      throw new NotFoundException('Account not found');
    }

    const { start, end } = this.normalizeDateRange(startDate, endDate);
    const { rows, lines } = await this.computeAccountBalances(tenantId, {
      startDate: start,
      endDate: end,
    });

    const summary = rows.find((row) => row.account.id === accountId);
    if (!summary) {
      throw new NotFoundException('Account summary not found');
    }

    const ledgerRows = lines
      .filter((line) => line.accountId === accountId)
      .filter((line) => {
        const dt = new Date(line.journalEntry.date);
        if (start && dt < start) return false;
        if (end && dt > end) return false;
        return true;
      });

    let running = this.round2(summary.beforeStartSigned);
    const entries = ledgerRows.map((line) => {
      const debit = this.round2(this.toNumber(line.debit));
      const credit = this.round2(this.toNumber(line.credit));
      running = this.round2(running + debit - credit);

      return {
        id: line.id,
        date: line.journalEntry.date,
        voucherNo: line.journalEntry.voucherNo,
        sourceType: line.journalEntry.sourceType,
        sourceId: line.journalEntry.sourceId,
        narration: line.journalEntry.narration,
        lineDescription: line.description,
        debit,
        credit,
        runningBalance: running,
      };
    });

    return {
      account,
      openingBalance: summary.beforeStartSigned,
      totalDebit: summary.periodDebit,
      totalCredit: summary.periodCredit,
      closingBalance: summary.closingSigned,
      entries,
    };
  }

  async getTrialBalance(tenantId: string, endDate?: string) {
    const end = endDate ? new Date(endDate) : null;
    if (end) end.setHours(23, 59, 59, 999);

    const { rows } = await this.computeAccountBalances(tenantId, {
      endDate: end,
    });

    const data = rows.map((row) => {
      const closing = this.round2(row.closingSigned);
      return {
        accountId: row.account.id,
        code: row.account.code,
        name: row.account.name,
        type: row.account.type,
        debit: closing >= 0 ? closing : 0,
        credit: closing < 0 ? Math.abs(closing) : 0,
      };
    });

    const totalDebit = this.round2(
      data.reduce((sum, row) => sum + this.toNumber(row.debit), 0),
    );
    const totalCredit = this.round2(
      data.reduce((sum, row) => sum + this.toNumber(row.credit), 0),
    );

    return {
      rows: data,
      totalDebit,
      totalCredit,
      isBalanced: Math.abs(totalDebit - totalCredit) <= 0.009,
    };
  }

  async getProfitAndLoss(
    tenantId: string,
    startDate?: string,
    endDate?: string,
  ) {
    const { start, end } = this.normalizeDateRange(startDate, endDate);

    const lines = await this.prisma.journalLine.findMany({
      where: {
        account: {
          tenantId,
          type: { in: ['INCOME', 'EXPENSE'] },
        },
        journalEntry: {
          status: 'POSTED',
          ...(start || end
            ? {
                date: {
                  ...(start ? { gte: start } : {}),
                  ...(end ? { lte: end } : {}),
                },
              }
            : {}),
        },
      },
      include: {
        account: true,
      },
    });

    const byAccount = new Map<
      string,
      {
        accountId: string;
        code: string;
        name: string;
        type: AccountType;
        amount: number;
      }
    >();

    lines.forEach((line) => {
      const existing = byAccount.get(line.accountId) || {
        accountId: line.accountId,
        code: line.account.code,
        name: line.account.name,
        type: line.account.type,
        amount: 0,
      };

      if (line.account.type === 'INCOME') {
        existing.amount +=
          this.toNumber(line.credit) - this.toNumber(line.debit);
      } else {
        existing.amount +=
          this.toNumber(line.debit) - this.toNumber(line.credit);
      }

      byAccount.set(line.accountId, existing);
    });

    const incomeRows = Array.from(byAccount.values())
      .filter((row) => row.type === 'INCOME')
      .map((row) => ({ ...row, amount: this.round2(row.amount) }));
    const expenseRows = Array.from(byAccount.values())
      .filter((row) => row.type === 'EXPENSE')
      .map((row) => ({ ...row, amount: this.round2(row.amount) }));

    const totalIncome = this.round2(
      incomeRows.reduce((sum, row) => sum + this.toNumber(row.amount), 0),
    );
    const totalExpenses = this.round2(
      expenseRows.reduce((sum, row) => sum + this.toNumber(row.amount), 0),
    );
    const netProfit = this.round2(totalIncome - totalExpenses);

    return {
      income: incomeRows,
      expenses: expenseRows,
      totalIncome,
      totalExpenses,
      netProfit,
      netMarginPercent:
        totalIncome > 0 ? this.round2((netProfit / totalIncome) * 100) : 0,
    };
  }

  async getBalanceSheet(tenantId: string, endDate?: string) {
    const end = endDate ? new Date(endDate) : null;
    if (end) end.setHours(23, 59, 59, 999);

    const { rows } = await this.computeAccountBalances(tenantId, {
      endDate: end,
    });

    const assets: Array<{ code: string; name: string; amount: number }> = [];
    const liabilities: Array<{ code: string; name: string; amount: number }> =
      [];
    const equity: Array<{ code: string; name: string; amount: number }> = [];

    let incomeBalance = 0;
    let expenseBalance = 0;

    rows.forEach((row) => {
      const signed = this.round2(row.closingSigned);
      if (row.account.type === 'ASSET') {
        assets.push({
          code: row.account.code,
          name: row.account.name,
          amount: signed,
        });
      } else if (row.account.type === 'LIABILITY') {
        liabilities.push({
          code: row.account.code,
          name: row.account.name,
          amount: this.round2(-signed),
        });
      } else if (row.account.type === 'EQUITY') {
        equity.push({
          code: row.account.code,
          name: row.account.name,
          amount: this.round2(-signed),
        });
      } else if (row.account.type === 'INCOME') {
        incomeBalance += this.round2(-signed);
      } else if (row.account.type === 'EXPENSE') {
        expenseBalance += this.round2(signed);
      }
    });

    const currentProfit = this.round2(incomeBalance - expenseBalance);
    if (currentProfit !== 0) {
      equity.push({
        code: 'CURR-PNL',
        name: 'Current Period Earnings',
        amount: currentProfit,
      });
    }

    const totalAssets = this.round2(
      assets.reduce((sum, row) => sum + this.toNumber(row.amount), 0),
    );
    const totalLiabilities = this.round2(
      liabilities.reduce((sum, row) => sum + this.toNumber(row.amount), 0),
    );
    const totalEquity = this.round2(
      equity.reduce((sum, row) => sum + this.toNumber(row.amount), 0),
    );

    return {
      assets,
      liabilities,
      equity,
      totalAssets,
      totalLiabilities,
      totalEquity,
      liabilitiesPlusEquity: this.round2(totalLiabilities + totalEquity),
      balanceGap: this.round2(totalAssets - (totalLiabilities + totalEquity)),
    };
  }

  async getCashFlow(tenantId: string, startDate?: string, endDate?: string) {
    await this.ensureDefaultAccounts(tenantId);
    const { start, end } = this.normalizeDateRange(startDate, endDate);

    const cashAccounts = await this.prisma.account.findMany({
      where: {
        tenantId,
        isActive: true,
        OR: [{ isCashAccount: true }, { isBankAccount: true }],
      },
      select: {
        id: true,
        code: true,
        name: true,
      },
      orderBy: [{ code: 'asc' }],
    });

    if (cashAccounts.length === 0) {
      return {
        byAccount: [],
        totalInflow: 0,
        totalOutflow: 0,
        netCashFlow: 0,
      };
    }

    const accountIdSet = new Set(cashAccounts.map((row) => row.id));

    const lines = await this.prisma.journalLine.findMany({
      where: {
        accountId: { in: cashAccounts.map((row) => row.id) },
        journalEntry: {
          status: 'POSTED',
          ...(start || end
            ? {
                date: {
                  ...(start ? { gte: start } : {}),
                  ...(end ? { lte: end } : {}),
                },
              }
            : {}),
        },
      },
    });

    const byAccountMap = new Map<
      string,
      {
        accountId: string;
        code: string;
        name: string;
        inflow: number;
        outflow: number;
        net: number;
      }
    >();

    cashAccounts.forEach((account) => {
      byAccountMap.set(account.id, {
        accountId: account.id,
        code: account.code,
        name: account.name,
        inflow: 0,
        outflow: 0,
        net: 0,
      });
    });

    lines.forEach((line) => {
      if (!accountIdSet.has(line.accountId)) return;
      const bucket = byAccountMap.get(line.accountId);
      if (!bucket) return;

      const debit = this.round2(this.toNumber(line.debit));
      const credit = this.round2(this.toNumber(line.credit));
      bucket.inflow = this.round2(bucket.inflow + debit);
      bucket.outflow = this.round2(bucket.outflow + credit);
      bucket.net = this.round2(bucket.net + debit - credit);
    });

    const byAccount = Array.from(byAccountMap.values());
    const totalInflow = this.round2(
      byAccount.reduce((sum, row) => sum + row.inflow, 0),
    );
    const totalOutflow = this.round2(
      byAccount.reduce((sum, row) => sum + row.outflow, 0),
    );
    const netCashFlow = this.round2(totalInflow - totalOutflow);

    return {
      byAccount,
      totalInflow,
      totalOutflow,
      netCashFlow,
    };
  }

  async importBankStatement(tenantId: string, payload: any) {
    const accountId = String(payload?.accountId || '').trim();
    const rows = Array.isArray(payload?.rows) ? payload.rows : [];
    if (!accountId || rows.length === 0) {
      throw new BadRequestException('accountId and rows are required');
    }

    const account = await this.prisma.account.findFirst({
      where: {
        id: accountId,
        tenantId,
        isActive: true,
      },
    });

    if (!account) {
      throw new NotFoundException('Bank/Cash account not found');
    }

    if (!account.isBankAccount && !account.isCashAccount) {
      throw new BadRequestException(
        'Selected account is not a bank/cash account',
      );
    }

    const data = rows.map((row: any, index: number) => {
      const txnDate = new Date(
        row?.txnDate || row?.date || row?.valueDate || '',
      );
      if (Number.isNaN(txnDate.getTime())) {
        throw new BadRequestException(`Invalid txnDate at row ${index + 1}`);
      }

      const amount = this.round2(Math.abs(this.toNumber(row?.amount)));
      if (amount <= 0) {
        throw new BadRequestException(`Invalid amount at row ${index + 1}`);
      }

      const directionRaw = String(row?.direction || '')
        .trim()
        .toUpperCase();
      const direction =
        directionRaw === 'CREDIT' || directionRaw === 'CR'
          ? 'CREDIT'
          : directionRaw === 'DEBIT' || directionRaw === 'DR'
            ? 'DEBIT'
            : this.toNumber(row?.amount) < 0
              ? 'CREDIT'
              : 'DEBIT';

      return {
        tenantId,
        accountId,
        txnDate,
        direction,
        amount,
        reference:
          row?.reference !== undefined
            ? String(row.reference || '').trim() || null
            : null,
        narration:
          row?.narration !== undefined
            ? String(row.narration || '').trim() || null
            : null,
      };
    });

    const created = await this.prisma.$transaction(async (tx) => {
      const result = await tx.bankStatementEntry.createMany({
        data,
      });
      return result.count;
    });

    return { imported: created };
  }

  async listBankStatements(
    tenantId: string,
    filters: {
      accountId?: string;
      startDate?: string;
      endDate?: string;
      unreconciledOnly?: boolean;
    } = {},
  ) {
    const { start, end } = this.normalizeDateRange(
      filters.startDate,
      filters.endDate,
    );

    return this.prisma.bankStatementEntry.findMany({
      where: {
        tenantId,
        ...(filters.accountId ? { accountId: filters.accountId } : {}),
        ...(start || end
          ? {
              txnDate: {
                ...(start ? { gte: start } : {}),
                ...(end ? { lte: end } : {}),
              },
            }
          : {}),
        ...(filters.unreconciledOnly ? { matchedJournalLineId: null } : {}),
      },
      include: {
        account: true,
        matchedJournalLine: {
          include: {
            journalEntry: true,
          },
        },
      },
      orderBy: [{ txnDate: 'desc' }, { createdAt: 'desc' }],
    });
  }

  async reconcileBankStatement(
    tenantId: string,
    statementId: string,
    journalLineId?: string,
  ) {
    const statement = await this.prisma.bankStatementEntry.findFirst({
      where: { id: statementId, tenantId },
    });

    if (!statement) {
      throw new NotFoundException('Statement entry not found');
    }

    let matchedLineId = journalLineId;

    if (!matchedLineId) {
      const candidates = await this.prisma.journalLine.findMany({
        where: {
          accountId: statement.accountId,
          journalEntry: {
            tenantId,
            status: 'POSTED',
            date: {
              gte: new Date(
                statement.txnDate.getTime() - 5 * 24 * 60 * 60 * 1000,
              ),
              lte: new Date(
                statement.txnDate.getTime() + 5 * 24 * 60 * 60 * 1000,
              ),
            },
          },
          ...(statement.direction === 'DEBIT'
            ? {
                debit: statement.amount,
              }
            : {
                credit: statement.amount,
              }),
        },
        select: { id: true },
        take: 1,
      });
      matchedLineId = candidates[0]?.id;
    }

    if (!matchedLineId) {
      throw new BadRequestException(
        'No matching journal line found for reconcile',
      );
    }

    const line = await this.prisma.journalLine.findFirst({
      where: {
        id: matchedLineId,
        accountId: statement.accountId,
        journalEntry: {
          tenantId,
          status: 'POSTED',
        },
      },
    });

    if (!line) {
      throw new BadRequestException('Invalid journal line for reconcile');
    }

    return this.prisma.bankStatementEntry.update({
      where: { id: statement.id },
      data: {
        matchedJournalLineId: line.id,
        reconciledAt: new Date(),
      },
      include: {
        account: true,
        matchedJournalLine: {
          include: {
            journalEntry: true,
          },
        },
      },
    });
  }

  async unreconcileBankStatement(tenantId: string, statementId: string) {
    const statement = await this.prisma.bankStatementEntry.findFirst({
      where: { id: statementId, tenantId },
      select: { id: true },
    });

    if (!statement) {
      throw new NotFoundException('Statement entry not found');
    }

    return this.prisma.bankStatementEntry.update({
      where: { id: statement.id },
      data: {
        matchedJournalLineId: null,
        reconciledAt: null,
      },
    });
  }

  async getBankReconciliation(
    tenantId: string,
    accountId: string,
    startDate?: string,
    endDate?: string,
  ) {
    const account = await this.prisma.account.findFirst({
      where: { id: accountId, tenantId },
    });
    if (!account) {
      throw new NotFoundException('Account not found');
    }

    const { start, end } = this.normalizeDateRange(startDate, endDate);

    const statements = await this.prisma.bankStatementEntry.findMany({
      where: {
        tenantId,
        accountId,
        ...(start || end
          ? {
              txnDate: {
                ...(start ? { gte: start } : {}),
                ...(end ? { lte: end } : {}),
              },
            }
          : {}),
      },
      orderBy: [{ txnDate: 'asc' }],
    });

    const journalLines = await this.prisma.journalLine.findMany({
      where: {
        accountId,
        journalEntry: {
          tenantId,
          status: 'POSTED',
          ...(start || end
            ? {
                date: {
                  ...(start ? { gte: start } : {}),
                  ...(end ? { lte: end } : {}),
                },
              }
            : {}),
        },
      },
    });

    const statementDebit = this.round2(
      statements
        .filter((row) => row.direction === 'DEBIT')
        .reduce((sum, row) => sum + this.toNumber(row.amount), 0),
    );
    const statementCredit = this.round2(
      statements
        .filter((row) => row.direction === 'CREDIT')
        .reduce((sum, row) => sum + this.toNumber(row.amount), 0),
    );

    const booksDebit = this.round2(
      journalLines.reduce((sum, row) => sum + this.toNumber(row.debit), 0),
    );
    const booksCredit = this.round2(
      journalLines.reduce((sum, row) => sum + this.toNumber(row.credit), 0),
    );

    const unreconciledStatements = statements.filter(
      (row) => !row.matchedJournalLineId,
    );

    return {
      account,
      statement: {
        debit: statementDebit,
        credit: statementCredit,
        net: this.round2(statementDebit - statementCredit),
      },
      books: {
        debit: booksDebit,
        credit: booksCredit,
        net: this.round2(booksDebit - booksCredit),
      },
      unreconciledCount: unreconciledStatements.length,
      unreconciledAmount: this.round2(
        unreconciledStatements.reduce((sum, row) => {
          const sign = row.direction === 'DEBIT' ? 1 : -1;
          return sum + sign * this.toNumber(row.amount);
        }, 0),
      ),
      difference: this.round2(
        statementDebit - statementCredit - (booksDebit - booksCredit),
      ),
      unreconciledEntries: unreconciledStatements,
    };
  }
}
