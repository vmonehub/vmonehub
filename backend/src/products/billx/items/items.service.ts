import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../../core/prisma/prisma.service';
import { Item, Prisma } from '@prisma/client';

@Injectable()
export class ItemsService {
  constructor(private prisma: PrismaService) {}

  private toNumber(value: unknown): number {
    const parsed = Number(value || 0);
    if (!Number.isFinite(parsed)) return 0;
    return parsed;
  }

  private roundQty(value: number): number {
    if (!Number.isFinite(value)) return 0;
    return Math.round((value + Number.EPSILON) * 100) / 100;
  }

  private normalizeOptionalDate(value: unknown): Date | null {
    if (!value) return null;
    const parsed = new Date(value as any);
    if (Number.isNaN(parsed.getTime())) {
      throw new BadRequestException('Invalid date value');
    }
    return parsed;
  }

  private buildDateRange(startDate: Date | null, endDate: Date | null) {
    if (!startDate && !endDate) return undefined;
    const range: Prisma.DateTimeFilter = {};
    if (startDate) range.gte = startDate;
    if (endDate) {
      const inclusiveEnd = new Date(endDate);
      inclusiveEnd.setHours(23, 59, 59, 999);
      range.lte = inclusiveEnd;
    }
    return range;
  }

  async getStockHistory(tenantId: string, query: any, itemIdOverride?: string) {
    const pageRaw = Number(query?.page ?? 1);
    const limitRaw = Number(query?.limit ?? 50);
    const page =
      Number.isFinite(pageRaw) && pageRaw > 0 ? Math.floor(pageRaw) : 1;
    const limit = Number.isFinite(limitRaw)
      ? Math.min(200, Math.max(10, Math.floor(limitRaw)))
      : 50;

    const search = String(query?.search || '')
      .trim()
      .toLowerCase();
    const sourceFilter = String(query?.source || 'ALL')
      .trim()
      .toUpperCase();
    const allowedSources = [
      'ALL',
      'PURCHASE',
      'SALE',
      'SALES_RETURN',
      'PURCHASE_RETURN',
      'ADJUSTMENT',
      'INVOICE_CANCELLATION',
    ];
    if (!allowedSources.includes(sourceFilter)) {
      throw new BadRequestException('Invalid source filter');
    }

    const requestedItemId = String(
      itemIdOverride || query?.itemId || query?.item_id || '',
    ).trim();
    const itemId = requestedItemId || null;

    const startDate = this.normalizeOptionalDate(
      query?.startDate ?? query?.start_date,
    );
    const endDate = this.normalizeOptionalDate(
      query?.endDate ?? query?.end_date,
    );
    const dateRange = this.buildDateRange(startDate, endDate);

    let selectedItem: {
      id: string;
      name: string;
      sku: string | null;
      unit: string | null;
      stock: unknown;
    } | null = null;
    if (itemId) {
      selectedItem = await this.prisma.item.findFirst({
        where: { id: itemId, tenantId },
        select: {
          id: true,
          name: true,
          sku: true,
          unit: true,
          stock: true,
        },
      });
      if (!selectedItem) {
        throw new NotFoundException('Item not found');
      }
    }

    const [
      purchaseRows,
      saleRows,
      salesReturnRows,
      purchaseReturnRows,
      adjustmentRows,
      cancellationRows,
    ] = await Promise.all([
      this.prisma.purchaseItem.findMany({
        where: {
          ...(itemId ? { itemId } : { itemId: { not: null } }),
          purchase: {
            tenantId,
            ...(dateRange ? { date: dateRange } : {}),
          },
        },
        select: {
          id: true,
          itemId: true,
          name: true,
          qty: true,
          unitPrice: true,
          total: true,
          item: {
            select: {
              id: true,
              name: true,
              sku: true,
              unit: true,
            },
          },
          purchase: {
            select: {
              id: true,
              invoiceNo: true,
              date: true,
              status: true,
              supplier: {
                select: {
                  id: true,
                  name: true,
                },
              },
            },
          },
        },
      }),
      this.prisma.invoiceItem.findMany({
        where: {
          ...(itemId ? { itemId } : { itemId: { not: null } }),
          invoice: {
            tenantId,
            status: {
              notIn: ['DRAFT', 'QUOTATION', 'CANCELLED', 'CREDIT_NOTE'],
            },
            ...(dateRange ? { date: dateRange } : {}),
          },
        },
        select: {
          id: true,
          itemId: true,
          description: true,
          quantity: true,
          unitPrice: true,
          total: true,
          item: {
            select: {
              id: true,
              name: true,
              sku: true,
              unit: true,
            },
          },
          invoice: {
            select: {
              id: true,
              number: true,
              date: true,
              status: true,
              paymentStatus: true,
              customer: {
                select: {
                  id: true,
                  name: true,
                },
              },
            },
          },
        },
      }),
      this.prisma.creditNoteItem.findMany({
        where: {
          ...(itemId ? { productId: itemId } : { productId: { not: null } }),
          creditNote: {
            tenantId,
            status: {
              in: ['ISSUED', 'SETTLED'],
            },
            ...(dateRange ? { date: dateRange } : {}),
          },
        },
        select: {
          id: true,
          productId: true,
          description: true,
          qty: true,
          rate: true,
          amount: true,
          product: {
            select: {
              id: true,
              name: true,
              sku: true,
              unit: true,
            },
          },
          creditNote: {
            select: {
              id: true,
              date: true,
              status: true,
              settlementType: true,
              invoice: {
                select: {
                  id: true,
                  number: true,
                },
              },
              customer: {
                select: {
                  id: true,
                  name: true,
                },
              },
            },
          },
        },
      }),
      this.prisma.debitNoteItem.findMany({
        where: {
          ...(itemId ? { productId: itemId } : { productId: { not: null } }),
          debitNote: {
            tenantId,
            sourceType: 'PURCHASE',
            status: {
              in: ['ISSUED', 'SETTLED'],
            },
            ...(dateRange ? { date: dateRange } : {}),
          },
        },
        select: {
          id: true,
          productId: true,
          description: true,
          qty: true,
          rate: true,
          amount: true,
          product: {
            select: {
              id: true,
              name: true,
              sku: true,
              unit: true,
            },
          },
          debitNote: {
            select: {
              id: true,
              date: true,
              status: true,
              settlementType: true,
              purchase: {
                select: {
                  id: true,
                  invoiceNo: true,
                },
              },
              supplier: {
                select: {
                  id: true,
                  name: true,
                },
              },
            },
          },
        },
      }),
      this.prisma.stockAdjustment.findMany({
        where: {
          tenantId,
          ...(itemId ? { itemId } : {}),
          ...(dateRange ? { adjustedAt: dateRange } : {}),
          NOT: [
            {
              reason: {
                startsWith: 'Sales return via credit note',
              },
            },
            {
              reason: {
                startsWith: 'Purchase return via debit note',
              },
            },
          ],
        },
        select: {
          id: true,
          itemId: true,
          type: true,
          quantity: true,
          reason: true,
          referenceNo: true,
          adjustedAt: true,
          item: {
            select: {
              id: true,
              name: true,
              sku: true,
              unit: true,
            },
          },
        },
      }),
      this.prisma.invoiceItem.findMany({
        where: {
          ...(itemId ? { itemId } : { itemId: { not: null } }),
          invoice: {
            tenantId,
            status: 'CANCELLED',
            cancelledAt: {
              not: null,
              ...(dateRange || {}),
            },
          },
        },
        select: {
          id: true,
          itemId: true,
          description: true,
          quantity: true,
          unitPrice: true,
          total: true,
          item: {
            select: {
              id: true,
              name: true,
              sku: true,
              unit: true,
            },
          },
          invoice: {
            select: {
              id: true,
              number: true,
              cancelledAt: true,
              cancelReason: true,
              customer: {
                select: {
                  id: true,
                  name: true,
                },
              },
            },
          },
        },
      }),
    ]);

    const events: Array<{
      id: string;
      date: Date;
      source: string;
      direction: 'IN' | 'OUT' | 'SET';
      quantity: number;
      setQuantity: number | null;
      itemId: string | null;
      itemName: string;
      itemSku: string | null;
      itemUnit: string | null;
      referenceId: string | null;
      referenceNo: string | null;
      status: string | null;
      partyName: string | null;
      note: string | null;
      unitPrice: number | null;
      amount: number | null;
    }> = [];

    for (const row of purchaseRows) {
      const qty = this.roundQty(this.toNumber(row.qty));
      if (qty <= 0) continue;
      events.push({
        id: `PURCHASE:${row.id}`,
        date: row.purchase.date,
        source: 'PURCHASE',
        direction: 'IN',
        quantity: qty,
        setQuantity: null,
        itemId: row.itemId,
        itemName: row.item?.name || row.name || 'Item',
        itemSku: row.item?.sku || null,
        itemUnit: row.item?.unit || null,
        referenceId: row.purchase.id,
        referenceNo: row.purchase.invoiceNo || row.purchase.id,
        status: row.purchase.status || null,
        partyName: row.purchase.supplier?.name || null,
        note: 'Purchase stock inward',
        unitPrice: this.roundQty(this.toNumber(row.unitPrice)),
        amount: this.roundQty(this.toNumber(row.total)),
      });
    }

    for (const row of saleRows) {
      const qty = this.roundQty(this.toNumber(row.quantity));
      if (qty <= 0) continue;
      events.push({
        id: `SALE:${row.id}`,
        date: row.invoice.date,
        source: 'SALE',
        direction: 'OUT',
        quantity: qty,
        setQuantity: null,
        itemId: row.itemId,
        itemName: row.item?.name || row.description || 'Item',
        itemSku: row.item?.sku || null,
        itemUnit: row.item?.unit || null,
        referenceId: row.invoice.id,
        referenceNo: row.invoice.number || row.invoice.id,
        status: row.invoice.status || null,
        partyName: row.invoice.customer?.name || null,
        note: 'Sales stock outward',
        unitPrice: this.roundQty(this.toNumber(row.unitPrice)),
        amount: this.roundQty(this.toNumber(row.total)),
      });
    }

    for (const row of salesReturnRows) {
      const qty = this.roundQty(this.toNumber(row.qty));
      if (qty <= 0) continue;
      events.push({
        id: `SALES_RETURN:${row.id}`,
        date: row.creditNote.date,
        source: 'SALES_RETURN',
        direction: 'IN',
        quantity: qty,
        setQuantity: null,
        itemId: row.productId,
        itemName: row.product?.name || row.description || 'Item',
        itemSku: row.product?.sku || null,
        itemUnit: row.product?.unit || null,
        referenceId: row.creditNote.id,
        referenceNo: `CN-${row.creditNote.id.slice(0, 8).toUpperCase()}`,
        status: row.creditNote.status || null,
        partyName: row.creditNote.customer?.name || null,
        note: row.creditNote.invoice?.number
          ? `Sales return against ${row.creditNote.invoice.number}`
          : 'Sales return via credit note',
        unitPrice: this.roundQty(this.toNumber(row.rate)),
        amount: this.roundQty(this.toNumber(row.amount)),
      });
    }

    for (const row of purchaseReturnRows) {
      const qty = this.roundQty(this.toNumber(row.qty));
      if (qty <= 0) continue;
      events.push({
        id: `PURCHASE_RETURN:${row.id}`,
        date: row.debitNote.date,
        source: 'PURCHASE_RETURN',
        direction: 'OUT',
        quantity: qty,
        setQuantity: null,
        itemId: row.productId,
        itemName: row.product?.name || row.description || 'Item',
        itemSku: row.product?.sku || null,
        itemUnit: row.product?.unit || null,
        referenceId: row.debitNote.id,
        referenceNo: `DN-${row.debitNote.id.slice(0, 8).toUpperCase()}`,
        status: row.debitNote.status || null,
        partyName: row.debitNote.supplier?.name || null,
        note: row.debitNote.purchase?.invoiceNo
          ? `Purchase return against ${row.debitNote.purchase.invoiceNo}`
          : 'Purchase return via debit note',
        unitPrice: this.roundQty(this.toNumber(row.rate)),
        amount: this.roundQty(this.toNumber(row.amount)),
      });
    }

    for (const row of adjustmentRows) {
      const qty = this.roundQty(this.toNumber(row.quantity));
      const type = String(row.type || '').toUpperCase();
      let direction: 'IN' | 'OUT' | 'SET' = 'OUT';
      if (type === 'ADDITION') direction = 'IN';
      if (type === 'SET_ABSOLUTE') direction = 'SET';
      events.push({
        id: `ADJUSTMENT:${row.id}`,
        date: row.adjustedAt,
        source: 'ADJUSTMENT',
        direction,
        quantity: direction === 'SET' ? 0 : qty,
        setQuantity: direction === 'SET' ? qty : null,
        itemId: row.itemId,
        itemName: row.item?.name || 'Item',
        itemSku: row.item?.sku || null,
        itemUnit: row.item?.unit || null,
        referenceId: row.id,
        referenceNo: row.referenceNo || row.id,
        status: type || null,
        partyName: null,
        note: row.reason || 'Manual stock adjustment',
        unitPrice: null,
        amount: null,
      });
    }

    for (const row of cancellationRows) {
      const reason = String(row.invoice.cancelReason || '');
      if (reason.toLowerCase().includes('credit note settlement')) {
        continue;
      }
      const qty = this.roundQty(this.toNumber(row.quantity));
      if (qty <= 0) continue;
      events.push({
        id: `INVOICE_CANCELLATION:${row.id}`,
        date: row.invoice.cancelledAt || new Date(),
        source: 'INVOICE_CANCELLATION',
        direction: 'IN',
        quantity: qty,
        setQuantity: null,
        itemId: row.itemId,
        itemName: row.item?.name || row.description || 'Item',
        itemSku: row.item?.sku || null,
        itemUnit: row.item?.unit || null,
        referenceId: row.invoice.id,
        referenceNo: row.invoice.number || row.invoice.id,
        status: 'CANCELLED',
        partyName: row.invoice.customer?.name || null,
        note: reason || 'Direct invoice cancellation stock reversal',
        unitPrice: this.roundQty(this.toNumber(row.unitPrice)),
        amount: this.roundQty(this.toNumber(row.total)),
      });
    }

    let filtered = events;
    if (sourceFilter !== 'ALL') {
      filtered = filtered.filter((row) => row.source === sourceFilter);
    }
    if (search) {
      filtered = filtered.filter((row) => {
        const haystack = [
          row.itemName,
          row.itemSku,
          row.referenceNo,
          row.status,
          row.partyName,
          row.note,
          row.source,
        ]
          .map((v) => String(v || '').toLowerCase())
          .join(' ');
        return haystack.includes(search);
      });
    }

    filtered.sort((a, b) => {
      const aTime = new Date(a.date).getTime();
      const bTime = new Date(b.date).getTime();
      if (aTime !== bTime) return bTime - aTime;
      return a.id.localeCompare(b.id);
    });

    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const safePage = Math.min(page, totalPages);
    const startIdx = (safePage - 1) * limit;
    const pagedItems = filtered.slice(startIdx, startIdx + limit);

    const totalIn = this.roundQty(
      filtered
        .filter((row) => row.direction === 'IN')
        .reduce((sum, row) => sum + this.toNumber(row.quantity), 0),
    );
    const totalOut = this.roundQty(
      filtered
        .filter((row) => row.direction === 'OUT')
        .reduce((sum, row) => sum + this.toNumber(row.quantity), 0),
    );

    return {
      items: pagedItems,
      pagination: {
        page: safePage,
        limit,
        total,
        totalPages,
      },
      summary: {
        totalRecords: total,
        totalIn,
        totalOut,
        netMovement: this.roundQty(totalIn - totalOut),
      },
      selectedItem: selectedItem
        ? {
            id: selectedItem.id,
            name: selectedItem.name,
            sku: selectedItem.sku,
            unit: selectedItem.unit,
            currentStock: this.roundQty(this.toNumber(selectedItem.stock)),
          }
        : null,
      appliedFilters: {
        source: sourceFilter,
        search,
        itemId,
        startDate: startDate ? startDate.toISOString() : null,
        endDate: endDate ? endDate.toISOString() : null,
      },
    };
  }

  private normalizeDiscountType(value: unknown): 'NONE' | 'PERCENT' | 'AMOUNT' {
    const normalized = String(value || '')
      .trim()
      .toUpperCase();
    if (normalized === 'PERCENT' || normalized === 'AMOUNT') return normalized;
    return 'NONE';
  }

  private normalizeDiscountValue(
    value: unknown,
    type: 'NONE' | 'PERCENT' | 'AMOUNT',
  ): number {
    const parsed = Number(value);
    if (!Number.isFinite(parsed) || parsed <= 0) return 0;
    if (type === 'PERCENT') return Math.min(100, parsed);
    if (type === 'AMOUNT') return parsed;
    return 0;
  }

  private buildItemDiscountFields(input: any) {
    const type = this.normalizeDiscountType(input?.defaultDiscountType);
    const value = this.normalizeDiscountValue(
      input?.defaultDiscountValue,
      type,
    );
    return {
      defaultDiscountType: value > 0 ? type : 'NONE',
      defaultDiscountValue: value > 0 ? value : 0,
    };
  }

  private normalizeRate(value: unknown): number | null {
    if (value === null || value === undefined) return null;
    const parsed = Number(String(value).trim().replace('%', ''));
    if (!Number.isFinite(parsed) || parsed < 0 || parsed > 100) return null;
    return Math.round((parsed + Number.EPSILON) * 100) / 100;
  }

  private resolveItemTaxRate(value: unknown, fallbackRate: number): number {
    const parsed = this.normalizeRate(value);
    if (parsed === null) return fallbackRate;
    return parsed;
  }

  private normalizeCostValue(value: unknown): number | null {
    if (value === null || value === undefined) return null;
    const parsed = Number(String(value).trim());
    if (!Number.isFinite(parsed) || parsed < 0) return null;
    return Math.round((parsed + Number.EPSILON) * 100) / 100;
  }

  private buildItemCostFields(
    input: any,
    fallback?: { averageCost: unknown; standardCost: unknown },
  ) {
    const averageCandidate =
      input?.averageCost !== undefined
        ? input.averageCost
        : fallback?.averageCost;
    const standardCandidate =
      input?.standardCost !== undefined
        ? input.standardCost
        : fallback?.standardCost;
    const standardCost = this.normalizeCostValue(standardCandidate);
    const averageCost =
      this.normalizeCostValue(averageCandidate) ?? standardCost;

    return {
      averageCost,
      standardCost,
    };
  }

  private async getTenantDefaultGstRate(tenantId: string): Promise<number> {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { businessConfig: true },
    });
    const businessConfig =
      tenant?.businessConfig && typeof tenant.businessConfig === 'object'
        ? (tenant.businessConfig as Record<string, unknown>)
        : {};
    const parsedDefault = this.normalizeRate(businessConfig.defaultGstRate);
    return parsedDefault ?? 18;
  }

  async create(data: any, tenantId: string): Promise<Item> {
    const defaultGstRate = await this.getTenantDefaultGstRate(tenantId);
    const stock = data.stock ? Math.max(0, Number(data.stock)) : 0;

    // Remove extra fields that Prisma doesn't expect
    const { sellingPrice, purchasePrice, ...cleanData } = data;

    return this.prisma.item.create({
      data: {
        ...cleanData,
        price: data.price !== undefined ? data.price : data.sellingPrice,
        stock,
        ...this.buildItemDiscountFields(data),
        ...this.buildItemCostFields(data),
        taxRate: this.resolveItemTaxRate(data?.taxRate, defaultGstRate),
        tenantId,
      },
    });
  }

  async createBulk(items: any[], tenantId: string) {
    try {
      const defaultGstRate = await this.getTenantDefaultGstRate(tenantId);
      // Prisma createMany is efficient for bulk inserts
      // We map the items to include tenantId
      const data = items.map((item) => {
        const { sellingPrice, purchasePrice, ...cleanItem } = item;

        return {
          ...cleanItem,
          price: item.price !== undefined ? item.price : item.sellingPrice,
          tenantId,
          // Convert hsnCode to string if it's a number, or null if empty
          hsnCode: item.hsnCode ? String(item.hsnCode) : null,
          // Convert sku to string if it's a number
          sku: item.sku ? String(item.sku) : null,
          // Ensure defaults if missing
          taxRate: this.resolveItemTaxRate(item.taxRate, defaultGstRate),
          stock: item.stock ? Math.max(0, Number(item.stock)) : 0,
          ...this.buildItemDiscountFields(item),
          ...this.buildItemCostFields(item),
        };
      });

      // Use a transaction to create each item and return the results
      const createdItems = await this.prisma.$transaction(
        data.map((item) =>
          this.prisma.item.create({
            data: item,
          }),
        ),
      );
      return createdItems;
    } catch (error) {
      // Handle specific Prisma errors
      if (error.code === 'P2003') {
        throw new Error(
          'Invalid tenant. Please ensure you are logged in correctly.',
        );
      }
      if (error.code === 'P2002') {
        throw new Error(
          'Duplicate item found. Some items may already exist in your inventory.',
        );
      }
      // Re-throw other errors
      throw error;
    }
  }

  async findAll(tenantId: string, search?: string): Promise<Item[]> {
    const where: any = { tenantId, deletedAt: null };
    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { sku: { contains: search, mode: 'insensitive' } },
        { hsnCode: { contains: search, mode: 'insensitive' } },
      ];
    }
    return this.prisma.item.findMany({
      where,
      orderBy: {
        createdAt: 'desc',
      },
    });
  }

  async getLowStockItems(tenantId: string, threshold?: number) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { businessConfig: true },
    });
    const globalThreshold =
      threshold ?? (tenant?.businessConfig as any)?.lowStockThreshold ?? 10;

    const items = await this.prisma.item.findMany({
      where: {
        tenantId,
        deletedAt: null,
        isActive: true,
      },
      select: {
        id: true,
        name: true,
        sku: true,
        stock: true,
        lowStockThreshold: true,
        unit: true,
      },
    });

    const lowStockItems = items.filter((item) => {
      const stock = Number(item.stock || 0);
      const itemThreshold = item.lowStockThreshold
        ? Number(item.lowStockThreshold)
        : globalThreshold;
      return stock <= itemThreshold;
    });

    return lowStockItems.map((item) => ({
      id: item.id,
      name: item.name,
      sku: item.sku,
      stock: item.stock,
      threshold: item.lowStockThreshold
        ? item.lowStockThreshold
        : globalThreshold,
      unit: item.unit,
    }));
  }

  async update(id: string, data: any, tenantId: string): Promise<Item> {
    // Ensure item belongs to tenant before updating
    const item = await this.prisma.item.findFirst({
      where: { id, tenantId },
    });

    if (!item) {
      throw new Error('Item not found or access denied');
    }

    const defaultGstRate = await this.getTenantDefaultGstRate(tenantId);
    return this.prisma.item.update({
      where: { id },
      data: {
        ...data,
        ...(data?.taxRate !== undefined
          ? { taxRate: this.resolveItemTaxRate(data.taxRate, defaultGstRate) }
          : {}),
        ...(data?.defaultDiscountType !== undefined ||
        data?.defaultDiscountValue !== undefined
          ? this.buildItemDiscountFields({
              defaultDiscountType:
                data?.defaultDiscountType ?? (item as any).defaultDiscountType,
              defaultDiscountValue:
                data?.defaultDiscountValue ??
                (item as any).defaultDiscountValue,
            })
          : {}),
        ...(data?.averageCost !== undefined || data?.standardCost !== undefined
          ? this.buildItemCostFields(data, {
              averageCost: (item as any).averageCost,
              standardCost: (item as any).standardCost,
            })
          : {}),
      },
    });
  }

  async remove(id: string, tenantId: string): Promise<void> {
    await this.prisma.item.updateMany({
      where: { id, tenantId },
      data: { isActive: false, deletedAt: new Date() },
    });
  }

  async removeBulk(ids: string[], tenantId: string): Promise<void> {
    await this.prisma.item.updateMany({
      where: { id: { in: ids }, tenantId },
      data: { isActive: false, deletedAt: new Date() },
    });
  }

  async updateBulk(items: any[], tenantId: string) {
    try {
      const defaultGstRate = await this.getTenantDefaultGstRate(tenantId);
      let updated = 0;
      let notFound = 0;

      // Update each item by matching name
      for (const item of items) {
        const existingItem = await this.prisma.item.findFirst({
          where: {
            name: item.name,
            tenantId,
          },
        });

        if (existingItem) {
          await this.prisma.item.update({
            where: { id: existingItem.id },
            data: {
              sku: item.sku ? String(item.sku) : existingItem.sku,
              hsnCode: item.hsnCode
                ? String(item.hsnCode)
                : existingItem.hsnCode,
              price: item.price !== undefined ? item.price : existingItem.price,
              stock: item.stock !== undefined ? item.stock : existingItem.stock,
              unit: item.unit || existingItem.unit,
              taxRate:
                item.taxRate !== undefined
                  ? this.resolveItemTaxRate(item.taxRate, defaultGstRate)
                  : existingItem.taxRate,
              ...(item.defaultDiscountType !== undefined ||
              item.defaultDiscountValue !== undefined
                ? this.buildItemDiscountFields({
                    defaultDiscountType:
                      item.defaultDiscountType ??
                      (existingItem as any).defaultDiscountType,
                    defaultDiscountValue:
                      item.defaultDiscountValue ??
                      (existingItem as any).defaultDiscountValue,
                  })
                : {}),
              ...(item.averageCost !== undefined ||
              item.standardCost !== undefined
                ? this.buildItemCostFields(item, {
                    averageCost: (existingItem as any).averageCost,
                    standardCost: (existingItem as any).standardCost,
                  })
                : {}),
            },
          });
          updated++;
        } else {
          notFound++;
        }
      }

      return {
        success: true,
        updated,
        notFound,
        message: `Updated ${updated} items. ${notFound} items not found.`,
      };
    } catch (error) {
      console.error('Error in updateBulk:', error);
      throw error;
    }
  }

  async getStockValuation(tenantId: string) {
    const items = await this.prisma.item.findMany({
      where: { tenantId, deletedAt: null },
      select: {
        id: true,
        name: true,
        sku: true,
        stock: true,
        averageCost: true,
        standardCost: true,
        price: true,
        isActive: true,
        lowStockThreshold: true,
        updatedAt: true,
      },
    });

    let totalStockValue = 0;
    let totalItems = 0;
    let lowStockCount = 0;
    let deadStockCount = 0;
    const now = Date.now();
    const thirtyDaysAgo = now - 30 * 24 * 60 * 60 * 1000;
    const ninetyDaysAgo = now - 90 * 24 * 60 * 60 * 1000;

    for (const item of items) {
      const stockNum = Number(item.stock || 0);
      const cost = Number(
        item.averageCost || item.standardCost || item.price || 0,
      );

      if (stockNum > 0) {
        totalStockValue += stockNum * cost;
        totalItems++;

        const threshold = item.lowStockThreshold
          ? Number(item.lowStockThreshold)
          : 10;
        if (stockNum <= threshold) {
          lowStockCount++;
        }

        if (item.updatedAt.getTime() < ninetyDaysAgo) {
          deadStockCount++;
        }
      }
    }

    return {
      totalStockValue: Math.round(totalStockValue * 100) / 100,
      totalItems,
      lowStockCount,
      deadStockCount,
      itemCount: items.length,
    };
  }
}
