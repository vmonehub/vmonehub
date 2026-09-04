import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../core/prisma/prisma.service';

@Injectable()
export class CustomersService {
  constructor(private prisma: PrismaService) {}

  private roundMoney(value: number) {
    if (!Number.isFinite(value)) return 0;
    return Math.round((value + Number.EPSILON) * 100) / 100;
  }

  private normalizeDiscountType(value: any): 'NONE' | 'PERCENT' | 'AMOUNT' {
    const normalized = String(value || '')
      .trim()
      .toUpperCase();
    if (normalized === 'PERCENT' || normalized === 'AMOUNT') return normalized;
    return 'NONE';
  }

  private normalizeDiscountValue(
    value: any,
    type: 'NONE' | 'PERCENT' | 'AMOUNT',
  ) {
    const parsed = Number(value);
    if (!Number.isFinite(parsed) || parsed <= 0) return 0;
    if (type === 'PERCENT') return Math.min(100, parsed);
    if (type === 'AMOUNT') return parsed;
    return 0;
  }

  private normalizeCustomerInput(input: any) {
    const toNullableString = (value: any) => {
      if (value === null || value === undefined) return null;
      let normalized = String(value).trim();
      // Basic HTML sanitization to prevent XSS
      normalized = normalized.replace(/</g, '&lt;').replace(/>/g, '&gt;');
      return normalized.length ? normalized : null;
    };

    const toNullableNumber = (value: any) => {
      if (value === null || value === undefined || value === '') return null;
      const parsed = Number(value);
      return Number.isFinite(parsed) ? parsed : null;
    };

    const toNullableInteger = (value: any) => {
      if (value === null || value === undefined || value === '') return null;
      const parsed = Number(value);
      return Number.isFinite(parsed) ? Math.max(0, Math.floor(parsed)) : null;
    };

    const toBoolean = (value: any, fallback = true) => {
      if (value === null || value === undefined || value === '')
        return fallback;
      if (typeof value === 'boolean') return value;
      const normalized = String(value).trim().toLowerCase();
      if (['1', 'true', 'yes', 'y', 'active'].includes(normalized)) return true;
      if (['0', 'false', 'no', 'n', 'inactive'].includes(normalized))
        return false;
      return fallback;
    };

    const defaultBillDiscountType = this.normalizeDiscountType(
      input?.defaultBillDiscountType,
    );
    const defaultBillDiscountValue = this.normalizeDiscountValue(
      input?.defaultBillDiscountValue,
      defaultBillDiscountType,
    );

    return {
      name: toNullableString(input?.name) || '',
      customerCode: toNullableString(input?.customerCode),
      phone: toNullableString(input?.phone),
      gstin: toNullableString(input?.gstin)?.toUpperCase() || null,
      pan: toNullableString(input?.pan)?.toUpperCase() || null,
      stateCode: toNullableString(input?.stateCode),
      stateName: toNullableString(input?.stateName),
      email: toNullableString(input?.email),
      billing: toNullableString(input?.billing),
      delivery: toNullableString(input?.delivery),
      creditLimit: toNullableNumber(input?.creditLimit),
      paymentDays: toNullableInteger(input?.paymentDays),
      defaultBillDiscountType:
        defaultBillDiscountValue > 0 ? defaultBillDiscountType : 'NONE',
      defaultBillDiscountValue:
        defaultBillDiscountValue > 0 ? defaultBillDiscountValue : 0,
      isActive: toBoolean(input?.isActive, true),
      contactPerson: toNullableString(input?.contactPerson),
      bankName: toNullableString(input?.bankName),
      accountNumber: toNullableString(input?.accountNumber),
      ifscCode: toNullableString(input?.ifscCode)?.toUpperCase() || null,
    };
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

  private async getExistingLookup(tenantId: string) {
    const customers = await this.prisma.customer.findMany({
      where: { tenantId },
      select: {
        id: true,
        name: true,
        phone: true,
        gstin: true,
        createdAt: true,
      },
    });

    // Sort by createdAt desc to pick most recent
    const sorted = customers.sort(
      (a, b) => b.createdAt.getTime() - a.createdAt.getTime(),
    );

    const nameMap = new Map<string, any>();
    const phoneMap = new Map<string, any>();
    const gstinMap = new Map<string, any>();

    for (const c of sorted) {
      const nName = this.normalizeName(c.name);
      if (nName && !nameMap.has(nName)) nameMap.set(nName, c);

      const nPhone = this.normalizePhone(c.phone);
      if (nPhone && !phoneMap.has(nPhone)) phoneMap.set(nPhone, c);

      const nGstin = String(c.gstin || '')
        .trim()
        .toUpperCase();
      if (nGstin && !gstinMap.has(nGstin)) gstinMap.set(nGstin, c);
    }

    return { nameMap, phoneMap, gstinMap };
  }

  private findInLookup(
    lookup: {
      nameMap: Map<string, any>;
      phoneMap: Map<string, any>;
      gstinMap: Map<string, any>;
    },
    data: { name?: string; phone?: string; gstin?: string },
  ) {
    const nGstin = String(data.gstin || '')
      .trim()
      .toUpperCase();
    if (nGstin && lookup.gstinMap.has(nGstin))
      return lookup.gstinMap.get(nGstin);

    const nPhone = this.normalizePhone(data.phone);
    if (nPhone && lookup.phoneMap.has(nPhone)) {
      const match = lookup.phoneMap.get(nPhone);
      if (data.name) {
        if (this.normalizeName(match.name) === this.normalizeName(data.name))
          return match;
      } else {
        return match;
      }
    }

    const nName = this.normalizeName(data.name);
    if (nName && lookup.nameMap.has(nName)) return lookup.nameMap.get(nName);

    return null;
  }

  async checkDuplicates(data: any, tenantId: string) {
    const lookup = await this.getExistingLookup(tenantId);
    const existing = this.findInLookup(lookup, {
      name: data?.name,
      phone: data?.phone,
      gstin: data?.gstin,
    });

    if (existing) {
      return {
        isDuplicate: true,
        existingCustomer: {
          id: existing.id,
          name: existing.name,
          phone: existing.phone,
          gstin: existing.gstin,
        },
        matchBy:
          String(data?.gstin || '')
            .trim()
            .toUpperCase() &&
          lookup.gstinMap.has(String(data.gstin).trim().toUpperCase())
            ? 'gstin'
            : this.normalizePhone(data?.phone) &&
                lookup.phoneMap.has(this.normalizePhone(data.phone))
              ? 'phone'
              : 'name',
      };
    }

    return { isDuplicate: false };
  }

  async create(data: any, tenantId: string) {
    const normalizedInput = this.normalizeCustomerInput(data);
    const lookup = await this.getExistingLookup(tenantId);
    const existing = this.findInLookup(lookup, {
      name: normalizedInput?.name || undefined,
      phone: normalizedInput?.phone || undefined,
    });

    if (existing) {
      return this.prisma.customer.update({
        where: { id: existing.id },
        data: normalizedInput,
      });
    }

    return this.prisma.customer.create({
      data: {
        ...normalizedInput,
        tenantId,
      },
    });
  }

  async createBulk(customersList: any[], tenantId: string) {
    let createdCount = 0;
    let reusedCount = 0;
    const results: any[] = [];
    const lookup = await this.getExistingLookup(tenantId);

    for (const customer of customersList) {
      const normalizedInput = this.normalizeCustomerInput(customer);
      const existing = this.findInLookup(lookup, {
        name: normalizedInput?.name || undefined,
        phone: normalizedInput?.phone || undefined,
      });

      if (existing) {
        const updated = await this.prisma.customer.update({
          where: { id: existing.id },
          data: normalizedInput,
        });
        reusedCount += 1;
        results.push(updated);
      } else {
        const created = await this.prisma.customer.create({
          data: {
            ...normalizedInput,
            tenantId,
          },
        });
        createdCount += 1;
        results.push(created);

        // Update in-memory lookup to prevent duplicates in same batch
        const nName = this.normalizeName(created.name);
        if (nName && !lookup.nameMap.has(nName))
          lookup.nameMap.set(nName, created);
        const nPhone = this.normalizePhone(created.phone);
        if (nPhone && !lookup.phoneMap.has(nPhone))
          lookup.phoneMap.set(nPhone, created);
      }
    }

    return {
      createdCount,
      reusedCount,
      totalProcessed: customersList.length,
      customers: results,
    };
  }
  async findOne(id: string, tenantId: string) {
    const customer = await this.prisma.customer.findFirst({
      where: { id, tenantId },
    });
    if (!customer) {
      throw new Error(`Customer with ID ${id} not found in this tenant`);
    }
    return customer;
  }
  async findAll(tenantId: string, search?: string) {
    const where: any = { tenantId };
    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { phone: { contains: search, mode: 'insensitive' } },
        { gstin: { contains: search, mode: 'insensitive' } },
      ];
    }
    const [customers, ledgerSums] = await Promise.all([
      this.prisma.customer.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        include: {
          invoices: {
            where: {
              status: { notIn: ['DRAFT', 'QUOTATION'] },
              balanceDue: { gt: 0 },
            },
            select: {
              balanceDue: true,
              dueDate: true,
              date: true,
            },
          },
          creditBalances: {
            where: {
              balanceAmount: { gt: 0 },
            },
            select: {
              balanceAmount: true,
            },
          },
        },
      }),
      this.prisma.customerLedger.groupBy({
        by: ['customerId', 'type'],
        where: { tenantId },
        _sum: {
          amount: true,
        },
      }),
    ]);

    const ledgerTotalsByCustomer = new Map<
      string,
      { totalDebit: number; totalCredit: number }
    >();

    for (const row of ledgerSums) {
      const customerId = String(row.customerId || '');
      if (!customerId) continue;
      const amount = Number(row._sum?.amount || 0);
      const existing = ledgerTotalsByCustomer.get(customerId) || {
        totalDebit: 0,
        totalCredit: 0,
      };
      if (String(row.type || '').toUpperCase() === 'DEBIT') {
        existing.totalDebit += amount;
      } else {
        existing.totalCredit += amount;
      }
      ledgerTotalsByCustomer.set(customerId, existing);
    }

    return customers.map((customer) => {
      const totalOutstanding = customer.invoices.reduce(
        (sum, invoice) => sum + Number(invoice.balanceDue || 0),
        0,
      );

      const totalCreditBalance = (customer as any).creditBalances.reduce(
        (sum: number, credit: any) =>
          sum + parseFloat(credit.balanceAmount.toString() || '0'),
        0,
      );
      const ledgerTotals = ledgerTotalsByCustomer.get(customer.id) || {
        totalDebit: 0,
        totalCredit: 0,
      };
      const ledgerAdvanceBalance = Math.max(
        0,
        ledgerTotals.totalCredit - ledgerTotals.totalDebit,
      );
      const totalUsableCredits = totalCreditBalance + ledgerAdvanceBalance;
      const totalAvailableCredit = Math.max(
        0,
        totalUsableCredits - totalOutstanding,
      );

      const dueDates = customer.invoices
        .map((invoice) => invoice.dueDate || invoice.date)
        .filter(Boolean);

      const nextDueDate =
        dueDates.length > 0
          ? dueDates.sort((a, b) => a.getTime() - b.getTime())[0]
          : null;

      return {
        ...customer,
        totalOutstanding: this.roundMoney(totalOutstanding),
        totalCreditBalance: this.roundMoney(totalCreditBalance),
        ledgerAdvanceBalance: this.roundMoney(ledgerAdvanceBalance),
        totalUsableCredits: this.roundMoney(totalUsableCredits),
        totalAvailableCredit: this.roundMoney(totalAvailableCredit),
        nextDueDate,
      };
    });
  }

  async update(id: string, data: any, tenantId: string) {
    const customer = await this.prisma.customer.findFirst({
      where: { id, tenantId },
    });
    if (!customer) throw new Error('Customer not found');

    const normalizedInput = this.normalizeCustomerInput(data);
    return this.prisma.customer.update({
      where: { id },
      data: normalizedInput,
    });
  }

  async delete(id: string, tenantId: string) {
    // Ensure the customer belongs to the tenant
    const customer = await this.prisma.customer.findFirst({
      where: { id, tenantId },
    });
    if (!customer) throw new Error('Customer not found');

    return this.prisma.customer.delete({
      where: { id },
    });
  }

  async deleteBulk(ids: string[], tenantId: string) {
    return this.prisma.customer.deleteMany({
      where: {
        id: { in: ids },
        tenantId,
      },
    });
  }

  async getCustomerInvoices(customerId: string, tenantId: string) {
    const customer = await this.prisma.customer.findFirst({
      where: { id: customerId, tenantId },
      select: { id: true, name: true, phone: true, email: true },
    });

    if (!customer) {
      console.warn(
        `[DEBUG] getCustomerInvoices: Customer not found. id=${customerId}, tenantId=${tenantId}`,
      );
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
        status: { notIn: ['DRAFT', 'QUOTATION'] },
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

    const totals = invoices.reduce(
      (acc, invoice) => {
        acc.totalInvoiced += Number(invoice.grandTotal || 0);
        acc.totalPaid += Number(invoice.amountPaid || 0);
        acc.totalDue += Number(invoice.balanceDue || 0);
        return acc;
      },
      { totalInvoiced: 0, totalPaid: 0, totalDue: 0 },
    );

    return {
      customer,
      invoices: invoices.map((invoice) => ({
        ...invoice,
        grandTotal: Number(invoice.grandTotal || 0),
        amountPaid: Number(invoice.amountPaid || 0),
        balanceDue: Number(invoice.balanceDue || 0),
      })),
      totals,
    };
  }

  async diagnoseCustomerName(tenantId: string, searchName: string) {
    const normalizedSearch = this.normalizeName(searchName);
    if (!normalizedSearch) return [];

    const customers = await this.prisma.customer.findMany({
      where: { tenantId },
      include: {
        invoices: {
          where: {
            status: { notIn: ['DRAFT', 'QUOTATION'] },
          },
          select: {
            id: true,
            number: true,
            balanceDue: true,
          },
        },
        ledgerEntries: {
          where: { type: 'CREDIT', refType: 'ADVANCE' },
          select: { id: true, amount: true, date: true, description: true },
        },
      },
    });

    return customers
      .filter((c) => this.normalizeName(c.name).includes(normalizedSearch))
      .map((c) => {
        const outstandingDue = c.invoices.reduce(
          (sum, inv) => sum + Number(inv.balanceDue || 0),
          0,
        );
        const advanceCredits = c.ledgerEntries.reduce(
          (sum, entry) => sum + Number(entry.amount || 0),
          0,
        );
        return {
          id: c.id,
          name: c.name,
          phone: c.phone,
          createdAt: c.createdAt,
          outstandingDue,
          advanceCredits,
          invoiceCount: c.invoices.length,
          advanceCount: c.ledgerEntries.length,
        };
      });
  }

  async mergeCustomers(params: {
    tenantId: string;
    sourceCustomerId: string;
    targetCustomerId: string;
    operatorUserId?: string | null;
  }) {
    if (params.sourceCustomerId === params.targetCustomerId) {
      throw new Error('Source and target customers must be different');
    }

    return this.prisma.$transaction(async (tx) => {
      const [source, target] = await Promise.all([
        tx.customer.findFirst({
          where: { id: params.sourceCustomerId, tenantId: params.tenantId },
        }),
        tx.customer.findFirst({
          where: { id: params.targetCustomerId, tenantId: params.tenantId },
        }),
      ]);

      if (!source) throw new Error('Source customer not found');
      if (!target) throw new Error('Target customer not found');

      const movedInvoices = await tx.invoice.updateMany({
        where: {
          tenantId: params.tenantId,
          customerId: params.sourceCustomerId,
        },
        data: { customerId: params.targetCustomerId },
      });

      const movedLedgerEntries = await tx.customerLedger.updateMany({
        where: {
          tenantId: params.tenantId,
          customerId: params.sourceCustomerId,
        },
        data: { customerId: params.targetCustomerId },
      });

      await tx.auditLog.create({
        data: {
          userId: params.operatorUserId || null,
          action: 'CUSTOMER_MERGE',
          entity: 'Customer',
          entityId: params.targetCustomerId,
          details: {
            tenantId: params.tenantId,
            sourceCustomerId: params.sourceCustomerId,
            targetCustomerId: params.targetCustomerId,
            sourceName: source.name,
            targetName: target.name,
            movedInvoices: movedInvoices.count,
            movedLedgerEntries: movedLedgerEntries.count,
            mergedAt: new Date().toISOString(),
          },
        },
      });

      await tx.customer.update({
        where: { id: params.sourceCustomerId },
        data: {
          name: `${source.name} [MERGED:${new Date().toISOString()} -> ${target.id}]`,
          phone: null,
          email: null,
        },
      });

      return {
        sourceCustomerId: params.sourceCustomerId,
        targetCustomerId: params.targetCustomerId,
        movedInvoices: movedInvoices.count,
        movedLedgerEntries: movedLedgerEntries.count,
      };
    });
  }

  async getBalance(customerId: string, tenantId: string) {
    const credits = await this.prisma.customerCredit.findMany({
      where: {
        tenantId,
        customerId,
        balanceAmount: { gt: 0 },
      },
      select: {
        balanceAmount: true,
      },
    });

    const totalCreditBalance = credits.reduce(
      (sum, credit) => sum + Number(credit.balanceAmount || 0),
      0,
    );

    return { totalCreditBalance };
  }
}
