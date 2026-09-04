import { BadRequestException, Injectable } from '@nestjs/common';
import { Prisma, SettingScope } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  ADMIN_GST_MASTER_SECTION,
  normalizeAdminGstMasterConfig,
  resolveTenantDefaultsFromGlobal,
} from '../common/config/gst-master.config';

export const ADMIN_FLAG_DEFAULTS = {
  allowTenantSignup: true,
  allowSalesOnboarding: true,
  enforceAdmin2FA: false,
  requireStrongPassword: true,
  enableAuditLogging: true,
  enableCommissionEngine: true,
  enableReminderAutomation: false,
  enableFeatureFlags: false,
  allowPlanEdits: true,
  readOnlyMode: false,
} as const;

export type AdminFlagKey = keyof typeof ADMIN_FLAG_DEFAULTS;

@Injectable()
export class SettingsService {
  constructor(private prisma: PrismaService) {}

  private isAdminGstMasterSection(scope: SettingScope, section: string) {
    return scope === SettingScope.ADMIN && section === ADMIN_GST_MASTER_SECTION;
  }

  private hasGstMasterChanged(
    previous: {
      rates: number[];
      defaultPrimary: number | null;
      defaultSecondary: number | null;
    } | null,
    next: {
      rates: number[];
      defaultPrimary: number | null;
      defaultSecondary: number | null;
    },
  ) {
    if (!previous) return true;
    if (previous.defaultPrimary !== next.defaultPrimary) return true;
    if (previous.defaultSecondary !== next.defaultSecondary) return true;
    if (previous.rates.length !== next.rates.length) return true;
    for (let i = 0; i < previous.rates.length; i += 1) {
      if (previous.rates[i] !== next.rates[i]) return true;
    }
    return false;
  }

  private parseScope(scope: string): SettingScope {
    const normalized = String(scope || '').toUpperCase();
    if (normalized === 'ADMIN') return SettingScope.ADMIN;
    if (normalized === 'TENANT') return SettingScope.TENANT;
    if (normalized === 'SALES_EXECUTIVE') return SettingScope.SALES_EXECUTIVE;
    throw new BadRequestException('Invalid settings scope');
  }

  async getSection(scope: string, section: string) {
    const settingScope = this.parseScope(scope);
    if (this.isAdminGstMasterSection(settingScope, section)) {
      const setting = await this.prisma.platformSetting.findUnique({
        where: {
          scope_section: { scope: SettingScope.ADMIN, section },
        },
        select: {
          scope: true,
          section: true,
          data: true,
          updatedAt: true,
          updatedById: true,
          updatedBy: {
            select: {
              id: true,
              email: true,
              role: true,
            },
          },
        },
      });

      if (!setting) {
        return {
          scope: SettingScope.ADMIN,
          section,
          data: null,
          updatedAt: null,
          updatedById: null,
          updatedBy: null,
        };
      }

      return {
        ...setting,
        data: normalizeAdminGstMasterConfig(setting.data),
      };
    }

    return this.prisma.platformSetting.findUnique({
      where: { scope_section: { scope: settingScope, section } },
      select: { scope: true, section: true, data: true, updatedAt: true },
    });
  }

  async saveSection(
    scope: string,
    section: string,
    data: Record<string, any>,
    updatedById?: string,
  ) {
    const settingScope = this.parseScope(scope);
    if (settingScope === SettingScope.ADMIN && !updatedById) {
      throw new BadRequestException(
        'updatedById is required for admin settings updates',
      );
    }
    if (this.isAdminGstMasterSection(settingScope, section)) {
      const existing = await this.prisma.platformSetting.findUnique({
        where: { scope_section: { scope: settingScope, section } },
        select: { data: true },
      });
      const previousData = existing
        ? normalizeAdminGstMasterConfig(existing.data)
        : null;
      const normalizedData = normalizeAdminGstMasterConfig(data);
      if (normalizedData.rates.length === 0) {
        throw new BadRequestException(
          'At least one GST rate is required in global GST master',
        );
      }
      const normalizedJsonData =
        normalizedData as unknown as Prisma.InputJsonValue;
      const saved = await this.prisma.platformSetting.upsert({
        where: { scope_section: { scope: settingScope, section } },
        update: {
          data: normalizedJsonData,
          updatedById,
        },
        create: {
          scope: settingScope,
          section,
          data: normalizedJsonData,
          updatedById,
        },
        select: {
          id: true,
          scope: true,
          section: true,
          data: true,
          updatedAt: true,
          updatedById: true,
          updatedBy: {
            select: {
              id: true,
              email: true,
              role: true,
            },
          },
        },
      });

      const syncedTenants = await this.syncTenantGstMaster(normalizedData);

      if (this.hasGstMasterChanged(previousData, normalizedData)) {
        await this.prisma.auditLog.create({
          data: {
            userId: updatedById || null,
            action: 'GST_MASTER_UPDATED',
            entity: 'PlatformSetting',
            entityId: saved.id,
            details: {
              scope: settingScope,
              section,
              previous: previousData,
              next: normalizedData,
              syncedTenantCount: syncedTenants,
              changedAt: new Date().toISOString(),
            } as unknown as Prisma.InputJsonValue,
          },
        });
      }

      return {
        ...saved,
        data: normalizedData,
      };
    }

    return this.prisma.platformSetting.upsert({
      where: { scope_section: { scope: settingScope, section } },
      update: {
        data,
        updatedById,
      },
      create: {
        scope: settingScope,
        section,
        data,
        updatedById,
      },
      select: {
        scope: true,
        section: true,
        data: true,
        updatedAt: true,
        updatedById: true,
      },
    });
  }

  private async syncTenantGstMaster(globalConfig: {
    rates: number[];
    defaultPrimary: number | null;
    defaultSecondary: number | null;
  }) {
    const tenants = await this.prisma.tenant.findMany({
      select: { id: true, businessConfig: true },
    });

    let updatedCount = 0;

    for (const tenant of tenants) {
      const currentBusinessConfig =
        tenant.businessConfig && typeof tenant.businessConfig === 'object'
          ? (tenant.businessConfig as Record<string, unknown>)
          : {};
      const { primary, secondary } = resolveTenantDefaultsFromGlobal(
        globalConfig,
        currentBusinessConfig.defaultGstRate,
        currentBusinessConfig.defaultGstRateSecondary,
      );

      const nextBusinessConfig = {
        ...currentBusinessConfig,
        gstRates: globalConfig.rates,
        defaultGstRate: primary,
        defaultGstRateSecondary: secondary,
      };

      await this.prisma.tenant.update({
        where: { id: tenant.id },
        data: { businessConfig: nextBusinessConfig },
      });
      updatedCount += 1;
    }

    return updatedCount;
  }

  async getAdminFlags() {
    const setting = await this.prisma.platformSetting.findUnique({
      where: {
        scope_section: { scope: SettingScope.ADMIN, section: 'admin-controls' },
      },
      select: { data: true },
    });

    const raw =
      setting && setting.data && typeof setting.data === 'object'
        ? (setting.data as Record<string, unknown>)
        : {};

    return {
      ...ADMIN_FLAG_DEFAULTS,
      ...raw,
    } as Record<AdminFlagKey, boolean>;
  }

  async isAdminFlagEnabled(flag: AdminFlagKey) {
    const flags = await this.getAdminFlags();
    return Boolean(flags[flag]);
  }

  async getGstMasterAuditLogs(limit = 20) {
    const safeLimit = Number.isFinite(limit)
      ? Math.max(1, Math.min(100, Math.trunc(limit)))
      : 20;

    const logs = await this.prisma.auditLog.findMany({
      where: {
        action: 'GST_MASTER_UPDATED',
        entity: 'PlatformSetting',
      },
      orderBy: { createdAt: 'desc' },
      take: safeLimit,
      include: {
        user: {
          select: {
            id: true,
            email: true,
            role: true,
          },
        },
      },
    });

    return logs.map((log) => {
      const details =
        log.details && typeof log.details === 'object'
          ? (log.details as Record<string, unknown>)
          : {};
      return {
        id: log.id,
        action: log.action,
        entity: log.entity,
        entityId: log.entityId,
        createdAt: log.createdAt,
        actor: {
          id: log.user?.id || null,
          email: log.user?.email || null,
          role: log.user?.role || null,
        },
        previous:
          details.previous && typeof details.previous === 'object'
            ? details.previous
            : null,
        next:
          details.next && typeof details.next === 'object'
            ? details.next
            : null,
        syncedTenantCount:
          typeof details.syncedTenantCount === 'number'
            ? details.syncedTenantCount
            : null,
        changedAt:
          typeof details.changedAt === 'string' ? details.changedAt : null,
      };
    });
  }
}
