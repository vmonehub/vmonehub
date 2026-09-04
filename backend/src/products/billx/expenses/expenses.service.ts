import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../core/prisma/prisma.service';

@Injectable()
export class ExpensesService {
  constructor(private prisma: PrismaService) {}

  private normalizeCategory(value: any) {
    return String(value || '')
      .trim()
      .replace(/\s+/g, ' ');
  }

  private toPositiveInt(value: any, fallback: number, max = 100) {
    const parsed = Number.parseInt(String(value ?? ''), 10);
    if (!Number.isFinite(parsed) || parsed < 1) return fallback;
    return Math.min(parsed, max);
  }

  private isTruthy(value: any) {
    return ['1', 'true', 'yes'].includes(String(value ?? '').toLowerCase());
  }

  private buildWhere(
    tenantId: string,
    filters: any = {},
  ): Prisma.ExpenseWhereInput {
    const category = this.normalizeCategory(filters?.category);
    const search = String(filters?.search || '').trim();
    const paymentMode = String(filters?.paymentMode || '').trim();
    const type = String(filters?.type || '').trim();
    const supplierId = String(filters?.supplierId || '').trim();
    const startDate = String(filters?.startDate || '').trim();
    const endDate = String(filters?.endDate || '').trim();

    const where: Prisma.ExpenseWhereInput = {
      tenantId,
      ...(type && { type: type as any }),
      ...(supplierId && { supplierId }),
      ...(category && { category }),
      ...(paymentMode && { paymentMode }),
    };

    const date: Prisma.DateTimeFilter = {};
    if (startDate) {
      const parsedStart = new Date(startDate);
      if (!Number.isNaN(parsedStart.getTime())) {
        date.gte = parsedStart;
      }
    }
    if (endDate) {
      const parsedEnd = new Date(endDate);
      if (!Number.isNaN(parsedEnd.getTime())) {
        parsedEnd.setHours(23, 59, 59, 999);
        date.lte = parsedEnd;
      }
    }
    if (date.gte || date.lte) {
      where.date = date;
    }

    if (search) {
      where.OR = [
        {
          category: {
            contains: search,
            mode: 'insensitive',
          },
        },
        {
          description: {
            contains: search,
            mode: 'insensitive',
          },
        },
        {
          referenceNo: {
            contains: search,
            mode: 'insensitive',
          },
        },
        {
          paymentMode: {
            contains: search,
            mode: 'insensitive',
          },
        },
        {
          supplier: {
            is: {
              name: {
                contains: search,
                mode: 'insensitive',
              },
            },
          },
        },
      ];
    }

    return where;
  }

  private async ensureTenantExpenseMaster(
    tenantId: string,
    category: string,
    description?: string | null,
  ) {
    const normalizedCategory = this.normalizeCategory(category);
    if (!normalizedCategory) return;

    const existing = await this.prisma.tenantExpenseMaster.findFirst({
      where: { tenantId, category: normalizedCategory },
    });

    if (!existing) {
      await this.prisma.tenantExpenseMaster.create({
        data: {
          tenantId,
          category: normalizedCategory,
          description: description ? String(description).trim() : null,
        },
      });
      return;
    }

    if (!existing.description && description) {
      await this.prisma.tenantExpenseMaster.update({
        where: { id: existing.id },
        data: { description: String(description).trim() || null },
      });
    }
  }

  async create(data: any, tenantId: string) {
    const { supplierId, date, amount, gstAmount, ...rest } = data;
    const normalizedCategory = this.normalizeCategory(rest?.category);
    if (!normalizedCategory) {
      throw new BadRequestException('Category is required');
    }

    await this.ensureTenantExpenseMaster(
      tenantId,
      normalizedCategory,
      rest?.description,
    );

    return this.prisma.expense.create({
      data: {
        ...rest,
        category: normalizedCategory,
        amount: Number(amount),
        gstAmount: gstAmount ? Number(gstAmount) : 0,
        tenantId,
        supplierId: supplierId && supplierId !== '' ? supplierId : null,
        date: date ? new Date(date) : new Date(),
      },
    });
  }

  async findAll(tenantId: string, filters: any = {}) {
    const where = this.buildWhere(tenantId, filters);
    const orderBy: Prisma.ExpenseOrderByWithRelationInput[] = [
      { date: 'desc' },
      { id: 'desc' },
    ];

    if (!this.isTruthy(filters?.paginated)) {
      return this.prisma.expense.findMany({
        where,
        include: {
          supplier: true,
        },
        orderBy,
      });
    }

    const page = this.toPositiveInt(filters?.page, 1, 10_000);
    const limit = this.toPositiveInt(filters?.limit, 12, 100);

    const [total, totals, categoryRows, paymentModeRows, typeRows] =
      await Promise.all([
        this.prisma.expense.count({ where }),
        this.prisma.expense.aggregate({
          where,
          _sum: {
            amount: true,
            gstAmount: true,
          },
        }),
        this.prisma.expense.groupBy({
          by: ['category'],
          where,
          _sum: {
            amount: true,
            gstAmount: true,
          },
        }),
        this.prisma.expense.groupBy({
          by: ['paymentMode'],
          where,
          _sum: {
            amount: true,
            gstAmount: true,
          },
          _count: {
            _all: true,
          },
        }),
        this.prisma.expense.groupBy({
          by: ['type'],
          where,
          _count: {
            _all: true,
          },
        }),
      ]);

    const totalPages = Math.max(1, Math.ceil(total / limit));
    const safePage = Math.min(page, totalPages);
    const items = await this.prisma.expense.findMany({
      where,
      include: {
        supplier: true,
      },
      orderBy,
      skip: (safePage - 1) * limit,
      take: limit,
    });

    const paymentModeBreakup = paymentModeRows
      .map((row) => ({
        paymentMode: row.paymentMode || 'Unspecified',
        total: Number(row._sum.amount || 0) + Number(row._sum.gstAmount || 0),
        count: Number(row._count?._all || 0),
      }))
      .sort((a, b) => b.total - a.total);

    const topCategory =
      categoryRows
        .map((row) => ({
          category: row.category,
          total: Number(row._sum.amount || 0) + Number(row._sum.gstAmount || 0),
        }))
        .sort((a, b) => b.total - a.total)[0] || null;

    const typeCountMap = new Map(
      typeRows.map((row) => [row.type, Number(row._count?._all || 0)]),
    );

    const baseAmount = Number(totals._sum.amount || 0);
    const gstAmount = Number(totals._sum.gstAmount || 0);

    return {
      items,
      pagination: {
        page: safePage,
        limit,
        total,
        totalPages,
      },
      summary: {
        totalRecords: total,
        baseAmount,
        gstAmount,
        grossAmount: baseAmount + gstAmount,
        categoriesTracked: categoryRows.length,
        paymentModesTracked: paymentModeBreakup.length,
        paymentModeBreakup,
        topCategory,
        generalExpenseCount: typeCountMap.get('GENERAL') || 0,
        supplierExpenseCount: typeCountMap.get('SUPPLIER') || 0,
      },
      appliedFilters: {
        type: String(filters?.type || '').trim() || null,
        supplierId: String(filters?.supplierId || '').trim() || null,
        category: this.normalizeCategory(filters?.category) || null,
        paymentMode: String(filters?.paymentMode || '').trim() || null,
        search: String(filters?.search || '').trim() || null,
        startDate: String(filters?.startDate || '').trim() || null,
        endDate: String(filters?.endDate || '').trim() || null,
      },
    };
  }

  async findOne(id: string, tenantId: string) {
    const expense = await this.prisma.expense.findFirst({
      where: { id, tenantId },
      include: { supplier: true },
    });
    if (!expense) throw new NotFoundException('Expense not found');
    return expense;
  }

  async update(id: string, data: any, tenantId: string) {
    const expense = await this.prisma.expense.findFirst({
      where: { id, tenantId },
    });
    if (!expense) throw new NotFoundException('Expense not found');

    const { supplierId, date, amount, gstAmount, ...rest } = data;
    const normalizedCategory =
      rest.category !== undefined
        ? this.normalizeCategory(rest.category)
        : undefined;

    if (rest.category !== undefined && !normalizedCategory) {
      throw new BadRequestException('Category is required');
    }

    if (normalizedCategory) {
      await this.ensureTenantExpenseMaster(
        tenantId,
        normalizedCategory,
        rest?.description,
      );
    }

    return this.prisma.expense.update({
      where: { id },
      data: {
        ...rest,
        ...(normalizedCategory !== undefined && {
          category: normalizedCategory,
        }),
        amount: amount !== undefined ? Number(amount) : undefined,
        gstAmount: gstAmount !== undefined ? Number(gstAmount) : undefined,
        supplierId: supplierId === '' ? null : supplierId,
        date: date ? new Date(date) : undefined,
      },
    });
  }

  async delete(id: string, tenantId: string) {
    const expense = await this.prisma.expense.findFirst({
      where: { id, tenantId },
    });
    if (!expense) throw new NotFoundException('Expense not found');

    return this.prisma.expense.delete({
      where: { id },
    });
  }

  async getTenantExpenseMaster(tenantId: string) {
    return this.prisma.tenantExpenseMaster.findMany({
      where: { tenantId },
      orderBy: { category: 'asc' },
    });
  }

  async getAvailableExpenseMaster(tenantId: string) {
    const [masterList, tenantSelected] = await Promise.all([
      this.prisma.expenseMaster.findMany({
        orderBy: { category: 'asc' },
      }),
      this.prisma.tenantExpenseMaster.findMany({
        where: {
          tenantId,
          expenseMasterId: { not: null },
        },
        select: { expenseMasterId: true },
      }),
    ]);

    const selectedIds = new Set(
      tenantSelected
        .map((entry) => entry.expenseMasterId)
        .filter(Boolean) as string[],
    );

    return masterList.map((item) => ({
      ...item,
      selected: selectedIds.has(item.id),
    }));
  }

  async selectExpenseMaster(tenantId: string, masterIds: string[]) {
    const uniqueIds = Array.from(
      new Set(
        (masterIds || []).map((id) => String(id || '').trim()).filter(Boolean),
      ),
    );

    if (uniqueIds.length === 0) {
      return { selectedCount: 0 };
    }

    const masters = await this.prisma.expenseMaster.findMany({
      where: { id: { in: uniqueIds } },
    });

    let selectedCount = 0;
    for (const item of masters) {
      const normalizedCategory = this.normalizeCategory(item.category);
      if (!normalizedCategory) continue;

      await this.prisma.tenantExpenseMaster.upsert({
        where: {
          tenantId_category: {
            tenantId,
            category: normalizedCategory,
          },
        },
        create: {
          tenantId,
          expenseMasterId: item.id,
          category: normalizedCategory,
          description: item.description || null,
        },
        update: {
          expenseMasterId: item.id,
          description: item.description || null,
        },
      });
      selectedCount += 1;
    }

    return { selectedCount };
  }

  async createTenantExpenseMaster(
    tenantId: string,
    data: { category: string; description?: string },
  ) {
    const category = this.normalizeCategory(data?.category);
    if (!category) {
      throw new BadRequestException('Category is required');
    }

    return this.prisma.tenantExpenseMaster.create({
      data: {
        tenantId,
        category,
        description: String(data?.description || '').trim() || null,
      },
    });
  }

  async updateTenantExpenseMaster(
    id: string,
    tenantId: string,
    data: { category?: string; description?: string },
  ) {
    const existing = await this.prisma.tenantExpenseMaster.findFirst({
      where: { id, tenantId },
    });
    if (!existing)
      throw new NotFoundException('Expense master entry not found');

    const payload: { category?: string; description?: string | null } = {};
    if (data.category !== undefined) {
      const category = this.normalizeCategory(data.category);
      if (!category) {
        throw new BadRequestException('Category is required');
      }
      payload.category = category;
    }
    if (data.description !== undefined) {
      payload.description = String(data.description || '').trim() || null;
    }

    return this.prisma.tenantExpenseMaster.update({
      where: { id },
      data: payload,
    });
  }

  async deleteTenantExpenseMaster(id: string, tenantId: string) {
    const existing = await this.prisma.tenantExpenseMaster.findFirst({
      where: { id, tenantId },
    });
    if (!existing)
      throw new NotFoundException('Expense master entry not found');

    return this.prisma.tenantExpenseMaster.delete({
      where: { id },
    });
  }

  async getStats(tenantId: string, startDate?: string, endDate?: string) {
    const now = new Date();
    const start = startDate
      ? new Date(startDate)
      : new Date(now.getFullYear(), now.getMonth(), 1);
    const end = endDate ? new Date(endDate) : new Date();

    if (endDate) end.setHours(23, 59, 59, 999);

    const [totalExpenses, filteredExpenses, categoryBreakup] =
      await Promise.all([
        this.prisma.expense.aggregate({
          where: { tenantId },
          _sum: { amount: true, gstAmount: true },
        }),
        this.prisma.expense.aggregate({
          where: {
            tenantId,
            date: { gte: start, lte: end },
          },
          _sum: { amount: true, gstAmount: true },
        }),
        this.prisma.expense.groupBy({
          by: ['category'],
          where: {
            tenantId,
            date: { gte: start, lte: end },
          },
          _sum: { amount: true, gstAmount: true },
        }),
      ]);

    return {
      total:
        Number(totalExpenses._sum.amount || 0) +
        Number(totalExpenses._sum.gstAmount || 0),
      thisMonth:
        Number(filteredExpenses._sum.amount || 0) +
        Number(filteredExpenses._sum.gstAmount || 0),
      byCategory: categoryBreakup.map((c) => ({
        category: c.category,
        amount: Number(c._sum.amount || 0) + Number(c._sum.gstAmount || 0),
      })),
    };
  }

  async getAdvancedInsights(
    tenantId: string,
    startDate?: string,
    endDate?: string,
  ) {
    const now = new Date();
    const start = startDate
      ? new Date(startDate)
      : new Date(now.getFullYear(), now.getMonth() - 5, 1);
    const end = endDate ? new Date(endDate) : new Date();
    end.setHours(23, 59, 59, 999);

    const [paymentModeBreakup, monthlyRows, topCategoriesRaw, gstAgg] =
      await Promise.all([
        this.prisma.expense.groupBy({
          by: ['paymentMode'],
          where: {
            tenantId,
            date: { gte: start, lte: end },
          },
          _sum: { amount: true, gstAmount: true },
        }),
        this.prisma.expense.findMany({
          where: {
            tenantId,
            date: { gte: start, lte: end },
          },
          select: {
            date: true,
            amount: true,
            gstAmount: true,
          },
          orderBy: { date: 'asc' },
        }),
        this.prisma.expense.groupBy({
          by: ['category'],
          where: {
            tenantId,
            date: { gte: start, lte: end },
          },
          _sum: { amount: true, gstAmount: true },
          orderBy: { _sum: { amount: 'desc' } },
          take: 5,
        }),
        this.prisma.expense.aggregate({
          where: {
            tenantId,
            date: { gte: start, lte: end },
          },
          _sum: { gstAmount: true },
        }),
      ]);

    const monthlyMap = new Map<string, number>();
    for (const row of monthlyRows) {
      const d = new Date(row.date);
      const monthKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const prev = monthlyMap.get(monthKey) || 0;
      monthlyMap.set(
        monthKey,
        prev + Number(row.amount || 0) + Number(row.gstAmount || 0),
      );
    }

    return {
      gstInputCredit: Number(gstAgg._sum.gstAmount || 0),
      paymentModeBreakup: paymentModeBreakup.map((r) => ({
        paymentMode: r.paymentMode,
        total: Number(r._sum.amount || 0) + Number(r._sum.gstAmount || 0),
      })),
      topCategories: topCategoriesRaw.map((r) => ({
        category: r.category,
        total: Number(r._sum.amount || 0) + Number(r._sum.gstAmount || 0),
      })),
      monthlyTrend: Array.from(monthlyMap.entries()).map(([month, total]) => ({
        month,
        total,
      })),
    };
  }
}
