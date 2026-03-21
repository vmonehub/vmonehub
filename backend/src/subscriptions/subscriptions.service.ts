import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  CapabilitySource,
  DEFAULT_CAPABILITY_KEYS,
  PlanConfigShape,
  getCapabilityMapFromConfig,
  normalizePlanConfig,
  resolveSubscriptionPricing,
} from './subscription-config.util';

type LimitKey = 'user' | 'branch' | 'invoice' | 'ca';

type QuotaKey = 'einvoice' | 'eway';

@Injectable()
export class SubscriptionsService {
  constructor(private prisma: PrismaService) {}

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
    billing_advanced: ['billing_basic'],
    einvoice_advanced: ['einvoice_basic'],
    eway_advanced: ['eway_basic'],
  };

  private getDbClient(tx?: Prisma.TransactionClient) {
    return tx ?? this.prisma;
  }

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

  private parseOverrideFeatures(raw: unknown): {
    enabled: string[];
    disabled: string[];
  } {
    if (!raw) return { enabled: [], disabled: [] };

    if (Array.isArray(raw)) {
      return {
        enabled: raw
          .map((f) => this.resolveFeatureKey(String(f)))
          .filter(Boolean),
        disabled: [],
      };
    }

    if (typeof raw === 'object') {
      const enabled: string[] = [];
      const disabled: string[] = [];
      for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
        const resolved = this.resolveFeatureKey(k);
        if (!resolved) continue;
        if (v) enabled.push(resolved);
        else disabled.push(resolved);
      }
      return { enabled, disabled };
    }

    return { enabled: [], disabled: [] };
  }

  private getOverrideLimits(raw: unknown) {
    if (!raw || typeof raw !== 'object') return {} as Record<string, number>;

    const normalized: Record<string, number> = {};
    for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
      const n = Number(v);
      if (Number.isFinite(n)) {
        normalized[k] = n;
      }
    }
    return normalized;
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

  private async loadTenantEntitlementContext(
    tenantId: string,
    tx?: Prisma.TransactionClient,
  ) {
    const db = this.getDbClient(tx);
    const tenant = await db.tenant.findUnique({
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

  private resolvePlanConfig(
    tenant: Awaited<
      ReturnType<SubscriptionsService['loadTenantEntitlementContext']>
    >,
  ): PlanConfigShape {
    const plan = tenant.subscription?.plan;
    const subscription = tenant.subscription as any;

    const planFeatureKeys = (plan?.features || [])
      .filter((row) => row.isEnabled)
      .map((row) => row.featureKey);
    const addonFeatureKeys = (subscription?.addOns || []).flatMap((row) =>
      (row.addOn?.features || []).map((feature) => feature.featureKey),
    );

    // Prefer live plan config so admin plan edits apply immediately.
    // Keep snapshot as fallback for legacy rows where plan.config may be empty.
    const sourceConfig = plan?.config ?? subscription?.planSnapshot;

    return normalizePlanConfig({
      config: sourceConfig,
      plan: plan
        ? {
            name: plan.name,
            productCode: plan.productCode,
            yearlyPrice: plan.yearlyPrice,
            monthlyPrice: plan.monthlyPrice,
            userLimit: plan.userLimit,
            branchLimit: plan.branchLimit,
            invoiceLimit: plan.invoiceLimit,
          }
        : undefined,
      featureKeys: [...planFeatureKeys, ...addonFeatureKeys],
    });
  }

  private getResolvedLimitsFromTenant(
    tenant: Awaited<
      ReturnType<SubscriptionsService['loadTenantEntitlementContext']>
    >,
    config: PlanConfigShape,
  ) {
    if (this.isActiveTrial(tenant as any)) {
      // Trial limits should use plan columns first (admin plan updates sync these),
      // then fall back to config/legacy defaults.
      const plan = tenant.subscription?.plan;
      const rawSnapshot = (tenant.subscription as any)?.planSnapshot;
      const hasSnapshotConfig =
        rawSnapshot &&
        typeof rawSnapshot === 'object' &&
        !Array.isArray(rawSnapshot);
      return {
        userLimit: Math.max(
          1,
          Math.floor(Number(config.limits.users ?? plan?.userLimit ?? 1)),
        ),
        caLimit: Math.max(0, Math.floor(Number(config.limits.caLimit ?? 1))),
        branchLimit: Math.max(
          1,
          Math.floor(Number(config.limits.branches ?? plan?.branchLimit ?? 1)),
        ),
        invoiceLimit: Math.max(
          1,
          Math.floor(
            Number(
              plan?.invoiceLimit ??
                (hasSnapshotConfig
                  ? config.limits.invoicesPerYear
                  : undefined) ??
                100,
            ),
          ),
        ),
      };
    }

    const isEnterprisePlan =
      String(tenant.subscription?.plan?.name || '').toLowerCase() ===
      'enterprise';

    if (isEnterprisePlan) {
      // Enterprise: unlimited invoices; user/branch from overrides or plan
      const userOverride = tenant.overrides?.userLimit;
      const branchOverride = tenant.overrides?.branchLimit;
      return {
        userLimit: Math.max(
          1,
          Math.floor(
            Number(userOverride ?? tenant.subscription?.plan?.userLimit ?? 5),
          ),
        ),
        caLimit: 999999, // Unlimited CA accounts for enterprise
        branchLimit: Math.max(
          1,
          Math.floor(
            Number(
              branchOverride ?? tenant.subscription?.plan?.branchLimit ?? 5,
            ),
          ),
        ),
        invoiceLimit: 999999, // Unlimited for enterprise
      };
    }

    const overrideLimits = this.getOverrideLimits(
      (tenant.overrides as any)?.overrideLimits,
    );

    const userLimitFromOverride =
      Number.isFinite(Number(tenant.overrides?.userLimit)) &&
      tenant.overrides?.userLimit !== null
        ? Number(tenant.overrides?.userLimit)
        : undefined;

    const branchLimitFromOverride =
      Number.isFinite(Number(tenant.overrides?.branchLimit)) &&
      tenant.overrides?.branchLimit !== null
        ? Number(tenant.overrides?.branchLimit)
        : undefined;

    const invoiceLimitFromOverride =
      Number.isFinite(Number(tenant.overrides?.invoiceLimit)) &&
      tenant.overrides?.invoiceLimit !== null
        ? Number(tenant.overrides?.invoiceLimit)
        : undefined;

    const userLimit = Math.max(
      1,
      Math.floor(
        Number(
          userLimitFromOverride ??
            overrideLimits.users ??
            config.limits.users ??
            tenant.subscription?.plan?.userLimit ??
            1,
        ),
      ),
    );

    const branchLimit = Math.max(
      1,
      Math.floor(
        Number(
          branchLimitFromOverride ??
            overrideLimits.branches ??
            config.limits.branches ??
            tenant.subscription?.plan?.branchLimit ??
            1,
        ),
      ),
    );

    const invoiceLimit = Math.max(
      1,
      Math.floor(
        Number(
          invoiceLimitFromOverride ??
            overrideLimits.invoicesPerYear ??
            config.limits.invoicesPerYear ??
            tenant.subscription?.plan?.invoiceLimit ??
            1,
        ),
      ),
    );

    const caLimit = Math.max(
      0,
      Math.floor(
        Number(
          overrideLimits.caLimit ??
            config.limits.caLimit ??
            (tenant.subscription?.plan?.name?.toUpperCase().includes('STARTER')
              ? 0
              : 1),
        ),
      ),
    );

    return {
      userLimit,
      caLimit,
      branchLimit,
      invoiceLimit,
    };
  }

  private getResolvedQuotasFromTenant(
    tenant: Awaited<
      ReturnType<SubscriptionsService['loadTenantEntitlementContext']>
    >,
    config: PlanConfigShape,
  ) {
    if (this.isActiveTrial(tenant as any)) {
      return {
        einvoice: 0,
        eway: 0,
      };
    }

    const overrideLimits = this.getOverrideLimits(
      (tenant.overrides as any)?.overrideLimits,
    );

    const einvoiceLimit = config.modules.einvoice.enabled
      ? Math.max(
          0,
          Math.floor(
            Number(
              overrideLimits.einvoiceMonthlyLimit ??
                config.modules.einvoice.monthlyLimit ??
                0,
            ),
          ),
        )
      : 0;

    const ewayLimit = config.modules.eway.enabled
      ? Math.max(
          0,
          Math.floor(
            Number(
              overrideLimits.ewayMonthlyLimit ??
                config.modules.eway.monthlyLimit ??
                0,
            ),
          ),
        )
      : 0;

    return {
      einvoice: einvoiceLimit,
      eway: ewayLimit,
    };
  }

  private buildDefaultCapabilityState() {
    const features: Record<string, boolean> = {};
    const sources: Record<string, CapabilitySource> = {};

    for (const key of DEFAULT_CAPABILITY_KEYS) {
      features[key] = false;
      sources[key] = 'none';
    }

    return { features, sources };
  }

  async resolveTenantSubscription(tenantId: string) {
    return this.getCapabilities(tenantId);
  }

  async getCapabilities(tenantId: string) {
    const tenant = await this.loadTenantEntitlementContext(tenantId);
    const { features, sources } = this.buildDefaultCapabilityState();
    const config = this.resolvePlanConfig(tenant);

    if (this.isActiveTrial(tenant as any)) {
      for (const key of DEFAULT_CAPABILITY_KEYS) {
        features[key] = true;
        sources[key] = 'override';
      }

      const limits = this.getResolvedLimitsFromTenant(tenant, config);

      return {
        plan: {
          id: tenant.subscription?.plan?.id || null,
          name: tenant.subscription?.plan?.name || 'TRIAL',
          code: 'TRIAL',
        },
        subscription: {
          status: tenant.subscription?.status || 'TRIAL',
          termYears: Number((tenant.subscription as any)?.termYears || 1),
        },
        capabilities: Object.keys(features).filter((key) => features[key]),
        features,
        sources,
        limits,
        quotas: {
          einvoice: 0,
          eway: 0,
        },
        usage: {
          einvoice: 0,
          eway: 0,
        },
      };
    }

    const capabilityMap = getCapabilityMapFromConfig(config, 'plan');
    Object.assign(features, capabilityMap.features);
    Object.assign(sources, capabilityMap.sources);

    // Backward compatibility for older plans that still rely on PlanFeature table.
    for (const planFeature of tenant.subscription?.plan?.features || []) {
      const key = this.resolveFeatureKey(planFeature.featureKey);
      if (!key) continue;
      if (planFeature.isEnabled) {
        features[key] = true;
        if (sources[key] === 'none') sources[key] = 'plan';
      }
    }

    // Backward compatibility for legacy add-on-enabled tenants.
    for (const subscriptionAddon of tenant.subscription?.addOns || []) {
      for (const addOnFeature of subscriptionAddon.addOn?.features || []) {
        const key = this.resolveFeatureKey(addOnFeature.featureKey);
        if (!features[key]) {
          features[key] = true;
          sources[key] = 'addon';
        }
      }
    }

    const isEnterprisePlan =
      String(tenant.subscription?.plan?.name || '').toLowerCase() ===
      'enterprise';
    if (isEnterprisePlan) {
      for (const key of Object.keys(features)) {
        features[key] = true;
        if (sources[key] === 'none') {
          sources[key] = 'plan';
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

    const limits = this.getResolvedLimitsFromTenant(tenant, config);
    const quotas = this.getResolvedQuotasFromTenant(tenant, config);
    const [einvoiceUsed, ewayUsed] = await Promise.all([
      quotas.einvoice > 0 ? this.getQuotaUsage(tenantId, 'einvoice') : 0,
      quotas.eway > 0 ? this.getQuotaUsage(tenantId, 'eway') : 0,
    ]);
    const pricing = resolveSubscriptionPricing(
      config,
      Number((tenant.subscription as any)?.termYears || 1),
    );

    return {
      plan: {
        id: tenant.subscription?.plan?.id || null,
        name: tenant.subscription?.plan?.name || null,
        code:
          config.code ||
          String(tenant.subscription?.plan?.name || '')
            .trim()
            .toUpperCase()
            .replace(/\s+/g, '_') ||
          null,
      },
      subscription: {
        status: tenant.subscription?.status || null,
        termYears: Number((tenant.subscription as any)?.termYears || 1),
        startDate: tenant.subscription?.startDate || null,
        endDate: tenant.subscription?.endDate || null,
      },
      capabilities: Object.keys(features).filter((key) => features[key]),
      features,
      sources,
      limits,
      quotas,
      usage: {
        einvoice: einvoiceUsed,
        eway: ewayUsed,
      },
      pricing: {
        yearlyBasePrice: pricing.yearlyBasePrice,
        terms: pricing.terms,
        termYears: pricing.termYears,
        discountPercent: pricing.discountPercent,
      },
      config,
    };
  }

  async checkFeatureAccess(
    tenantId: string,
    featureKey: string,
  ): Promise<boolean> {
    const capabilities = await this.getCapabilities(tenantId);
    const resolved = this.resolveFeatureKey(featureKey);
    return Boolean(capabilities.features[resolved]);
  }

  async getLimit(
    tenantId: string,
    limitKey: LimitKey,
    tx?: Prisma.TransactionClient,
  ): Promise<number> {
    const tenant = await this.loadTenantEntitlementContext(tenantId, tx);
    const config = this.resolvePlanConfig(tenant);
    const limits = this.getResolvedLimitsFromTenant(tenant, config);

    if (limitKey === 'user') return limits.userLimit;
    if (limitKey === 'ca') return limits.caLimit;
    if (limitKey === 'branch') return limits.branchLimit;
    return limits.invoiceLimit;
  }

  async getUsage(
    tenantId: string,
    tx?: Prisma.TransactionClient,
  ): Promise<{
    users: number;
    cas: number;
    branches: number;
    invoices: number;
  }> {
    const db = this.getDbClient(tx);

    const [users, cas, branches, invoices] = await Promise.all([
      db.tenantUser.count({
        where: { tenantId, role: { in: ['TENANT_ADMIN', 'TENANT_USER'] } },
      }),
      db.tenantUser.count({ where: { tenantId, role: 'TENANT_CA' } }),
      db.branch.count({ where: { tenantId } }),
      db.invoice.count({ where: { tenantId } }),
    ]);

    return { users, cas, branches, invoices };
  }

  async getQuotaLimit(tenantId: string, quotaKey: QuotaKey) {
    const tenant = await this.loadTenantEntitlementContext(tenantId);
    const config = this.resolvePlanConfig(tenant);
    const quotas = this.getResolvedQuotasFromTenant(tenant, config);
    return quotaKey === 'einvoice' ? quotas.einvoice : quotas.eway;
  }

  async getQuotaUsage(
    tenantId: string,
    quotaKey: QuotaKey,
    tx?: Prisma.TransactionClient,
  ) {
    const db = this.getDbClient(tx);
    const now = new Date();
    const month = now.getMonth() + 1;
    const year = now.getFullYear();
    const featureKey =
      quotaKey === 'einvoice' ? 'einvoice_generate' : 'eway_generate';

    const row = await db.featureUsageLog.findUnique({
      where: {
        tenantId_featureKey_month_year: {
          tenantId,
          featureKey,
          month,
          year,
        },
      },
      select: {
        usageCount: true,
      },
    });

    return Number(row?.usageCount || 0);
  }

  async assertQuotaAvailable(
    tenantId: string,
    quotaKey: QuotaKey,
    increment = 1,
    tx?: Prisma.TransactionClient,
  ) {
    if (increment <= 0) {
      return {
        limit: await this.getQuotaLimit(tenantId, quotaKey),
        usage: await this.getQuotaUsage(tenantId, quotaKey, tx),
      };
    }

    const capabilities = await this.getCapabilities(tenantId);
    const requiredCapability =
      quotaKey === 'einvoice' ? 'einvoice_basic' : 'eway_basic';

    if (!capabilities.features[requiredCapability]) {
      throw new ForbiddenException(
        `${quotaKey.toUpperCase()} is not enabled in your current subscription.`,
      );
    }

    const [limit, usage] = await Promise.all([
      this.getQuotaLimit(tenantId, quotaKey),
      this.getQuotaUsage(tenantId, quotaKey, tx),
    ]);

    if (limit <= 0) {
      throw new ForbiddenException(
        `${quotaKey.toUpperCase()} quota is not configured for this plan.`,
      );
    }

    const projected = usage + increment;
    if (projected > limit) {
      throw new ForbiddenException('QUOTA_EXCEEDED');
    }

    return { limit, usage, projected };
  }

  async recordQuotaUsage(
    tenantId: string,
    quotaKey: QuotaKey,
    increment = 1,
    tx?: Prisma.TransactionClient,
  ) {
    const db = this.getDbClient(tx);
    const now = new Date();
    const month = now.getMonth() + 1;
    const year = now.getFullYear();
    const featureKey =
      quotaKey === 'einvoice' ? 'einvoice_generate' : 'eway_generate';

    if (increment <= 0) return;

    await db.featureUsageLog.upsert({
      where: {
        tenantId_featureKey_month_year: {
          tenantId,
          featureKey,
          month,
          year,
        },
      },
      update: {
        usageCount: {
          increment,
        },
      },
      create: {
        tenantId,
        featureKey,
        month,
        year,
        usageCount: increment,
      },
    });
  }

  async assertLimitAvailable(
    tenantId: string,
    limitKey: LimitKey,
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
          : limitKey === 'ca'
            ? usage.cas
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
        : limitKey === 'ca'
          ? usage.cas
          : limitKey === 'branch'
            ? usage.branches
            : usage.invoices;
    const projected = current + increment;

    const isUnlimited = limit >= 999999;
    if (!isUnlimited && projected > limit) {
      const label =
        limitKey === 'user'
          ? 'User'
          : limitKey === 'ca'
            ? 'CA Account'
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
