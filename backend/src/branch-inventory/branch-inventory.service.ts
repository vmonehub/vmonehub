import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InventoryTxnType, Prisma, StockTransferStatus } from '@prisma/client';
import { randomUUID } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';

type TxClient = Prisma.TransactionClient;

type QtyRequirementMap = Map<string, number>;

type TransferActor = {
  id?: string;
};

type BranchStockShortage = {
  itemId: string;
  itemName: string;
  unit: string | null;
  requiredQty: number;
  availableQty: number;
  shortageQty: number;
  projectedStock: number;
  alternativeBranches: Array<{
    branchId: string;
    branchName: string;
    availableQty: number;
  }>;
};

@Injectable()
export class BranchInventoryService {
  constructor(private readonly prisma: PrismaService) {}

  private roundQty(value: number) {
    if (!Number.isFinite(value)) return 0;
    return Math.round((value + Number.EPSILON) * 100) / 100;
  }

  private toNumber(value: unknown) {
    const parsed = Number(value || 0);
    if (!Number.isFinite(parsed)) return 0;
    return parsed;
  }

  private getDb(tx?: TxClient) {
    return tx ?? this.prisma;
  }

  private normalizeRequirements(
    requirements:
      | QtyRequirementMap
      | Array<{ itemId?: string | null; quantity?: unknown }>,
  ) {
    if (requirements instanceof Map) {
      return new Map(requirements);
    }

    const result = new Map<string, number>();
    for (const row of requirements) {
      const itemId = String(row?.itemId || '').trim();
      if (!itemId) continue;
      const qty = this.roundQty(Math.max(0, this.toNumber(row?.quantity)));
      if (qty <= 0) continue;
      result.set(itemId, this.roundQty((result.get(itemId) || 0) + qty));
    }
    return result;
  }

  private normalizeRoutingMode(raw: unknown) {
    const mode = String(raw || '')
      .trim()
      .toUpperCase();
    if (mode === 'PREFER_MULTI_INVOICE') return 'PREFER_MULTI_INVOICE';
    return 'PREFER_TRANSFER';
  }

  private async resolveTenantMainBranchId(tenantId: string, tx?: TxClient) {
    const db = this.getDb(tx);
    const mainBranch = await db.branch.findFirst({
      where: { tenantId, isMain: true },
      select: { id: true },
    });
    if (mainBranch?.id) return mainBranch.id;

    const fallbackBranch = await db.branch.findFirst({
      where: { tenantId },
      orderBy: { createdAt: 'asc' },
      select: { id: true },
    });
    if (!fallbackBranch?.id) {
      throw new BadRequestException('No branch configured for tenant');
    }
    return fallbackBranch.id;
  }

  async resolvePrimaryBranchId(tenantId: string, tx?: TxClient) {
    return this.resolveTenantMainBranchId(tenantId, tx);
  }

  async assertBranchBelongsToTenant(
    tenantId: string,
    branchId: string,
    tx?: TxClient,
  ) {
    const db = this.getDb(tx);
    const branch = await db.branch.findFirst({
      where: { id: branchId, tenantId },
      select: { id: true, name: true, code: true },
    });
    if (!branch) {
      throw new BadRequestException('Invalid branch selection');
    }
    return branch;
  }

  async resolveGodownIdForBranch(branchId: string, tx: any = this.prisma): Promise<string> {
    const branch = await tx.branch.findUnique({
      where: { id: branchId },
    });
    if (!branch) throw new Error('Branch not found');
    const godown = await tx.godown.findFirst({
      where: { code: `GDN-${branch.code}`, tenantId: branch.tenantId }
    });
    if (godown) return godown.id;
    throw new Error('Godown not mapped for branch ' + branchId);
  }

  private async ensureItemSeededToMainBranch(
    tx: TxClient,
    tenantId: string,
    itemId: string,
  ) {
    const hasAnyBranchBalance = await tx.branchInventoryBalance.findFirst({
      where: { tenantId, itemId },
      select: { id: true },
    });
    if (hasAnyBranchBalance) {
      return;
    }

    const item = await tx.item.findFirst({
      where: { id: itemId, tenantId },
      select: { id: true, stock: true },
    });
    if (!item) {
      return;
    }

    const mainBranchId = await this.resolveTenantMainBranchId(tenantId, tx);
    const seedQty = this.roundQty(this.toNumber(item.stock));

    await tx.branchInventoryBalance.upsert({
      where: {
        tenantId_branchId_itemId: {
          tenantId,
          branchId: mainBranchId,
          itemId,
        },
      },
      update: {},
      create: {
        tenantId,
        branchId: mainBranchId,
        itemId,
        quantity: seedQty,
      },
    });

    if (Math.abs(seedQty) > 0.00001) {
      const referenceType = 'LEGACY_GLOBAL_STOCK_SEED';
      const referenceId = `ITEM:${itemId}`;
      const existingSeed = await tx.inventoryLedger.findFirst({
        where: {
          tenantId,
          branchId: mainBranchId,
          itemId,
          referenceType,
          referenceId,
        },
        select: { id: true },
      });
      if (!existingSeed) {
        await tx.inventoryLedger.create({
          data: {
            tenantId,
            branchId: mainBranchId,
            itemId,
            txnType: InventoryTxnType.OPENING_BALANCE,
            quantity: seedQty,
            referenceType,
            referenceId,
            metadata: {
              seededFrom: 'Item.stock',
            } as Prisma.InputJsonValue,
          },
        });
      }
    }
  }

  private async ensureItemsSeeded(
    tx: TxClient,
    tenantId: string,
    itemIds: string[],
  ) {
    for (const itemId of itemIds) {
      await this.ensureItemSeededToMainBranch(tx, tenantId, itemId);
    }
  }

  private async upsertZeroBalanceRow(
    tx: TxClient,
    tenantId: string,
    branchId: string,
    itemId: string,
  ) {
    await tx.branchInventoryBalance.upsert({
      where: {
        tenantId_branchId_itemId: {
          tenantId,
          branchId,
          itemId,
        },
      },
      update: {},
      create: {
        tenantId,
        branchId,
        itemId,
        quantity: 0,
      },
    });
  }

  async getStockAvailabilityAcrossBranches(
    tenantId: string,
    itemIds: string[],
  ) {
    const uniqueItemIds = Array.from(
      new Set(itemIds.map((id) => String(id || '').trim()).filter(Boolean)),
    );

    const [branches, items] = await Promise.all([
      this.prisma.branch.findMany({
        where: { tenantId },
        select: { id: true, name: true, code: true, isMain: true },
        orderBy: [{ isMain: 'desc' }, { name: 'asc' }],
      }),
      this.prisma.item.findMany({
        where: {
          tenantId,
          ...(uniqueItemIds.length > 0 ? { id: { in: uniqueItemIds } } : {}),
        },
        select: {
          id: true,
          name: true,
          sku: true,
          unit: true,
        },
        orderBy: { name: 'asc' },
      }),
    ]);

    if (items.length === 0) {
      return {
        branches,
        products: [],
      };
    }

    const itemIdList = items.map((item) => item.id);
    await this.prisma.$transaction(async (tx) => {
      await this.ensureItemsSeeded(tx, tenantId, itemIdList);
    });

    const balances = await this.prisma.branchInventoryBalance.findMany({
      where: {
        tenantId,
        itemId: { in: itemIdList },
      },
      select: {
        branchId: true,
        itemId: true,
        quantity: true,
      },
    });

    const qtyByItemBranch = new Map<string, number>();
    for (const row of balances) {
      qtyByItemBranch.set(
        `${row.itemId}:${row.branchId}`,
        this.roundQty(this.toNumber(row.quantity)),
      );
    }

    const products = items.map((item) => {
      const byBranch = branches.map((branch) => ({
        branchId: branch.id,
        branchName: branch.name,
        branchCode: branch.code,
        isMain: branch.isMain,
        quantity: this.roundQty(
          qtyByItemBranch.get(`${item.id}:${branch.id}`) || 0,
        ),
      }));
      return {
        itemId: item.id,
        name: item.name,
        sku: item.sku,
        unit: item.unit,
        byBranch,
        totalAvailable: this.roundQty(
          byBranch.reduce((sum, row) => sum + this.toNumber(row.quantity), 0),
        ),
      };
    });

    return {
      branches,
      products,
    };
  }

  async getBranchItemQuantity(
    tx: TxClient,
    tenantId: string,
    branchId: string,
    itemId: string,
  ) {
    await this.assertBranchBelongsToTenant(tenantId, branchId, tx);
    await this.ensureItemSeededToMainBranch(tx, tenantId, itemId);
    await this.upsertZeroBalanceRow(tx, tenantId, branchId, itemId);
    const row = await tx.branchInventoryBalance.findUnique({
      where: {
        tenantId_branchId_itemId: {
          tenantId,
          branchId,
          itemId,
        },
      },
      select: { quantity: true },
    });
    return this.roundQty(this.toNumber(row?.quantity));
  }

  async validateBranchRequirements(
    tx: TxClient,
    params: {
      tenantId: string;
      branchId: string;
      requirements:
        | QtyRequirementMap
        | Array<{ itemId?: string | null; quantity?: unknown }>;
      allowNegative?: boolean;
    },
  ): Promise<{
    shortages: BranchStockShortage[];
  }> {
    const requirements = this.normalizeRequirements(params.requirements);
    if (requirements.size === 0) {
      return { shortages: [] };
    }

    await this.assertBranchBelongsToTenant(
      params.tenantId,
      params.branchId,
      tx,
    );
    const itemIds = Array.from(requirements.keys());
    await this.ensureItemsSeeded(tx, params.tenantId, itemIds);

    const [items, branchBalances, allBranchBalances, branches] =
      await Promise.all([
        tx.item.findMany({
          where: {
            tenantId: params.tenantId,
            id: { in: itemIds },
          },
          select: {
            id: true,
            name: true,
            unit: true,
          },
        }),
        tx.branchInventoryBalance.findMany({
          where: {
            tenantId: params.tenantId,
            branchId: params.branchId,
            itemId: { in: itemIds },
          },
          select: {
            itemId: true,
            quantity: true,
          },
        }),
        tx.branchInventoryBalance.findMany({
          where: {
            tenantId: params.tenantId,
            itemId: { in: itemIds },
            quantity: { gt: 0 },
          },
          select: {
            itemId: true,
            branchId: true,
            quantity: true,
          },
        }),
        tx.branch.findMany({
          where: { tenantId: params.tenantId },
          select: { id: true, name: true },
        }),
      ]);

    const itemMap = new Map(items.map((row) => [row.id, row]));
    const branchMap = new Map(branches.map((row) => [row.id, row]));
    const availableByItem = new Map<string, number>();
    const alternativesByItem = new Map<
      string,
      BranchStockShortage['alternativeBranches']
    >();

    for (const row of branchBalances) {
      availableByItem.set(
        row.itemId,
        this.roundQty(this.toNumber(row.quantity)),
      );
    }

    for (const row of allBranchBalances) {
      if (row.branchId === params.branchId) continue;
      const branch = branchMap.get(row.branchId);
      if (!branch) continue;
      const qty = this.roundQty(this.toNumber(row.quantity));
      if (qty <= 0) continue;
      const list = alternativesByItem.get(row.itemId) || [];
      list.push({
        branchId: row.branchId,
        branchName: branch.name,
        availableQty: qty,
      });
      alternativesByItem.set(row.itemId, list);
    }

    const shortages: BranchStockShortage[] = [];
    for (const [itemId, requiredQty] of requirements.entries()) {
      const item = itemMap.get(itemId);
      if (!item) {
        throw new BadRequestException({
          code: 'ITEM_NOT_FOUND',
          message: `Item not found: ${itemId}`,
        });
      }

      const availableQty = this.roundQty(availableByItem.get(itemId) || 0);
      if (params.allowNegative || availableQty + 0.00001 >= requiredQty) {
        continue;
      }

      const alternativeBranches =
        alternativesByItem
          .get(itemId)
          ?.sort((a, b) => b.availableQty - a.availableQty) || [];

      shortages.push({
        itemId,
        itemName: item.name,
        unit: item.unit,
        requiredQty: this.roundQty(requiredQty),
        availableQty,
        shortageQty: this.roundQty(requiredQty - availableQty),
        projectedStock: this.roundQty(availableQty - requiredQty),
        alternativeBranches,
      });
    }

    return { shortages };
  }

  async applyRequirementMovement(
    tx: TxClient,
    params: {
      tenantId: string;
      branchId: string;
      requirements:
        | QtyRequirementMap
        | Array<{ itemId?: string | null; quantity?: unknown }>;
      direction: 'IN' | 'OUT';
      txnType: InventoryTxnType;
      referenceType: string;
      referenceId?: string | null;
      allowNegative?: boolean;
      metadata?: Prisma.InputJsonValue;
    },
  ) {
    const requirements = this.normalizeRequirements(params.requirements);
    if (requirements.size === 0) return;

    await this.assertBranchBelongsToTenant(
      params.tenantId,
      params.branchId,
      tx,
    );
    const itemIds = Array.from(requirements.keys());
    await this.ensureItemsSeeded(tx, params.tenantId, itemIds);

    for (const [itemId, qty] of requirements.entries()) {
      const safeQty = this.roundQty(Math.max(0, qty));
      if (safeQty <= 0) continue;
      const delta = params.direction === 'OUT' ? -safeQty : safeQty;

      await this.upsertZeroBalanceRow(
        tx,
        params.tenantId,
        params.branchId,
        itemId,
      );

      const updateResult = await tx.branchInventoryBalance.updateMany({
        where: {
          tenantId: params.tenantId,
          branchId: params.branchId,
          itemId,
          ...(delta < 0 && !params.allowNegative
            ? { quantity: { gte: Math.abs(delta) } }
            : {}),
        },
        data: {
          quantity: {
            increment: delta,
          },
        },
      });

      if (updateResult.count === 0) {
        throw new BadRequestException({
          code: 'INSUFFICIENT_BRANCH_STOCK',
          message: 'Branch stock changed while saving. Refresh and retry.',
          branchId: params.branchId,
          itemId,
          requestedQty: safeQty,
        });
      }

      await tx.inventoryLedger.create({
        data: {
          tenantId: params.tenantId,
          branchId: params.branchId,
          itemId,
          txnType: params.txnType,
          quantity: delta,
          referenceType: params.referenceType,
          referenceId: params.referenceId || null,
          metadata: params.metadata,
        },
      });
    }
  }

  async getRoutingDecision(
    tenantId: string,
    issuingBranchId: string,
    requirements:
      | QtyRequirementMap
      | Array<{ itemId?: string | null; quantity?: unknown }>,
  ) {
    const requirementMap = this.normalizeRequirements(requirements);
    if (requirementMap.size === 0) {
      return {
        status: 'SINGLE_INVOICE',
        shortages: [],
        recommendation: null,
      };
    }

    const [tenant, issuingBranch] = await Promise.all([
      this.prisma.tenant.findUnique({
        where: { id: tenantId },
        select: { businessConfig: true },
      }),
      this.prisma.branch.findFirst({
        where: { id: issuingBranchId, tenantId },
        select: { id: true, name: true, code: true },
      }),
    ]);

    if (!issuingBranch) {
      throw new BadRequestException('Issuing branch not found');
    }

    const shortages = await this.prisma.$transaction(async (tx) => {
      const result = await this.validateBranchRequirements(tx, {
        tenantId,
        branchId: issuingBranchId,
        requirements: requirementMap,
        allowNegative: false,
      });
      return result.shortages;
    });

    if (shortages.length === 0) {
      return {
        status: 'SINGLE_INVOICE',
        issuingBranch,
        shortages: [],
        recommendation: null,
      };
    }

    const hasUnserviceable = shortages.some(
      (row) =>
        this.roundQty(
          row.alternativeBranches.reduce(
            (sum, alt) => sum + this.toNumber(alt.availableQty),
            0,
          ),
        ) <
        row.shortageQty - 0.00001,
    );

    if (hasUnserviceable) {
      return {
        status: 'OUT_OF_STOCK',
        issuingBranch,
        shortages,
        recommendation: null,
      };
    }

    const businessConfig =
      tenant?.businessConfig && typeof tenant.businessConfig === 'object'
        ? (tenant.businessConfig as Record<string, unknown>)
        : {};
    const mode = this.normalizeRoutingMode(
      businessConfig.multiBranchRoutingMode || businessConfig.branchRoutingMode,
    );

    return {
      status: 'ROUTING_REQUIRED',
      issuingBranch,
      shortages,
      recommendation:
        mode === 'PREFER_MULTI_INVOICE' ? 'MULTI_INVOICE' : 'TRANSFER',
    };
  }

  private buildTransferNumber() {
    const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    return `TRF-${datePart}-${randomUUID().slice(0, 8).toUpperCase()}`;
  }

  async createStockTransfer(
    tenantId: string,
    payload: {
      fromBranchId?: string;
      toBranchId?: string;
      reason?: string;
      autoReceive?: boolean;
      items?: Array<{ itemId?: string; quantity?: unknown }>;
    },
    actor?: TransferActor,
  ) {
    const fromBranchId = String(payload?.fromBranchId || '').trim();
    const toBranchId = String(payload?.toBranchId || '').trim();
    const reason = String(payload?.reason || '').trim() || null;
    const autoReceive = Boolean(payload?.autoReceive);
    const requirements = this.normalizeRequirements(
      Array.isArray(payload?.items)
        ? payload.items.map((row) => ({
            itemId: String(row?.itemId || '').trim(),
            quantity: row?.quantity,
          }))
        : [],
    );

    if (!fromBranchId || !toBranchId) {
      throw new BadRequestException('fromBranchId and toBranchId are required');
    }
    if (fromBranchId === toBranchId) {
      throw new BadRequestException(
        'From and to branch cannot be the same for stock transfer',
      );
    }
    if (requirements.size === 0) {
      throw new BadRequestException('At least one transfer item is required');
    }

    return this.prisma.$transaction(async (tx) => {
      await this.assertBranchBelongsToTenant(tenantId, fromBranchId, tx);
      await this.assertBranchBelongsToTenant(tenantId, toBranchId, tx);
      const itemIds = Array.from(requirements.keys());
      const validItems = await tx.item.findMany({
        where: {
          tenantId,
          id: { in: itemIds },
        },
        select: { id: true, name: true },
      });
      if (validItems.length !== itemIds.length) {
        const validSet = new Set(validItems.map((row) => row.id));
        const missingIds = itemIds.filter((itemId) => !validSet.has(itemId));
        throw new BadRequestException({
          code: 'ITEM_NOT_FOUND',
          message: 'One or more transfer products are invalid',
          missingIds,
        });
      }

      const validation = await this.validateBranchRequirements(tx, {
        tenantId,
        branchId: fromBranchId,
        requirements,
        allowNegative: false,
      });
      if (validation.shortages.length > 0) {
        throw new BadRequestException({
          code: 'INSUFFICIENT_SOURCE_BRANCH_STOCK',
          message: 'Insufficient stock in source branch for transfer',
          shortages: validation.shortages,
        });
      }

      const transfer = await tx.stockTransfer.create({
        data: {
          tenantId,
          transferNo: this.buildTransferNumber(),
          fromBranchId,
          toBranchId,
          reason,
          status: StockTransferStatus.PENDING,
          dispatchedAt: new Date(),
          initiatedById: actor?.id || null,
          items: {
            create: Array.from(requirements.entries()).map(
              ([itemId, quantity]) => ({
                itemId,
                quantity: this.roundQty(quantity),
              }),
            ),
          },
        },
        include: {
          items: true,
          fromBranch: {
            select: { id: true, name: true, code: true },
          },
          toBranch: {
            select: { id: true, name: true, code: true },
          },
        },
      });

      await this.applyRequirementMovement(tx, {
        tenantId,
        branchId: fromBranchId,
        requirements,
        direction: 'OUT',
        txnType: InventoryTxnType.TRANSFER_OUT,
        referenceType: 'STOCK_TRANSFER',
        referenceId: transfer.id,
        allowNegative: false,
        metadata: {
          transferNo: transfer.transferNo,
          fromBranchId,
          toBranchId,
        } as Prisma.InputJsonValue,
      });

      if (autoReceive) {
        await this.applyRequirementMovement(tx, {
          tenantId,
          branchId: toBranchId,
          requirements,
          direction: 'IN',
          txnType: InventoryTxnType.TRANSFER_IN,
          referenceType: 'STOCK_TRANSFER',
          referenceId: transfer.id,
          metadata: {
            transferNo: transfer.transferNo,
            fromBranchId,
            toBranchId,
          } as Prisma.InputJsonValue,
        });

        return tx.stockTransfer.update({
          where: { id: transfer.id },
          data: {
            status: StockTransferStatus.RECEIVED,
            receivedAt: new Date(),
            receivedById: actor?.id || null,
          },
          include: {
            items: {
              include: {
                item: {
                  select: { id: true, name: true, sku: true, unit: true },
                },
              },
            },
            fromBranch: {
              select: { id: true, name: true, code: true },
            },
            toBranch: {
              select: { id: true, name: true, code: true },
            },
            initiatedBy: {
              select: { id: true, email: true, phone: true },
            },
            receivedBy: {
              select: { id: true, email: true, phone: true },
            },
          },
        });
      }

      return transfer;
    });
  }

  async receiveStockTransfer(
    tenantId: string,
    transferId: string,
    actor?: TransferActor,
  ) {
    const normalizedTransferId = String(transferId || '').trim();
    if (!normalizedTransferId) {
      throw new BadRequestException('transferId is required');
    }

    return this.prisma.$transaction(async (tx) => {
      const transfer = await tx.stockTransfer.findFirst({
        where: {
          id: normalizedTransferId,
          tenantId,
        },
        include: {
          items: true,
        },
      });

      if (!transfer) {
        throw new NotFoundException('Stock transfer not found');
      }
      if (transfer.status !== StockTransferStatus.PENDING) {
        throw new BadRequestException(
          'Only pending stock transfers can be received',
        );
      }

      const requirements = this.normalizeRequirements(
        transfer.items.map((row) => ({
          itemId: row.itemId,
          quantity: row.quantity,
        })),
      );

      await this.applyRequirementMovement(tx, {
        tenantId,
        branchId: transfer.toBranchId,
        requirements,
        direction: 'IN',
        txnType: InventoryTxnType.TRANSFER_IN,
        referenceType: 'STOCK_TRANSFER',
        referenceId: transfer.id,
        metadata: {
          transferNo: transfer.transferNo,
          fromBranchId: transfer.fromBranchId,
          toBranchId: transfer.toBranchId,
        } as Prisma.InputJsonValue,
      });

      return tx.stockTransfer.update({
        where: { id: transfer.id },
        data: {
          status: StockTransferStatus.RECEIVED,
          receivedAt: new Date(),
          receivedById: actor?.id || null,
        },
        include: {
          items: {
            include: {
              item: {
                select: { id: true, name: true, sku: true, unit: true },
              },
            },
          },
          fromBranch: {
            select: { id: true, name: true, code: true },
          },
          toBranch: {
            select: { id: true, name: true, code: true },
          },
          initiatedBy: {
            select: { id: true, email: true, phone: true },
          },
          receivedBy: {
            select: { id: true, email: true, phone: true },
          },
        },
      });
    });
  }

  async listStockTransfers(tenantId: string, query: any) {
    const statusRaw = String(query?.status || 'ALL')
      .trim()
      .toUpperCase();
    const status =
      statusRaw === 'PENDING' ||
      statusRaw === 'RECEIVED' ||
      statusRaw === 'CANCELLED'
        ? statusRaw
        : 'ALL';
    const pageRaw = Number(query?.page ?? 1);
    const limitRaw = Number(query?.limit ?? 20);
    const page =
      Number.isFinite(pageRaw) && pageRaw > 0 ? Math.floor(pageRaw) : 1;
    const limit = Number.isFinite(limitRaw)
      ? Math.min(100, Math.max(5, Math.floor(limitRaw)))
      : 20;
    const skip = (page - 1) * limit;

    const where: Prisma.StockTransferWhereInput = {
      tenantId,
      ...(status !== 'ALL' ? { status: status as StockTransferStatus } : {}),
    };

    const [total, rows] = await Promise.all([
      this.prisma.stockTransfer.count({ where }),
      this.prisma.stockTransfer.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }],
        skip,
        take: limit,
        include: {
          fromBranch: {
            select: { id: true, name: true, code: true },
          },
          toBranch: {
            select: { id: true, name: true, code: true },
          },
          items: {
            include: {
              item: {
                select: { id: true, name: true, sku: true, unit: true },
              },
            },
          },
          initiatedBy: {
            select: { id: true, email: true, phone: true },
          },
          receivedBy: {
            select: { id: true, email: true, phone: true },
          },
        },
      }),
    ]);

    return {
      page,
      limit,
      total,
      hasMore: skip + rows.length < total,
      items: rows,
    };
  }
}
