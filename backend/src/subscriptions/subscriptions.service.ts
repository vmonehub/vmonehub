import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

type CapabilitySource = 'plan' | 'addon' | 'override' | 'none';

@Injectable()
export class SubscriptionsService {
  constructor(private prisma: PrismaService) {}

  private getDbClient(tx?: Prisma.TransactionClient) {
    return tx ?? this.prisma;
  }

  private static readonly FEATURE_ALIAS_MAP: Record<string, string> = {
    basic_customer: 'contacts_basic',
    advanced_supplier: 'contacts_advanced',
    basic_purchase: 'purchases_basic',
    advanced_purchase: 'purchases_advanced',
    expense_management: 'expenses_basic',
    basic_inventory: 'inventory_basic',
    advanced_inventory: 'inventory_advanced',
    basic_reports: 'reports_basic',
    advanced_reports: 'reports_advanced',
  };

  private static readonly IMPLIED_FEATURES: Record<string, string[]> = {
    contacts_advanced: ['contacts_basic', 'contacts_bulk_import'],
    purchases_advanced: ['purchases_basic'],
    expenses_advanced: ['expenses_basic'],
    inventory_advanced: ['inventory_basic', 'inventory_bulk_import'],
    reports_advanced: ['reports_basic'],
  };

  private static readonly DEFAULT_CAPABILITY_KEYS = [
    'contacts_basic',
    'contacts_advanced',
    'contacts_bulk_import',
    'purchases_basic',
    'purchases_advanced',
    'expenses_basic',
    'expenses_advanced',
    'inventory_basic',
    'inventory_advanced',
    'inventory_bulk_import',
    'reports_basic',
    'reports_advanced',
  ];

  private resolveFeatureKey(featureKey: string): string {
    const key = String(featureKey || '').trim();
    return SubscriptionsService.FEATURE_ALIAS_MAP[key] || key;
  }

  private applyImpliedFeatures(
    features: Record<string, boolean>,
    sources: Record<string, CapabilitySource>,
  ) {
    for (const [advancedKey, impliedKeys] of Object.entries(
      SubscriptionsService.IMPLIED_FEATURES,
    )) {
      if (!features[advancedKey]) continue;
      for (const impliedKey of impliedKeys) {
        if (features[impliedKey]) continue;
        features[impliedKey] = true;
        if (!sources[impliedKey] || sources[impliedKey] === 'none') {
          sources[impliedKey] = sources[advancedKey] || 'plan';
        }
      }
    }
  }

  private parseOverrideFeatures(
    raw: unknown,
  ): {
    enabled: string[];
    disabled: string[];
  } {
    if (!raw) return { enabled: [], disabled: [] };

    if (Array.isArray(raw)) {
      return {
        enabled: raw.map((f) => this.resolveFeatureKey(String(f))).filter(Boolean),
        disabled: [],
      };
    }

    if (typeof raw === 'object') {
      const enabled: string[] = [];
      const disabled: string[] = [];
      for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
        const resolved = this.resolveFeatureKey(k);
        if (!resolved) continue;
        if (Boolean(v)) enabled.push(resolved);
        else disabled.push(resolved);
      }
      return { enabled, disabled };
    }

    return { enabled: [], disabled: [] };
  }

  private async loadTenantEntitlementContext(tenantId: string) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      include: {
        overrides: true,
        subscription: {
          include: {
            plan: {
              include: {
                features: true,
              },
            },
            addOns: {
              include: {
                addOn: {
                  include: {
                    features: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!tenant) throw new NotFoundException('Tenant not found');
    return tenant;
  }

  private isActiveTrial(tenant: {
    isTrial?: boolean | null;
    trialEndDate?: Date | null;
    trialExpired?: boolean | null;
  }) {
    if (!tenant?.isTrial) return false;
    if (tenant?.trialExpired) return false;
    if (!tenant?.trialEndDate) return true;
    return new Date(tenant.trialEndDate).getTime() >= Date.now();
  }

  async getCapabilities(tenantId: string) {
    const tenant = await this.loadTenantEntitlementContext(tenantId);

    const features: Record<string, boolean> = {};
    const sources: Record<string, CapabilitySource> = {};

    for (const key of SubscriptionsService.DEFAULT_CAPABILITY_KEYS) {
      features[key] = false;
      sources[key] = 'none';
    }

    // Trial tenants get full module access regardless of plan/add-ons.
    if (this.isActiveTrial(tenant as any)) {
      for (const key of SubscriptionsService.DEFAULT_CAPABILITY_KEYS) {
        features[key] = true;
        sources[key] = 'override';
      }
      return {
        features,
        sources,
        limits: {
          userLimit: 50,
          branchLimit: 20,
          invoiceLimit: 100,
        },
      };
    }

    for (const planFeature of tenant.subscription?.plan?.features || []) {
      const key = this.resolveFeatureKey(planFeature.featureKey);
      features[key] = Boolean(planFeature.isEnabled);
      sources[key] = planFeature.isEnabled ? 'plan' : 'none';
    }

    const isEnterprisePlan =
      String(tenant.subscription?.plan?.name || '').toLowerCase() === 'enterprise';
    if (isEnterprisePlan) {
      for (const key of SubscriptionsService.DEFAULT_CAPABILITY_KEYS) {
        features[key] = true;
        if (sources[key] === 'none') {
          sources[key] = 'plan';
        }
      }
    }

    for (const subscriptionAddon of tenant.subscription?.addOns || []) {
      for (const addOnFeature of subscriptionAddon.addOn?.features || []) {
        const key = this.resolveFeatureKey(addOnFeature.featureKey);
        if (!features[key]) {
          features[key] = true;
          sources[key] = 'addon';
        }
      }
    }

    this.applyImpliedFeatures(features, sources);

    const overrides = this.parseOverrideFeatures(
      tenant.overrides?.overrideFeatures,
    );
    for (const key of overrides.enabled) {
      features[key] = true;
      sources[key] = 'override';
    }
    for (const key of overrides.disabled) {
      features[key] = false;
      sources[key] = 'override';
    }

    const [userLimit, branchLimit, invoiceLimit] = await Promise.all([
      this.getLimit(tenantId, 'user'),
      this.getLimit(tenantId, 'branch'),
      this.getLimit(tenantId, 'invoice'),
    ]);

    return {
      features,
      sources,
      limits: {
        userLimit,
        branchLimit,
        invoiceLimit,
      },
    };
  }

  // 1. Core Feature Access Check
  async checkFeatureAccess(
    tenantId: string,
    featureKey: string,
  ): Promise<boolean> {
    const capabilities = await this.getCapabilities(tenantId);
    const resolved = this.resolveFeatureKey(featureKey);
    return Boolean(capabilities.features[resolved]);
  }

  // 2. Core Limit Check (Users, Branches, Invoices)
  async getLimit(
    tenantId: string,
    limitKey: 'user' | 'branch' | 'invoice',
    tx?: Prisma.TransactionClient,
  ): Promise<number> {
    const db = this.getDbClient(tx);
    const tenant = await db.tenant.findUnique({
      where: { id: tenantId },
      include: {
        overrides: true,
        subscription: {
          include: {
            plan: true,
            addOns: {
              include: {
                addOn: true,
              },
            },
          },
        },
      },
    });

    if (!tenant) throw new NotFoundException('Tenant not found');

    if (this.isActiveTrial(tenant as any)) {
      if (limitKey === 'user') return 50;
      if (limitKey === 'branch') return 20;
      return 100;
    }

    let limit = 0;

    // Base Plan Limit
    if (tenant.subscription?.plan) {
      if (limitKey === 'user') limit = tenant.subscription.plan.userLimit;
      if (limitKey === 'branch') limit = tenant.subscription.plan.branchLimit;
      if (limitKey === 'invoice') limit = tenant.subscription.plan.invoiceLimit;
    }

    // Add-on Boosts (COUNT type add-ons)
    if (tenant.subscription?.addOns) {
      for (const sa of tenant.subscription.addOns) {
        // Only process COUNT type add-ons
        if (sa.addOn.type === 'COUNT') {
          // Scale Pack adds +1 user and +1 branch per purchase
          if (sa.addOn.name.includes('Scale Pack')) {
            if (limitKey === 'user') limit += 1;
            if (limitKey === 'branch') limit += 1;
          }
          // Invoice Booster packs
          if (limitKey === 'invoice') {
            if (sa.addOn.name.includes('+1000')) limit += 1000;
            if (sa.addOn.name.includes('+5000')) limit += 5000;
          }
        }
      }
    }

    // Override (Absolute, overrides everything)
    if (tenant.overrides) {
      if (limitKey === 'user' && tenant.overrides.userLimit !== null)
        return tenant.overrides.userLimit;
      if (limitKey === 'branch' && tenant.overrides.branchLimit !== null)
        return tenant.overrides.branchLimit;
      if (limitKey === 'invoice' && tenant.overrides.invoiceLimit !== null)
        return tenant.overrides.invoiceLimit;
    }

    return limit;
  }

  async getUsage(
    tenantId: string,
    tx?: Prisma.TransactionClient,
  ): Promise<{
    users: number;
    branches: number;
    invoices: number;
  }> {
    const db = this.getDbClient(tx);

    const [users, branches, invoices] = await Promise.all([
      db.user.count({ where: { tenantId } }),
      db.branch.count({ where: { tenantId } }),
      db.invoice.count({ where: { tenantId } }),
    ]);

    return { users, branches, invoices };
  }

  async assertLimitAvailable(
    tenantId: string,
    limitKey: 'user' | 'branch' | 'invoice',
    increment = 1,
    tx?: Prisma.TransactionClient,
  ): Promise<{
    limit: number;
    current: number;
    projected: number;
  }> {
    if (increment <= 0) {
      const limit = await this.getLimit(tenantId, limitKey, tx);
      const usage = await this.getUsage(tenantId, tx);
      const current =
        limitKey === 'user'
          ? usage.users
          : limitKey === 'branch'
            ? usage.branches
            : usage.invoices;
      return { limit, current, projected: current };
    }

    const limit = await this.getLimit(tenantId, limitKey, tx);
    const usage = await this.getUsage(tenantId, tx);
    const current =
      limitKey === 'user'
        ? usage.users
        : limitKey === 'branch'
          ? usage.branches
          : usage.invoices;
    const projected = current + increment;

    // Enterprise can be configured with very high limits. Treat >= 999999 as effectively unlimited.
    const isUnlimited = limit >= 999999;
    if (!isUnlimited && projected > limit) {
      const label =
        limitKey === 'user'
          ? 'User'
          : limitKey === 'branch'
            ? 'Branch'
            : 'Invoice';
      throw new BadRequestException(
        `${label} limit reached (${limit}). Current usage: ${current}.`,
      );
    }

    return { limit, current, projected };
  }
}
