import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateSystemAlertDto } from './dto/create-system-alert.dto';
import { UpdateSystemAlertDto } from './dto/update-system-alert.dto';

type AnyPrisma = any;

@Injectable()
export class SystemAlertsService {
  constructor(private readonly prisma: PrismaService) {}

  private get db(): AnyPrisma {
    return this.prisma as AnyPrisma;
  }

  async create(dto: CreateSystemAlertDto, adminUserId: string) {
    return this.db.systemAlert.create({
      data: {
        title: dto.title,
        message: dto.message,
        severity: dto.severity,
        displayType: dto.displayType,
        forceLogout: dto.forceLogout ?? false,
        countdownMinutes: dto.countdownMinutes ?? null,
        startTime: dto.startTime ? new Date(dto.startTime) : null,
        endTime: dto.endTime ? new Date(dto.endTime) : null,
        targetProduct: dto.targetProduct ?? 'all',
        targetTenants: dto.targetTenants ?? [],
        isActive: false,
        isDeleted: false,
        createdByAdminId: adminUserId,
      },
    });
  }

  async update(id: string, dto: UpdateSystemAlertDto) {
    await this.findOrFail(id);
    const data: Record<string, unknown> = {};
    if (dto.title !== undefined) data.title = dto.title;
    if (dto.message !== undefined) data.message = dto.message;
    if (dto.severity !== undefined) data.severity = dto.severity;
    if (dto.displayType !== undefined) data.displayType = dto.displayType;
    if (dto.forceLogout !== undefined) data.forceLogout = dto.forceLogout;
    if (dto.countdownMinutes !== undefined)
      data.countdownMinutes = dto.countdownMinutes;
    if (dto.startTime !== undefined)
      data.startTime = dto.startTime ? new Date(dto.startTime) : null;
    if (dto.endTime !== undefined)
      data.endTime = dto.endTime ? new Date(dto.endTime) : null;
    if (dto.targetProduct !== undefined) data.targetProduct = dto.targetProduct;
    if (dto.targetTenants !== undefined) data.targetTenants = dto.targetTenants;

    const [updated] = await this.db.$transaction([
      this.db.systemAlert.update({ where: { id }, data }),
      // Reset "shown" state for all tenants so the updated alert
      // (especially force-logout alerts) appears as a fresh popup.
      this.db.systemAlertRead.deleteMany({ where: { alertId: id } }),
    ]);
    return updated;
  }

  async activate(id: string) {
    await this.findOrFail(id);
    return this.db.systemAlert.update({
      where: { id },
      data: { isActive: true },
    });
  }

  async deactivate(id: string) {
    await this.findOrFail(id);
    return this.db.systemAlert.update({
      where: { id },
      data: { isActive: false },
    });
  }

  async softDelete(id: string) {
    await this.findOrFail(id);
    return this.db.systemAlert.update({
      where: { id },
      data: { isActive: false, isDeleted: true },
    });
  }

  async listAdmin(status?: string) {
    const now = new Date();
    const baseWhere: Record<string, unknown> = { isDeleted: false };

    let where: Record<string, unknown> = { ...baseWhere };

    if (status === 'active') {
      where = {
        ...baseWhere,
        isActive: true,
        OR: [
          { startTime: null, endTime: null },
          { startTime: { lte: now }, endTime: null },
          { startTime: null, endTime: { gte: now } },
          { startTime: { lte: now }, endTime: { gte: now } },
        ],
      };
    } else if (status === 'scheduled') {
      where = { ...baseWhere, isActive: true, startTime: { gt: now } };
    } else if (status === 'expired') {
      where = { ...baseWhere, endTime: { lt: now } };
    } else if (status === 'disabled') {
      where = { ...baseWhere, isActive: false };
    }

    const items = await this.db.systemAlert.findMany({
      where,
      orderBy: { createdAt: 'desc' },
    });

    return items.map((a: Record<string, unknown>) =>
      this.serializeWithStatus(a),
    );
  }

  async getActiveForTenant(tenantId: string, product = 'vmbillx') {
    const now = new Date();
    const alerts = await this.db.systemAlert.findMany({
      where: {
        isActive: true,
        isDeleted: false,
        OR: [
          { startTime: null, endTime: null },
          { startTime: { lte: now }, endTime: null },
          { startTime: null, endTime: { gte: now } },
          { startTime: { lte: now }, endTime: { gte: now } },
        ],
        AND: [
          {
            OR: [{ targetProduct: 'all' }, { targetProduct: product }],
          },
        ],
      },
      orderBy: [{ severity: 'desc' }, { createdAt: 'desc' }],
    });

    // Filter: empty targetTenants = all tenants
    const applicable = (alerts as Record<string, unknown>[]).filter((a) => {
      const tt = a.targetTenants as string[];
      return tt.length === 0 || tt.includes(tenantId);
    });

    // Fetch read records for this tenant
    const alertIds = applicable.map((a) => a.id as string);
    const reads: Record<string, unknown>[] =
      alertIds.length > 0
        ? await this.db.systemAlertRead.findMany({
            where: { alertId: { in: alertIds }, tenantId },
          })
        : [];
    const readSet = new Set(reads.map((r) => r.alertId as string));

    return applicable.map((a) => ({
      id: a.id,
      title: a.title,
      message: a.message,
      severity: a.severity,
      displayType: a.displayType,
      forceLogout: a.forceLogout,
      countdownMinutes: a.countdownMinutes,
      targetProduct: a.targetProduct,
      endTime: a.endTime,
      hasBeenShown: readSet.has(a.id as string),
    }));
  }

  async markRead(alertId: string, tenantId: string) {
    await this.db.systemAlertRead.upsert({
      where: { alertId_tenantId: { alertId, tenantId } },
      create: { alertId, tenantId, shownAt: new Date(), readAt: new Date() },
      update: { readAt: new Date() },
    });
    return { ok: true };
  }

  private async findOrFail(id: string) {
    const alert = await this.db.systemAlert.findFirst({
      where: { id, isDeleted: false },
    });
    if (!alert) throw new NotFoundException(`System alert ${id} not found.`);
    return alert;
  }

  private serializeWithStatus(a: Record<string, unknown>) {
    const now = new Date();
    const endTime = a.endTime ? new Date(a.endTime as string) : null;
    const startTime = a.startTime ? new Date(a.startTime as string) : null;
    let statusLabel: 'active' | 'scheduled' | 'expired' | 'disabled';
    if (!a.isActive) {
      statusLabel = 'disabled';
    } else if (endTime && endTime < now) {
      statusLabel = 'expired';
    } else if (startTime && startTime > now) {
      statusLabel = 'scheduled';
    } else {
      statusLabel = 'active';
    }
    return { ...a, statusLabel };
  }
}
