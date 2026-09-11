// @ts-nocheck
import {
  Injectable,
  BadRequestException,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../../../core/prisma/prisma.service';
import { ProductRegistryService } from '../../../core/products/product-registry.service';
import {
  CommissionCalcType,
  CommissionType,
  CommissionStatus,
  PaymentRequest,
  PaymentStatus,
  PayoutStatus,
  Prisma,
  SettingScope,
  SubscriptionStatus,
  TenantStatus,
  GlobalRole,
  TenantRole,
  SalesStatus,
} from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { PaymentService } from './payment.service';
import { SubscriptionsService } from '../../../core/subscriptions/subscriptions.service';
import { TenantAccountsService } from '../../../core/tenant-accounts/tenant-accounts.service';
import { NotificationsService } from '../../../core/notifications/notifications.service';
import {
  CreateSalesExecutiveDto,
  UpdateSalesExecutiveProfileDto,
} from './dto/sales-executive.dto';
import {
  ADMIN_GST_MASTER_SECTION,
  normalizeAdminGstMasterConfig,
  resolveTenantDefaultsFromGlobal,
} from '../../../core/common/config/gst-master.config';
import { getPincodeDetailsFromPostalApi } from '../../../core/common/utils/postal-pincode.util';
import {
  PlanConfigShape,
  getProductLabel,
  normalizePlanConfig,
  normalizeProductCode,
  resolveSubscriptionPricing,
} from '../../../core/subscriptions/subscription-config.util';

@Injectable()
export class SalesService {
  constructor(
    private prisma: PrismaService,
    private paymentService: PaymentService,
    private subscriptionsService: SubscriptionsService,
    private tenantAccountsService: TenantAccountsService,
    private notificationsService: NotificationsService,
    private productRegistry: ProductRegistryService,
  ) {}

  private assertSalesAccess(
    sales: any,
    actor: { id: string; globalRole?: string; role?: string },
  ) {
    console.log(
      '[DEBUG] assertSalesAccess called with actor:',
      JSON.stringify(actor),
    );
    if (!actor) return;
    const globalRole = actor.globalRole || actor.role;
    if (globalRole === GlobalRole.SUPER_ADMIN) return;
    if (sales.userId !== actor.id) {
      throw new ForbiddenException(
        'Access denied to this sales executive profile',
      );
    }
  }

  private getScalarString(value: unknown) {
    if (
      typeof value === 'string' ||
      typeof value === 'number' ||
      typeof value === 'boolean'
    ) {
      return String(value);
    }
    return '';
  }

  private normalizeEmail(email: string) {
    return (email || '').trim().toLowerCase();
  }

  private normalizePhone(phone: string) {
    const cleaned = (phone || '').replace(/[^\d]/g, '');
    if (cleaned.length === 12 && cleaned.startsWith('91')) {
      return cleaned.slice(2);
    }
    return cleaned;
  }

  private normalizeGstin(gstin: string | null | undefined) {
    return (gstin || '').trim().toUpperCase();
  }

  private normalizeStateCode(stateCode: string | null | undefined) {
    const normalized = String(stateCode || '').trim();
    if (!normalized) return '';
    return normalized.padStart(2, '0');
  }

  private normalizePincode(pincode: string | null | undefined) {
    const digits = String(pincode || '').replace(/\D/g, '');
    if (!digits) return '';
    return digits.slice(0, 6);
  }

  private async enforcePincodeAndGstinConsistency(data: {
    pincode?: string;
    stateCode?: string;
    state?: string;
    city?: string;
    gstin?: string;
  }) {
    const normalizedPincode = this.normalizePincode(data.pincode);
    if (data.pincode !== undefined) {
      data.pincode = normalizedPincode || undefined;
    }
    if (normalizedPincode && normalizedPincode.length !== 6) {
      throw new BadRequestException('Pincode must be 6 digits');
    }

    let resolvedStateCode = this.normalizeStateCode(data.stateCode);

    if (normalizedPincode) {
      const pincodeDetails =
        await getPincodeDetailsFromPostalApi(normalizedPincode);

      // Do not block onboarding when Postal API has gaps/timeouts.
      // Enforce state consistency only when Postal API returns a valid mapping.
      if (pincodeDetails) {
        const pincodeStateCode = this.normalizeStateCode(
          pincodeDetails.gstStateCode,
        );

        if (pincodeStateCode) {
          if (resolvedStateCode && resolvedStateCode !== pincodeStateCode) {
            throw new BadRequestException(
              `Selected state code (${resolvedStateCode}) does not match pincode state code (${pincodeStateCode})`,
            );
          }

          resolvedStateCode = pincodeStateCode;
          data.stateCode = pincodeStateCode;
        } else if (resolvedStateCode) {
          data.stateCode = resolvedStateCode;
        }

        if (!String(data.state || '').trim() && pincodeDetails.stateName) {
          data.state = String(pincodeDetails.stateName).trim();
        }
        if (!String(data.city || '').trim() && pincodeDetails.district) {
          data.city = String(pincodeDetails.district).trim();
        }
      } else if (resolvedStateCode) {
        data.stateCode = resolvedStateCode;
      }
    } else if (resolvedStateCode) {
      data.stateCode = resolvedStateCode;
    }

    const normalizedGstin = this.normalizeGstin(data.gstin);
    if (!normalizedGstin) return;

    if (normalizedGstin.length !== 15) {
      throw new BadRequestException('GSTIN must be 15 characters long');
    }

    const gstinStateCode = normalizedGstin.substring(0, 2);
    const expectedStateCode = resolvedStateCode;
    if (expectedStateCode && gstinStateCode !== expectedStateCode) {
      const source = normalizedPincode
        ? `pincode state code (${expectedStateCode})`
        : `selected state (${expectedStateCode})`;
      throw new BadRequestException(
        `GSTIN state code (${gstinStateCode}) doesn't match ${source}`,
      );
    }
  }

  private normalizeAddOnIds(addOnIds?: string[]) {
    if (!Array.isArray(addOnIds)) return [];
    return [
      ...new Set(addOnIds.map((id) => String(id)).filter(Boolean)),
    ].sort();
  }

  private roundToCurrency(value: number) {
    return Math.round((Number(value || 0) + Number.EPSILON) * 100) / 100;
  }

  private normalizeOptionalProductCode(value: unknown) {
    const raw = String(value || '').trim();
    if (!raw) return '';
    return normalizeProductCode(raw);
  }

  private resolveProductContextFromPlanConfig(config: PlanConfigShape | null) {
    const productCode = normalizeProductCode(config?.productCode);
    const productLabel =
      String(config?.productLabel || getProductLabel(productCode)).trim() ||
      getProductLabel(productCode);
    return {
      productCode,
      productLabel,
    };
  }

  private resolveActivationCommissionAdjustment(
    config: PlanConfigShape | null,
  ) {
    const commissionSettings: PlanConfigShape['productSettings']['salesCommission'] =
      config?.productSettings?.salesCommission || {
        activationMultiplier: 1,
        activationFlatBonus: 0,
        renewalMultiplier: 1,
        renewalFlatBonus: 0,
      };
    const activationMultiplierRaw = Number(
      commissionSettings.activationMultiplier ?? 1,
    );
    const activationFlatBonusRaw = Number(
      commissionSettings.activationFlatBonus ?? 0,
    );
    const activationMultiplier = Number.isFinite(activationMultiplierRaw)
      ? Math.max(0, activationMultiplierRaw)
      : 1;
    const activationFlatBonus = Number.isFinite(activationFlatBonusRaw)
      ? Math.max(0, activationFlatBonusRaw)
      : 0;
    return {
      activationMultiplier,
      activationFlatBonus,
    };
  }

  private applyActivationCommissionAdjustment(
    baseCommissionAmount: number,
    config: PlanConfigShape | null,
  ) {
    const adjustment = this.resolveActivationCommissionAdjustment(config);
    const normalizedBase = Number(baseCommissionAmount || 0);
    const adjustedAmount =
      normalizedBase * adjustment.activationMultiplier +
      adjustment.activationFlatBonus;
    return this.roundToCurrency(Math.max(0, adjustedAmount));
  }

  private resolveBusinessBillingConfig(config: PlanConfigShape) {
    const includedBusinesses = Math.max(
      1,
      Math.floor(Number(config.businessAccounts?.includedBusinesses || 1)),
    );
    const additionalBusinessBillingEnabled = Boolean(
      config.businessAccounts?.additionalBusinessBillingEnabled,
    );
    const additionalBusinessYearlyPrice = this.roundToCurrency(
      Math.max(
        0,
        Number(config.businessAccounts?.additionalBusinessYearlyPrice || 0),
      ),
    );

    return {
      includedBusinesses,
      additionalBusinessBillingEnabled,
      additionalBusinessYearlyPrice,
    };
  }

  private async getActiveBusinessCountForEmail(
    email: string,
    tx?: Prisma.TransactionClient,
  ) {
    const normalizedEmail = this.normalizeEmail(email);
    if (!normalizedEmail) return 0;

    const db = tx ?? this.prisma;
    const user = await db.user.findFirst({
      where: {
        email: {
          equals: normalizedEmail,
          mode: 'insensitive',
        },
      },
      select: {
        tenantId: true,
        tenant: {
          select: {
            id: true,
            status: true,
          },
        },
        tenantMemberships: {
          select: {
            tenantId: true,
            tenant: {
              select: {
                id: true,
                status: true,
              },
            },
          },
        },
      },
    });

    if (!user) return 0;

    const activeTenantIds = new Set<string>();
    if (user.tenantId && user.tenant?.status === TenantStatus.ACTIVE) {
      activeTenantIds.add(user.tenantId);
    }

    for (const membership of user.tenantMemberships || []) {
      if (membership.tenant?.status === TenantStatus.ACTIVE) {
        activeTenantIds.add(membership.tenantId);
      }
    }

    return activeTenantIds.size;
  }

  private async getGlobalGstMasterTx(tx: Prisma.TransactionClient) {
    const setting = await tx.platformSetting.findUnique({
      where: {
        scope_section: {
          scope: SettingScope.ADMIN,
          section: ADMIN_GST_MASTER_SECTION,
        },
      },
      select: { data: true },
    });
    if (!setting) {
      throw new BadRequestException(
        'Global GST master is not configured. Update ADMIN > GST Master first.',
      );
    }

    const normalized = normalizeAdminGstMasterConfig(setting.data);
    if (normalized.rates.length === 0) {
      throw new BadRequestException(
        'Global GST master has no GST rates configured.',
      );
    }

    return normalized;
  }

  private buildPaymentIdentityFilters(email: string, phone: string) {
    const identityFilters: Prisma.PaymentRequestWhereInput[] = [];
    const normalizedEmail = this.normalizeEmail(email);
    const normalizedPhone = this.normalizePhone(phone);
    if (normalizedEmail) {
      identityFilters.push({ contactEmail: normalizedEmail });
    }
    if (normalizedPhone) {
      identityFilters.push({ contactPhone: normalizedPhone });
    }
    return identityFilters;
  }

  private async assertGstinOnboardingEligibility(
    tx: Prisma.TransactionClient,
    gstin: string | null | undefined,
  ) {
    const normalizedGstin = this.normalizeGstin(gstin);
    if (!normalizedGstin) return;

    const existingTenant = await tx.tenant.findFirst({
      where: {
        gstin: normalizedGstin,
        status: { not: TenantStatus.REMOVED },
      },
      select: {
        id: true,
        name: true,
        subscription: {
          select: {
            status: true,
            paymentStatus: true,
          },
        },
      },
    });

    if (!existingTenant) return;

    const subscriptionStatus = existingTenant.subscription?.status;
    const paymentStatus = existingTenant.subscription?.paymentStatus;
    const hasActivatedPlan =
      subscriptionStatus === SubscriptionStatus.ACTIVE ||
      subscriptionStatus === SubscriptionStatus.TRIAL ||
      subscriptionStatus === SubscriptionStatus.PAST_DUE;

    if (hasActivatedPlan) {
      throw new BadRequestException(
        'GSTIN already exists. A plan is already activated for this GSTIN.',
      );
    }

    if (
      paymentStatus === PaymentStatus.PAID ||
      paymentStatus === PaymentStatus.VERIFIED
    ) {
      throw new BadRequestException(
        'Activation is pending for this GSTIN. Payment is already received.',
      );
    }

    if (paymentStatus === PaymentStatus.PENDING) {
      throw new BadRequestException(
        'Onboarding for this GSTIN has pending payment. Create a new payment request (or complete existing payment) and retry activation.',
      );
    }

    throw new BadRequestException(
      'GSTIN already exists. Duplicate tenant activation is not allowed.',
    );
  }

  private isConsumedPayment(payment: { metadata: unknown }) {
    const metadata =
      payment.metadata && typeof payment.metadata === 'object'
        ? (payment.metadata as Record<string, unknown>)
        : {};
    return Boolean(metadata.tenantId);
  }

  private isSameOnboardingIntent(
    payment: {
      contactEmail: string;
      contactPhone: string;
      totalAmount: any;
      metadata: unknown;
    },
    intent: {
      contactEmail: string;
      contactPhone: string;
      planId?: string;
      productCode?: string;
      region?: string;
      addOnIds: string[];
      termYears?: number;
    },
  ) {
    const metadata =
      payment.metadata && typeof payment.metadata === 'object'
        ? (payment.metadata as Record<string, unknown>)
        : {};
    const paymentAddOns = this.normalizeAddOnIds(
      Array.isArray(metadata.addOnIds)
        ? (metadata.addOnIds as string[])
        : undefined,
    );
    const paymentProductCode = this.normalizeOptionalProductCode(
      metadata.productCode,
    );
    const intentProductCode = this.normalizeOptionalProductCode(
      intent.productCode,
    );
    const sameProductCode =
      !intentProductCode ||
      !paymentProductCode ||
      paymentProductCode === intentProductCode;

    return (
      this.normalizeEmail(payment.contactEmail) ===
        this.normalizeEmail(intent.contactEmail) &&
      this.normalizePhone(payment.contactPhone) ===
        this.normalizePhone(intent.contactPhone) &&
      this.getScalarString(metadata.type) === 'TENANT_ONBOARDING' &&
      this.getScalarString(metadata.planId) ===
        this.getScalarString(intent.planId) &&
      sameProductCode &&
      this.getScalarString(metadata.region) ===
        this.getScalarString(intent.region) &&
      JSON.stringify(paymentAddOns) === JSON.stringify(intent.addOnIds) &&
      Number(metadata.termYears || 1) === Number(intent.termYears || 1)
    );
  }

  private calculateCommissionAmount(
    baseAmount: number,
    ruleAmount: number,
    calcType: CommissionCalcType,
  ) {
    const normalizedRuleAmount = Number(ruleAmount || 0);
    if (normalizedRuleAmount <= 0) return 0;

    if (calcType === CommissionCalcType.PERCENTAGE) {
      const normalizedBase = Number(baseAmount || 0);
      if (normalizedBase <= 0) return 0;
      return (normalizedBase * normalizedRuleAmount) / 100;
    }

    return normalizedRuleAmount;
  }

  private getActivationBreakdownFromSubscription(subscription: {
    amountPaid: unknown;
    billingCycle?: unknown;
    plan: {
      yearlyPrice: unknown;
      monthlyPrice: unknown;
    } | null;
    addOns: Array<{
      priceAtSubscription: unknown;
      addOn?: {
        priceYearly: unknown;
        priceMonthly: unknown;
        price: unknown;
      } | null;
    }>;
  }) {
    const yearlyPrice = Number(subscription.plan?.yearlyPrice || 0);
    const monthlyPrice = Number(subscription.plan?.monthlyPrice || 0);
    const billingCycle = String(subscription.billingCycle || '')
      .trim()
      .toUpperCase();
    const useMonthly = billingCycle.includes('MONTH');
    const planAmount = useMonthly
      ? monthlyPrice > 0
        ? monthlyPrice
        : yearlyPrice
      : yearlyPrice > 0
        ? yearlyPrice
        : monthlyPrice;
    const addOnAmount = (subscription.addOns || []).reduce(
      (sum, addOnEntry) => {
        const snapshotAmount = Number(addOnEntry.priceAtSubscription || 0);
        if (snapshotAmount > 0) {
          return sum + snapshotAmount;
        }

        const fallbackAmount = useMonthly
          ? Number(addOnEntry.addOn?.priceMonthly || 0) ||
            Number(addOnEntry.addOn?.priceYearly || 0) ||
            Number(addOnEntry.addOn?.price || 0)
          : Number(addOnEntry.addOn?.priceYearly || 0) ||
            Number(addOnEntry.addOn?.priceMonthly || 0) ||
            Number(addOnEntry.addOn?.price || 0);
        return sum + fallbackAmount;
      },
      0,
    );

    const configuredTotal = planAmount + addOnAmount;
    const amountPaid = Number(subscription.amountPaid || 0);
    const contractValue =
      configuredTotal > 0 ? configuredTotal : amountPaid > 0 ? amountPaid : 0;

    return {
      planAmount,
      addOnAmount,
      contractValue,
    };
  }

  private getActivationBaseAmountFromSubscription(subscription: {
    amountPaid: unknown;
    plan: {
      yearlyPrice: unknown;
      monthlyPrice: unknown;
    } | null;
    addOns: Array<{
      priceAtSubscription: unknown;
      addOn?: {
        priceYearly: unknown;
        priceMonthly: unknown;
        price: unknown;
      } | null;
    }>;
  }) {
    return this.getActivationBreakdownFromSubscription(subscription)
      .contractValue;
  }

  private async resolveActivationCommissionAmount(
    tx: Prisma.TransactionClient,
    salesId: string,
    region: 'RURAL' | 'SEMI_URBAN' | 'URBAN',
    contractValue: number,
    planConfig?: PlanConfigShape | null,
  ) {
    const individualRule = await tx.salesCommissionRule.findUnique({
      where: {
        salesId_action: {
          salesId,
          action: CommissionType.ACTIVATION,
        },
      },
    });

    if (individualRule && individualRule.isActive) {
      const baseAmount = this.calculateCommissionAmount(
        contractValue,
        Number(individualRule.amount || 0),
        individualRule.calcType || CommissionCalcType.FIXED,
      );
      return this.applyActivationCommissionAdjustment(
        baseAmount,
        planConfig || null,
      );
    }

    const fallbackRule = await tx.commissionRule.findUnique({
      where: {
        region_action: {
          region: region as any,
          action: 'ACTIVATION',
        },
      },
    });

    const fallbackCalcType =
      (fallbackRule as any)?.calcType === CommissionCalcType.PERCENTAGE
        ? CommissionCalcType.PERCENTAGE
        : CommissionCalcType.FIXED;

    const baseAmount = this.calculateCommissionAmount(
      contractValue,
      Number(fallbackRule?.amount || 0),
      fallbackCalcType,
    );
    return this.applyActivationCommissionAdjustment(
      baseAmount,
      planConfig || null,
    );
  }

  private async backfillZeroActivationCommissions(
    tx: Prisma.TransactionClient,
    options?: {
      salesId?: string;
    },
  ) {
    const where: any = {
      type: CommissionType.ACTIVATION,
      status: {
        in: [CommissionStatus.PENDING, CommissionStatus.APPROVED],
      },
      amount: { lte: 0 },
      tenantId: { not: null },
    };

    if (options?.salesId) {
      where.salesId = options.salesId;
    }

    const candidates = await tx.commission.findMany({
      where,
      select: {
        id: true,
        salesId: true,
        tenantId: true,
        amount: true,
      },
    });

    if (candidates.length === 0) {
      return { scanned: 0, updated: 0 };
    }

    const tenantIds = Array.from(
      new Set(
        candidates
          .map((commission) => String(commission.tenantId || '').trim())
          .filter(Boolean),
      ),
    );
    const salesIds = Array.from(
      new Set(
        candidates
          .map((commission) => String(commission.salesId || '').trim())
          .filter(Boolean),
      ),
    );

    if (tenantIds.length === 0 || salesIds.length === 0) {
      return { scanned: candidates.length, updated: 0 };
    }

    const [subscriptions, salesRules] = await Promise.all([
      tx.subscription.findMany({
        where: {
          tenantId: {
            in: tenantIds,
          },
        },
        include: {
          plan: {
            select: {
              yearlyPrice: true,
              monthlyPrice: true,
            },
          },
          addOns: {
            include: {
              addOn: {
                select: {
                  price: true,
                  priceMonthly: true,
                  priceYearly: true,
                },
              },
            },
          },
        },
      }),
      tx.salesCommissionRule.findMany({
        where: {
          salesId: { in: salesIds },
          action: CommissionType.ACTIVATION,
          isActive: true,
        },
        select: {
          salesId: true,
          amount: true,
          calcType: true,
        },
      }),
    ]);

    const subscriptionByTenantId = new Map(
      subscriptions.map((subscription) => [
        subscription.tenantId,
        subscription,
      ]),
    );
    const salesRuleBySalesId = new Map(
      salesRules.map((rule) => [rule.salesId, rule]),
    );

    const regions = Array.from(
      new Set(subscriptions.map((subscription) => subscription.region)),
    );
    const globalRules =
      regions.length > 0
        ? await tx.commissionRule.findMany({
            where: {
              action: 'ACTIVATION',
              region: {
                in: regions as any,
              },
            },
            select: {
              region: true,
              amount: true,
            },
          })
        : [];
    const globalAmountByRegion = new Map(
      globalRules.map((rule) => [
        String(rule.region),
        Number(rule.amount || 0),
      ]),
    );

    let updated = 0;
    for (const commission of candidates) {
      const tenantId = String(commission.tenantId || '').trim();
      if (!tenantId) continue;

      const subscription = subscriptionByTenantId.get(tenantId);
      if (!subscription) continue;

      const salesRule = salesRuleBySalesId.get(commission.salesId);
      const calcType = salesRule
        ? salesRule.calcType || CommissionCalcType.FIXED
        : CommissionCalcType.FIXED;
      const ruleAmount = salesRule
        ? Number(salesRule.amount || 0)
        : Number(globalAmountByRegion.get(String(subscription.region)) || 0);

      const breakdown =
        this.getActivationBreakdownFromSubscription(subscription);
      const snapshotConfig =
        subscription.planSnapshot &&
        typeof subscription.planSnapshot === 'object'
          ? ({
              productSettings: (
                subscription.planSnapshot as Record<string, unknown>
              ).productSettings,
            } as PlanConfigShape)
          : null;
      const contractValue = breakdown.contractValue;
      const recalculatedBaseAmount = this.calculateCommissionAmount(
        contractValue,
        ruleAmount,
        calcType,
      );
      const recalculatedAmount = this.applyActivationCommissionAdjustment(
        recalculatedBaseAmount,
        snapshotConfig,
      );

      if (recalculatedAmount <= 0) continue;
      const existingAmount = Number(commission.amount || 0);
      const planOnlyBaseAmount = this.calculateCommissionAmount(
        breakdown.planAmount,
        ruleAmount,
        calcType,
      );
      const planOnlyAmount = this.applyActivationCommissionAdjustment(
        planOnlyBaseAmount,
        snapshotConfig,
      );
      const hasAddOnValue = Number(breakdown.addOnAmount || 0) > 0.009;
      const hasZeroAmount = existingAmount <= 0.009;
      const looksLikePlanOnlyPercentage =
        calcType === CommissionCalcType.PERCENTAGE &&
        hasAddOnValue &&
        Math.abs(existingAmount - planOnlyAmount) < 0.01 &&
        recalculatedAmount > existingAmount + 0.01;

      if (!hasZeroAmount && !looksLikePlanOnlyPercentage) continue;

      await tx.commission.update({
        where: { id: commission.id },
        data: {
          amount: recalculatedAmount,
        },
      });
      updated += 1;
    }

    return {
      scanned: candidates.length,
      updated,
    };
  }

  private async backfillZeroActivationCommissionsSafely(options?: {
    salesId?: string;
  }) {
    try {
      await this.prisma.$transaction((tx) =>
        this.backfillZeroActivationCommissions(tx, options),
      );
    } catch (error) {
      console.error('Failed to backfill activation commissions:', error);
    }
  }

  // Used by Admin to creating a Sales Exec profile for a User
  // Used by Admin to creating a Sales Exec profile for a User
  async createProfile(userId: string) {
    return this.prisma.salesExecutive.create({
      data: { userId, name: 'Sales Executive' },
    });
  }

  // Create User + Profile in one go
  async createExecutive(data: CreateSalesExecutiveDto) {
    const email = data.email.trim().toLowerCase();
    const phone = this.normalizePhone(data.phone);

    // Check if email already exists
    const existingEmail = await this.prisma.user.findUnique({
      where: { email },
    });
    if (existingEmail) {
      throw new BadRequestException('Email already exists');
    }

    // Check if phone already exists
    const existingPhone = await this.prisma.user.findUnique({
      where: { phone },
    });
    if (existingPhone) {
      throw new BadRequestException('Phone number already exists');
    }

    const hash = await bcrypt.hash(data.password, 10);

    return this.prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          email,
          passwordHash: hash,
          role: 'SALES_EXECUTIVE',
          phone,
        },
      });

      const profile = await tx.salesExecutive.create({
        data: {
          userId: user.id,
          name: data.name,
          email, // Synced
          phone, // Synced
          street: data.street,
          location: data.location,
          locality: data.locality,
          state: data.state,
          profileImage: data.profileImage,
          profileImageAssetId: data.profileImageAssetId,
          status: 'ACTIVE', // Explicitly set active
        },
      });

      return { user, profile };
    });
  }

  // Update Profile (Self)
  async updateProfile(
    salesId: string,
    data: UpdateSalesExecutiveProfileDto,
    actor?: any,
  ) {
    const sales = await this.prisma.salesExecutive.findUnique({
      where: { id: salesId },
    });
    if (!sales) throw new NotFoundException('Profile not found');
    this.assertSalesAccess(sales, actor);

    // Check uniqueness if changing
    const nextEmail = data.email?.trim().toLowerCase();
    const nextPhone = data.phone ? this.normalizePhone(data.phone) : undefined;

    if (nextEmail && nextEmail !== sales.email) {
      const exists = await this.prisma.user.findUnique({
        where: { email: nextEmail },
      });
      if (exists) throw new BadRequestException('Email already in use');
    }
    if (nextPhone && nextPhone !== sales.phone) {
      const exists = await this.prisma.user.findUnique({
        where: { phone: nextPhone },
      });
      if (exists) throw new BadRequestException('Phone already in use');
    }

    return this.prisma.$transaction(async (tx) => {
      // Update User
      await tx.user.update({
        where: { id: sales.userId },
        data: {
          email: nextEmail,
          phone: nextPhone,
        },
      });

      // Update Sales Profile
      return tx.salesExecutive.update({
        where: { id: salesId },
        data: {
          name: data.name,
          email: nextEmail,
          phone: nextPhone,
        },
      });
    });
  }

  // Change Password
  async changePassword(salesId: string, newPassword: string, actor?: any) {
    const sales = await this.prisma.salesExecutive.findUnique({
      where: { id: salesId },
    });
    if (!sales) throw new NotFoundException('Profile not found');
    this.assertSalesAccess(sales, actor);

    const hash = await bcrypt.hash(newPassword, 10);

    return this.prisma.user.update({
      where: { id: sales.userId },
      data: { passwordHash: hash },
    });
  }

  async updateProfileImage(salesId: string, imageUrl: string, actor?: any) {
    const sales = await this.prisma.salesExecutive.findUnique({
      where: { id: salesId },
    });
    if (!sales) throw new NotFoundException('Profile not found');
    this.assertSalesAccess(sales, actor);

    return this.prisma.salesExecutive.update({
      where: { id: salesId },
      data: { profileImage: imageUrl },
    });
  }

  async updateProfileImageAsset(salesId: string, assetId: string, actor?: any) {
    const sales = await this.prisma.salesExecutive.findUnique({
      where: { id: salesId },
    });
    if (!sales) throw new NotFoundException('Profile not found');
    this.assertSalesAccess(sales, actor);

    return this.prisma.salesExecutive.update({
      where: { id: salesId },
      data: { profileImageAssetId: assetId },
    });
  }

  async findAll() {
    await this.backfillZeroActivationCommissionsSafely();

    const executives = await this.prisma.salesExecutive.findMany({
      include: {
        user: true,
        _count: {
          select: {
            activations: true,
            commissions: true,
          },
        },
        commissions: {
          select: {
            amount: true,
            status: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return executives.map((exec) => {
      const totalEarnings = exec.commissions
        .filter((commission) => commission.status === CommissionStatus.PAID)
        .reduce((sum, commission) => sum + Number(commission.amount || 0), 0);
      const pendingPayout = exec.commissions
        .filter((commission) => commission.status === CommissionStatus.APPROVED)
        .reduce((sum, commission) => sum + Number(commission.amount || 0), 0);

      return {
        ...exec,
        totalEarnings,
        pendingPayout,
      };
    });
  }

  // Activate 7-Day Trial for a Tenant
  async activateTrial(tenantId: string) {
    const date = new Date();
    const endDate = new Date(date);
    endDate.setDate(date.getDate() + 7);

    return this.prisma.tenant.update({
      where: { id: tenantId },
      data: {
        isTrial: true,
        trialStartDate: date,
        trialEndDate: endDate,
        onboardingChoice: 'TRIAL',
        status: 'ACTIVE',
        canCreateInvoice: true,
      },
    });
  }

  // Sales Exec registers a new business on-site
  // Sales Exec or Admin registers a new business on-site
  async registerTenant(
    salesId: string | null | undefined,
    data: {
      name: string;
      businessType: string;
      phone: string;
      planId?: string | null;
      productCode?: string;
      email: string;
      password?: string;
      isTrial?: boolean;
      region?: 'RURAL' | 'SEMI_URBAN' | 'URBAN';
      addOnIds?: string[];
      termYears?: number;
      createdById?: string;
      createdByRole?: GlobalRole | TenantRole | null;
      // Address fields
      street?: string;
      city?: string;
      locality?: string;
      state?: string;
      stateCode?: string;
      pincode?: string;
      gstin?: string;
      paymentRequestId?: string;
      quotationNumber?: string;
      initialBranches?: Array<{
        name: string;
        code?: string;
        address?: string;
        phone?: string;
        email?: string;
        gstin?: string;
      }>;
      initialUsers?: Array<{
        email: string;
        password: string;
        phone?: string;
        role?: 'ADMIN' | 'USER';
        branchId?: string;
        branchCode?: string;
      }>;
    },
  ) {
    if (data.gstin) {
      data.gstin = this.normalizeGstin(data.gstin);
    }
    if (data.stateCode) {
      data.stateCode = this.normalizeStateCode(data.stateCode);
    }
    if (data.pincode) {
      data.pincode = this.normalizePincode(data.pincode);
    }
    if (data.email) {
      data.email = this.normalizeEmail(data.email);
    }

    if (data.gstin && data.gstin.length !== 15) {
      throw new BadRequestException('GSTIN must be 15 characters long');
    }

    const region = data.region || 'RURAL';
    const isTrial = data.isTrial || false;

    await this.enforcePincodeAndGstinConsistency(data);

    const tenant = await this.prisma.$transaction(async (tx) => {
      await this.assertGstinOnboardingEligibility(tx, data.gstin);

      let existingAdminUser: {
        id: string;
        role: GlobalRole | TenantRole;
      } | null = null;

      // Check for existing user email/phone to prevent late transaction failures.
      if (data.email) {
        const existingEmail = await tx.user.findFirst({
          where: {
            email: {
              equals: data.email,
              mode: 'insensitive',
            },
          },
          select: {
            id: true,
            role: true,
          },
        });
        if (existingEmail) {
          if (
            existingEmail.role === GlobalRole.SUPER_ADMIN ||
            existingEmail.role === GlobalRole.SALES_EXECUTIVE
          ) {
            throw new BadRequestException(
              `Email '${data.email}' belongs to a platform account and cannot be used as tenant admin.`,
            );
          }
          existingAdminUser = existingEmail;
        }
      }

      if (data.phone) {
        const existingPhone = await tx.user.findUnique({
          where: { phone: data.phone },
          select: { id: true },
        });
        if (
          existingPhone &&
          (!existingAdminUser || existingPhone.id !== existingAdminUser.id)
        ) {
          throw new BadRequestException(
            `Phone number '${data.phone}' is already registered`,
          );
        }
      }

      let planId = data.planId;
      let selectedPlanName = isTrial ? 'Trial' : null;
      const requestedProductCode = this.normalizeOptionalProductCode(
        data.productCode,
      );
      let selectedProductCode = normalizeProductCode(requestedProductCode);
      let selectedProductLabel = getProductLabel(selectedProductCode);
      let totalAmount = 0;
      const termYears = Math.max(1, Math.floor(Number(data.termYears || 1)));
      let resolvedPlanSnapshot: Prisma.JsonObject | null = null;
      let resolvedPlanConfig: PlanConfigShape | null = null;

      // 0. Verify Pricing & Plan
      if (!isTrial) {
        if (!planId)
          throw new BadRequestException(
            'Plan ID is required for non-trial registration',
          );
        const plan = await tx.plan.findUnique({
          where: { id: planId },
          include: {
            features: true,
          },
        });
        if (!plan)
          throw new NotFoundException(`Plan not found for id: ${planId}`);
        selectedPlanName = plan.name;

        const normalizedPlanConfig = normalizePlanConfig({
          config: plan.config,
          plan: {
            name: plan.name,
            productCode: plan.productCode,
            yearlyPrice: plan.yearlyPrice,
            monthlyPrice: plan.monthlyPrice,
            userLimit: plan.userLimit,
            branchLimit: plan.branchLimit,
            invoiceLimit: plan.invoiceLimit,
          },
          featureKeys: plan.features
            .filter((feature) => feature.isEnabled)
            .map((feature) => feature.featureKey),
        });
        const planProduct =
          this.resolveProductContextFromPlanConfig(normalizedPlanConfig);
        if (
          requestedProductCode &&
          planProduct.productCode !== requestedProductCode
        ) {
          throw new BadRequestException(
            `Plan '${plan.name}' does not belong to product '${requestedProductCode}'.`,
          );
        }
        selectedProductCode = planProduct.productCode;
        selectedProductLabel = planProduct.productLabel;
        const pricingBreakdown = resolveSubscriptionPricing(
          normalizedPlanConfig,
          termYears,
        );
        totalAmount = pricingBreakdown.netAmount;
        resolvedPlanConfig = normalizedPlanConfig;
        resolvedPlanSnapshot =
          normalizedPlanConfig as unknown as Prisma.JsonObject;
      } else {
        // Trial onboarding must always bind to a dedicated Trial plan.
        // This avoids UI confusion where trial tenants appear as Starter.
        const targetTrialProductCode = normalizeProductCode(
          requestedProductCode || selectedProductCode,
        );
        const trialPlans = await tx.plan.findMany({
          where: { name: { equals: 'Trial', mode: 'insensitive' } },
          include: {
            features: true,
          },
        });
        let trialPlan =
          trialPlans.find((candidate) => {
            const candidateConfig =
              candidate.config && typeof candidate.config === 'object'
                ? (candidate.config as Record<string, unknown>)
                : {};
            return (
              normalizeProductCode(candidateConfig.productCode) ===
              targetTrialProductCode
            );
          }) || null;
        if (!trialPlan) {
          trialPlan = await tx.plan.create({
            data: {
              name: 'Trial',
              description: 'System trial plan',
              monthlyPrice: 0,
              yearlyPrice: 0,
              userLimit: 1,
              branchLimit: 1,
              invoiceLimit: 100,
              trialDays: 7,
              isActive: true,
              config: {
                code: 'TRIAL',
                productCode: targetTrialProductCode,
                productLabel: getProductLabel(targetTrialProductCode),
              },
            },
            include: {
              features: true,
            },
          });
        }
        planId = trialPlan.id;
        selectedPlanName = 'Trial';
        resolvedPlanConfig = normalizePlanConfig({
          config: trialPlan.config,
          plan: {
            name: trialPlan.name,
            productCode: trialPlan.productCode,
            yearlyPrice: trialPlan.yearlyPrice,
            monthlyPrice: trialPlan.monthlyPrice,
            userLimit: trialPlan.userLimit,
            branchLimit: trialPlan.branchLimit,
            invoiceLimit: trialPlan.invoiceLimit,
          },
          featureKeys: (trialPlan.features || [])
            .filter((feature) => feature.isEnabled)
            .map((feature) => feature.featureKey),
        });
        const trialPlanProduct =
          this.resolveProductContextFromPlanConfig(resolvedPlanConfig);
        selectedProductCode = trialPlanProduct.productCode;
        selectedProductLabel = trialPlanProduct.productLabel;
        resolvedPlanSnapshot =
          resolvedPlanConfig as unknown as Prisma.JsonObject;
      }

      if (data.email && resolvedPlanConfig) {
        const existingBusinessCount = await this.getActiveBusinessCountForEmail(
          data.email,
          tx,
        );
        const businessBilling =
          this.resolveBusinessBillingConfig(resolvedPlanConfig);
        if (
          !businessBilling.additionalBusinessBillingEnabled &&
          existingBusinessCount >= businessBilling.includedBusinesses
        ) {
          throw new BadRequestException(
            `Plan '${selectedPlanName || 'selected'}' allows up to ${businessBilling.includedBusinesses} businesses in current pricing. You already have ${existingBusinessCount}. Ask admin to enable extra business billing for this plan.`,
          );
        }
      }

      const isAdminOnboarding =
        !salesId && data.createdByRole === GlobalRole.SUPER_ADMIN;
      const trialStartDate = isTrial ? new Date() : null;
      const trialEndDate = isTrial
        ? new Date(new Date().setDate(new Date().getDate() + 7))
        : null;
      const globalGstMaster = await this.getGlobalGstMasterTx(tx);
      const { primary, secondary } = resolveTenantDefaultsFromGlobal(
        globalGstMaster,
        null,
        null,
      );

      // 1. Create Tenant
      const tenant = await tx.tenant.create({
        data: {
          name: data.name,
          businessType: data.businessType,
          phone: data.phone,
          productCode: selectedProductCode,
          street: data.street,
          city: data.city,
          locality: data.locality,
          state: data.state,
          stateCode: data.stateCode,
          pincode: data.pincode,
          gstin: data.gstin,
          email: data.email,
          createdById: data.createdById,
          onboardedBy: isAdminOnboarding
            ? 'ADMIN'
            : salesId
              ? 'SALES'
              : 'TENANT',
          onboardedById: isAdminOnboarding
            ? data.createdById || null
            : salesId || null,
          status: 'ACTIVE',
          onboardingChoice: isTrial ? 'TRIAL' : 'SUBSCRIPTION',
          isTrial: isTrial,
          trialStartDate,
          trialEndDate,
          businessConfig: {
            onboardingStatus: 'COMPLETED',
            selectedPlanId: planId || null,
            selectedPlanName: selectedPlanName || (isTrial ? 'Trial' : null),
            selectedProductCode,
            selectedProductLabel,
            inventoryCostingMethod: 'MOVING_AVERAGE',
            gstRates: globalGstMaster.rates,
            defaultGstRate: primary,
            defaultGstRateSecondary: secondary,
          },
        },
      });

      // 2. Record Activation
      if (salesId) {
        await tx.salesActivation.create({
          data: { salesId, tenantId: tenant.id, status: 'COMPLETED' },
        });
      }

      // 3. Create Subscription Record
      if (planId) {
        const startDate = new Date();
        const endDate = new Date(startDate);
        if (isTrial) {
          endDate.setDate(endDate.getDate() + 7);
        } else {
          endDate.setFullYear(endDate.getFullYear() + termYears);
        }

        let resolvedPaymentStatus: PaymentStatus = isTrial
          ? PaymentStatus.PENDING
          : PaymentStatus.PENDING;
        let resolvedAmountPaid = isTrial ? 0 : 0;
        let resolvedPaymentMethod: string | null = null;
        let linkedPayment: PaymentRequest | null = null;
        const normalizedAddOnIds = this.normalizeAddOnIds(data.addOnIds);
        const onboardingIntent = {
          contactEmail: data.email,
          contactPhone: data.phone,
          planId: planId || undefined,
          productCode: selectedProductCode,
          region,
          addOnIds: normalizedAddOnIds,
          termYears: isTrial ? 1 : termYears,
        };

        if (!isTrial) {
          if (data.paymentRequestId) {
            linkedPayment = await tx.paymentRequest.findUnique({
              where: { id: data.paymentRequestId },
            });
          }
          if (!linkedPayment && data.quotationNumber) {
            linkedPayment = await tx.paymentRequest.findUnique({
              where: { quotationNumber: data.quotationNumber },
            });
          }

          if (!linkedPayment) {
            const identityFilters = this.buildPaymentIdentityFilters(
              data.email,
              data.phone,
            );
            if (identityFilters.length > 0) {
              const candidates = await tx.paymentRequest.findMany({
                where: {
                  OR: identityFilters,
                  status: {
                    in: [PaymentStatus.PAID, PaymentStatus.VERIFIED],
                  },
                },
                orderBy: { createdAt: 'desc' },
                take: 40,
              });

              linkedPayment =
                candidates.find(
                  (payment) =>
                    !this.isConsumedPayment(payment) &&
                    this.isSameOnboardingIntent(payment, onboardingIntent),
                ) || null;
            }
          }

          if (!linkedPayment) {
            const identityFilters = this.buildPaymentIdentityFilters(
              data.email,
              data.phone,
            );
            if (identityFilters.length > 0) {
              const pendingCandidates = await tx.paymentRequest.findMany({
                where: {
                  OR: identityFilters,
                  status: PaymentStatus.PENDING,
                },
                orderBy: { createdAt: 'desc' },
                take: 40,
              });
              const hasPendingIntent = pendingCandidates.some(
                (payment) =>
                  !this.isConsumedPayment(payment) &&
                  this.isSameOnboardingIntent(payment, onboardingIntent),
              );
              if (hasPendingIntent) {
                throw new BadRequestException(
                  'Payment is pending for this onboarding. Complete payment before activation.',
                );
              }
            }
            throw new BadRequestException(
              'Payment record not found for this onboarding. Complete payment before activation.',
            );
          }

          if (this.isConsumedPayment(linkedPayment)) {
            throw new BadRequestException(
              'This payment request is already linked to another tenant activation.',
            );
          }

          if (!this.isSameOnboardingIntent(linkedPayment, onboardingIntent)) {
            throw new BadRequestException(
              'Plan/term/region cannot be changed after payment for this onboarding.',
            );
          }

          if (linkedPayment.status === PaymentStatus.VERIFIED) {
            resolvedPaymentStatus = PaymentStatus.VERIFIED;
            resolvedAmountPaid = Number(linkedPayment.totalAmount);
            resolvedPaymentMethod =
              linkedPayment.paymentMethod || resolvedPaymentMethod;
          } else if (linkedPayment.status === PaymentStatus.PAID) {
            resolvedPaymentStatus = PaymentStatus.PAID;
            resolvedAmountPaid = Number(linkedPayment.totalAmount);
            resolvedPaymentMethod =
              linkedPayment.paymentMethod || resolvedPaymentMethod;
          } else if (linkedPayment.status === PaymentStatus.FAILED) {
            throw new BadRequestException(
              'Tenant activation failed because of the payment failure.',
            );
          } else {
            throw new BadRequestException(
              'Payment is pending for this onboarding. Complete payment before activation.',
            );
          }
        }

        const subscription = await tx.subscription.create({
          data: {
            tenantId: tenant.id,
            planId: planId,
            productCode: selectedProductCode,
            termYears: isTrial ? 1 : termYears,
            planSnapshot: resolvedPlanSnapshot || undefined,
            region: region as any,
            status: isTrial ? 'TRIAL' : 'ACTIVE',
            startDate,
            endDate,
            paymentStatus: resolvedPaymentStatus,
            amountPaid: resolvedAmountPaid,
            paymentMethod: resolvedPaymentMethod,
            billingCycle: 'YEARLY',
            autoRenew: false,
          } as any,
        });

        if (linkedPayment) {
          const existingMetadata =
            linkedPayment.metadata && typeof linkedPayment.metadata === 'object'
              ? (linkedPayment.metadata as Record<string, unknown>)
              : {};
          await tx.paymentRequest.updateMany({
            where: { id: linkedPayment.id },
            data: {
              productCode: selectedProductCode,
              metadata: {
                ...existingMetadata,
                type: 'TENANT_ONBOARDING',
                tenantId: tenant.id,
                planId,
                productCode: selectedProductCode,
                productLabel: selectedProductLabel,
                region,
                termYears: isTrial ? 1 : termYears,
                quotationNumber: data.quotationNumber || null,
                consumedAt: new Date().toISOString(),
              },
            },
          });
        }

        // Add-ons are deprecated for the compact 3-plan architecture.
      }

      // 3.2 Provision branch and users from selected plan limits.
      const initialBranches = Array.isArray(data.initialBranches)
        ? data.initialBranches.filter((row) => String(row?.name || '').trim())
        : [];
      const initialUsers = Array.isArray(data.initialUsers)
        ? data.initialUsers.filter((row) => String(row?.email || '').trim())
        : [];

      const needsAdminAccount = Boolean(data.email);
      const isLinkingExistingAdmin = Boolean(existingAdminUser);
      if (needsAdminAccount && !isLinkingExistingAdmin && !data.password) {
        throw new BadRequestException(
          'Password is required to create the tenant admin account',
        );
      }

      const requiredBranchSlots = 1 + initialBranches.length; // includes main branch
      const requiredUserSlots =
        (needsAdminAccount ? 1 : 0) + initialUsers.length;

      await this.subscriptionsService.assertLimitAvailable(
        tenant.id,
        'branch',
        requiredBranchSlots,
        tx,
      );
      if (requiredUserSlots > 0) {
        await this.subscriptionsService.assertLimitAvailable(
          tenant.id,
          'user',
          requiredUserSlots,
          tx,
        );
      }

      const fallbackAddress = [data.street, data.city, data.state]
        .map((part) => part?.trim())
        .filter((part): part is string => Boolean(part))
        .join(', ');

      const mainBranch = await this.tenantAccountsService.ensureMainBranch(
        tenant.id,
        {
          tx,
          skipLimitCheck: true,
          fallbackAddress,
        },
      );

      for (const branch of initialBranches) {
        await this.tenantAccountsService.createBranch(
          tenant.id,
          {
            name: branch.name,
            code: branch.code,
            address: branch.address,
            phone: branch.phone,
            email: branch.email,
            gstin: branch.gstin,
            isMain: false,
          },
          { tx, skipLimitCheck: true },
        );
      }

      if (needsAdminAccount) {
        await this.tenantAccountsService.createTenantUser(
          tenant.id,
          {
            email: data.email,
            password: isLinkingExistingAdmin ? '' : data.password!,
            phone: data.phone,
            role: TenantRole.ADMIN,
            branchId: mainBranch.id,
          },
          {
            tx,
            skipLimitCheck: true,
            actorRole: data.createdByRole || undefined,
            actorUserId: data.createdById || undefined,
            allowAdminCreation: true,
          },
        );
      }

      for (const user of initialUsers) {
        await this.tenantAccountsService.createTenantUser(
          tenant.id,
          {
            email: user.email,
            password: user.password,
            phone: user.phone,
            role: user.role || TenantRole.USER,
            branchId: user.branchId,
            branchCode: user.branchCode,
          },
          {
            tx,
            skipLimitCheck: true,
            actorRole: data.createdByRole || undefined,
            actorUserId: data.createdById || undefined,
            allowAdminCreation:
              data.createdByRole === GlobalRole.SUPER_ADMIN ||
              data.createdByRole === GlobalRole.SALES_EXECUTIVE,
          },
        );
      }

      // 4. Create PENDING Commission (Only if Sales Exec and NOT Trial)
      if (salesId && !isTrial) {
        const commissionAmount = await this.resolveActivationCommissionAmount(
          tx,
          salesId,
          region,
          totalAmount,
          resolvedPlanConfig,
        );

        await tx.commission.create({
          data: {
            salesId,
            tenantId: tenant.id,
            productCode: selectedProductCode,
            amount: commissionAmount,
            type: CommissionType.ACTIVATION,
            status: CommissionStatus.PENDING,
            description: `Activation commission for ${data.name} (${selectedProductCode})`,
          },
        });
      }

      return tenant;
    });

    try {
      await this.notificationsService.notifyTenantCreated({
        tenantId: tenant.id,
        tenantName: tenant.name,
        salesId: salesId || null,
        createdByUserId: data.createdById || null,
        onboardingChoice: tenant.onboardingChoice,
        isTrial: tenant.isTrial,
      });
    } catch (error) {
      console.error('Failed to create tenant-created notifications:', error);
    }

    return tenant;
  }

  async getDashboard(idOrUserId: string, actor?: any) {
    const salesForBackfill = await this.prisma.salesExecutive.findFirst({
      where: {
        OR: [{ id: idOrUserId }, { userId: idOrUserId }],
      },
      select: {
        id: true,
      },
    });
    if (salesForBackfill?.id) {
      await this.backfillZeroActivationCommissionsSafely({
        salesId: salesForBackfill.id,
      });
    }

    console.log(`Getting dashboard for: ${idOrUserId}`);

    // Try finding by ID (SalesExecutive PK) first (Admin View)
    let profile = await this.prisma.salesExecutive.findUnique({
      where: { id: idOrUserId },
      include: {
        activations: {
          include: { tenant: true },
          orderBy: { activatedAt: 'desc' },
        },
        commissions: { orderBy: { createdAt: 'desc' } },
        paymentRequests: { orderBy: { createdAt: 'desc' } },
        payouts: { orderBy: { requestedAt: 'desc' } },
        commissionRules: true,
      },
    });

    // If not found, try by User ID (Sales App View)
    if (!profile) {
      profile = await this.prisma.salesExecutive.findUnique({
        where: { userId: idOrUserId },
        include: {
          activations: {
            include: { tenant: true },
            orderBy: { activatedAt: 'desc' },
          },
          commissions: { orderBy: { createdAt: 'desc' } },
          paymentRequests: { orderBy: { createdAt: 'desc' } },
          payouts: { orderBy: { requestedAt: 'desc' } },
          commissionRules: true,
        },
      });
    }

    if (profile) {
      this.assertSalesAccess(profile, actor);
    }

    if (!profile) {
      throw new NotFoundException(
        `Sales Executive not found for id: ${idOrUserId}`,
      );
    }
    const pendingPayoutAmount = profile.commissions
      .filter((commission) => commission.status === CommissionStatus.APPROVED)
      .reduce((sum, commission) => sum + Number(commission.amount || 0), 0);
    const totalEarningsAmount = profile.commissions
      .filter((commission) => commission.status === CommissionStatus.PAID)
      .reduce((sum, commission) => sum + Number(commission.amount || 0), 0);

    const tenantEmails = Array.from(
      new Set(
        (profile.activations || [])
          .map((activation) =>
            this.normalizeEmail(activation.tenant?.email || ''),
          )
          .filter(Boolean),
      ),
    );
    const tenantPhones = Array.from(
      new Set(
        (profile.activations || [])
          .map((activation) =>
            this.normalizePhone(activation.tenant?.phone || ''),
          )
          .filter(Boolean),
      ),
    );
    const activationTenantIds = Array.from(
      new Set(
        (profile.activations || [])
          .map((activation) => String(activation.tenantId || '').trim())
          .filter(Boolean),
      ),
    );

    const metadataTenantClauses = activationTenantIds.map((tenantId) => ({
      metadata: {
        path: ['tenantId'],
        equals: tenantId,
      },
    }));

    const paymentRequests = await this.prisma.paymentRequest.findMany({
      where: {
        OR: [
          { salesId: profile.id },
          ...(tenantEmails.length > 0
            ? [
                {
                  contactEmail: {
                    in: tenantEmails,
                  },
                },
              ]
            : []),
          ...(tenantPhones.length > 0
            ? [
                {
                  contactPhone: {
                    in: tenantPhones,
                  },
                },
              ]
            : []),
          ...metadataTenantClauses,
        ],
      },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });

    return {
      ...profile,
      totalEarnings: totalEarningsAmount,
      pendingPayout: pendingPayoutAmount,
      paymentRequests,
    };
  }

  async requestPayoutByUserId(userId: string, amount?: number, actor?: any) {
    if (actor && actor.globalRole !== 'SUPER_ADMIN' && actor.id !== userId) {
      throw new ForbiddenException('Access denied');
    }
    const sales = await this.prisma.salesExecutive.findUnique({
      where: { userId },
      include: {
        commissions: {
          select: {
            amount: true,
            status: true,
          },
        },
        payouts: {
          where: {
            status: {
              in: [PayoutStatus.REQUESTED, PayoutStatus.APPROVED],
            },
          },
          select: {
            amount: true,
          },
        },
      },
    });

    if (!sales) {
      throw new NotFoundException('Sales executive profile not found');
    }

    const approvedCommission = sales.commissions
      .filter((commission) => commission.status === CommissionStatus.APPROVED)
      .reduce((sum, commission) => sum + Number(commission.amount || 0), 0);
    const alreadyRequested = sales.payouts.reduce(
      (sum, payout) => sum + Number(payout.amount || 0),
      0,
    );
    const availableToRequest = Number(
      (approvedCommission - alreadyRequested).toFixed(2),
    );

    if (availableToRequest <= 0) {
      throw new BadRequestException(
        'No approved commission available for payout request',
      );
    }

    const requestedAmount = Number(
      (amount === undefined ? availableToRequest : amount).toFixed(2),
    );
    if (!Number.isFinite(requestedAmount) || requestedAmount <= 0) {
      throw new BadRequestException('Requested amount must be greater than 0');
    }
    if (requestedAmount > availableToRequest) {
      throw new BadRequestException(
        `Requested amount exceeds available payout balance (${availableToRequest})`,
      );
    }

    return this.prisma.payout.create({
      data: {
        salesId: sales.id,
        amount: requestedAmount,
        status: PayoutStatus.REQUESTED,
      },
    });
  }

  async getPendingPayoutRequests() {
    return this.prisma.payout.findMany({
      where: {
        status: {
          in: [PayoutStatus.REQUESTED, PayoutStatus.APPROVED],
        },
      },
      include: {
        salesExecutive: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
          },
        },
      },
      orderBy: { requestedAt: 'desc' },
      take: 50,
    });
  }

  async getAllCommissions() {
    await this.backfillZeroActivationCommissionsSafely();

    const commissions = await this.prisma.commission.findMany({
      include: { salesExecutive: true },
      orderBy: { createdAt: 'desc' },
    });

    const tenantIds = Array.from(
      new Set(
        commissions
          .map((commission) => String(commission.tenantId || '').trim())
          .filter(Boolean),
      ),
    );
    if (tenantIds.length === 0) {
      return commissions.map((commission) => ({
        ...commission,
        productCode:
          this.normalizeOptionalProductCode((commission as any).productCode) ||
          null,
        productLabel: null,
        planValue: null,
        addOnValue: null,
        contractValue: null,
        gstValue: null,
        totalPaid: null,
        paymentMode: null,
        paymentRequestActualValue: null,
        paymentRequestAddOnValue: null,
        paymentRequestGstValue: null,
        paymentRequestTotalValue: null,
        paymentRequestPaymentMode: null,
        paymentRequestTransaction: null,
        subscriptionActualValue: null,
        subscriptionAddOnValue: null,
        subscriptionGstValue: null,
        subscriptionTotalValue: null,
        subscriptionPaymentMode: null,
        subscriptionTransaction: null,
      }));
    }

    const subscriptions = await this.prisma.subscription.findMany({
      where: {
        tenantId: {
          in: tenantIds,
        },
      },
      include: {
        plan: {
          select: {
            yearlyPrice: true,
            monthlyPrice: true,
          },
        },
        addOns: {
          include: {
            addOn: {
              select: {
                price: true,
                priceMonthly: true,
                priceYearly: true,
              },
            },
          },
        },
      },
    });
    const tenants = await this.prisma.tenant.findMany({
      where: {
        id: {
          in: tenantIds,
        },
      },
      select: {
        id: true,
        email: true,
        phone: true,
      },
    });
    const tenantIdentityById = new Map(
      tenants.map((tenant) => [
        tenant.id,
        {
          email: this.normalizeEmail(tenant.email || ''),
          phone: this.normalizePhone(tenant.phone || ''),
        },
      ]),
    );
    const tenantEmails = Array.from(
      new Set(
        tenants
          .map((tenant) => this.normalizeEmail(tenant.email || ''))
          .filter(Boolean),
      ),
    );
    const tenantPhones = Array.from(
      new Set(
        tenants
          .map((tenant) => this.normalizePhone(tenant.phone || ''))
          .filter(Boolean),
      ),
    );
    const metadataTenantClauses = tenantIds.map((tenantId) => ({
      metadata: {
        path: ['tenantId'],
        equals: tenantId,
      },
    }));
    const paymentRequests = await this.prisma.paymentRequest.findMany({
      where: {
        status: {
          in: [PaymentStatus.PAID, PaymentStatus.VERIFIED],
        },
        OR: [
          ...metadataTenantClauses,
          ...(tenantEmails.length > 0
            ? [
                {
                  contactEmail: {
                    in: tenantEmails,
                  },
                },
              ]
            : []),
          ...(tenantPhones.length > 0
            ? [
                {
                  contactPhone: {
                    in: tenantPhones,
                  },
                },
              ]
            : []),
        ],
      },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        createdAt: true,
        contactEmail: true,
        contactPhone: true,
        metadata: true,
        amount: true,
        gstAmount: true,
        totalAmount: true,
        paymentMethod: true,
        transactionId: true,
      },
    });
    const paymentPlanIds = Array.from(
      new Set(
        paymentRequests
          .map((payment) => {
            const metadata =
              payment.metadata && typeof payment.metadata === 'object'
                ? (payment.metadata as Record<string, unknown>)
                : {};
            return String(metadata.planId || '').trim();
          })
          .filter(Boolean),
      ),
    );
    const paymentPlans =
      paymentPlanIds.length > 0
        ? await this.prisma.plan.findMany({
            where: {
              id: { in: paymentPlanIds },
            },
            select: {
              id: true,
              monthlyPrice: true,
              yearlyPrice: true,
            },
          })
        : [];
    const paymentPlanById = new Map(
      paymentPlans.map((plan) => [
        plan.id,
        {
          monthly: Number(plan.monthlyPrice || 0),
          yearly: Number(plan.yearlyPrice || 0),
        },
      ]),
    );
    const extractMetadataAddOnIds = (metadata: Record<string, unknown>) => {
      const idsFromRoot = Array.isArray(metadata.addOnIds)
        ? (metadata.addOnIds as unknown[])
            .map((id) => String(id || '').trim())
            .filter(Boolean)
        : [];
      const idsFromEntries = Array.isArray(metadata.addOns)
        ? (metadata.addOns as unknown[])
            .map((entry) => {
              if (!entry || typeof entry !== 'object') return '';
              const record = entry as Record<string, unknown>;
              return String(record.id || record.addOnId || '').trim();
            })
            .filter(Boolean)
        : [];

      return [...new Set([...idsFromRoot, ...idsFromEntries])];
    };
    const paymentAddOnIds = Array.from(
      new Set(
        paymentRequests.flatMap((payment) => {
          const metadata =
            payment.metadata && typeof payment.metadata === 'object'
              ? (payment.metadata as Record<string, unknown>)
              : {};
          return extractMetadataAddOnIds(metadata);
        }),
      ),
    );
    const paymentAddOns =
      paymentAddOnIds.length > 0
        ? await this.prisma.addOn.findMany({
            where: {
              id: { in: paymentAddOnIds },
            },
            select: {
              id: true,
              price: true,
              priceMonthly: true,
              priceYearly: true,
            },
          })
        : [];
    const paymentAddOnById = new Map(
      paymentAddOns.map((addOn) => [addOn.id, addOn]),
    );

    const subscriptionByTenantId = new Map(
      subscriptions.map((subscription) => [
        subscription.tenantId,
        subscription,
      ]),
    );
    const paymentByExplicitTenantId = new Map<
      string,
      Array<(typeof paymentRequests)[number]>
    >();
    const paymentByEmail = new Map<
      string,
      Array<(typeof paymentRequests)[number]>
    >();
    const paymentByPhone = new Map<
      string,
      Array<(typeof paymentRequests)[number]>
    >();
    for (const payment of paymentRequests) {
      const metadata =
        payment.metadata && typeof payment.metadata === 'object'
          ? (payment.metadata as Record<string, unknown>)
          : {};
      const tenantId = String(metadata.tenantId || '').trim();
      if (tenantId) {
        if (!paymentByExplicitTenantId.has(tenantId)) {
          paymentByExplicitTenantId.set(tenantId, []);
        }
        paymentByExplicitTenantId.get(tenantId)!.push(payment);
      }

      const normalizedEmail = this.normalizeEmail(payment.contactEmail || '');
      if (normalizedEmail) {
        if (!paymentByEmail.has(normalizedEmail)) {
          paymentByEmail.set(normalizedEmail, []);
        }
        paymentByEmail.get(normalizedEmail)!.push(payment);
      }

      const normalizedPhone = this.normalizePhone(payment.contactPhone || '');
      if (normalizedPhone) {
        if (!paymentByPhone.has(normalizedPhone)) {
          paymentByPhone.set(normalizedPhone, []);
        }
        paymentByPhone.get(normalizedPhone)!.push(payment);
      }
    }
    const pickPreferredPayment = (
      candidates: Array<(typeof paymentRequests)[number]>,
    ) => {
      if (candidates.length === 0) return undefined;
      const onboardingMatch = candidates.find((payment) => {
        const metadata =
          payment.metadata && typeof payment.metadata === 'object'
            ? (payment.metadata as Record<string, unknown>)
            : {};
        return (
          this.getScalarString(metadata.type).trim().toUpperCase() ===
          'TENANT_ONBOARDING'
        );
      });
      return onboardingMatch || candidates[0];
    };
    const paymentByTenantId = new Map<
      string,
      (typeof paymentRequests)[number]
    >();
    for (const tenantId of tenantIds) {
      const explicitCandidates = paymentByExplicitTenantId.get(tenantId) || [];
      const identity = tenantIdentityById.get(tenantId);
      const contactCandidatesRaw = [
        ...(identity?.email ? paymentByEmail.get(identity.email) || [] : []),
        ...(identity?.phone ? paymentByPhone.get(identity.phone) || [] : []),
      ];
      const uniqueContactCandidates = Array.from(
        new Map(
          contactCandidatesRaw.map((payment) => [payment.id, payment]),
        ).values(),
      ).sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      );
      const preferred =
        pickPreferredPayment(explicitCandidates) ||
        pickPreferredPayment(uniqueContactCandidates);
      if (preferred) {
        paymentByTenantId.set(tenantId, preferred);
      }
    }

    return commissions.map((commission) => {
      if (commission.type !== CommissionType.ACTIVATION) {
        return {
          ...commission,
          productCode:
            this.normalizeOptionalProductCode(
              (commission as any).productCode,
            ) || null,
          productLabel: null,
          planValue: null,
          addOnValue: null,
          contractValue: null,
          gstValue: null,
          totalPaid: null,
          paymentMode: null,
          paymentRequestActualValue: null,
          paymentRequestAddOnValue: null,
          paymentRequestGstValue: null,
          paymentRequestTotalValue: null,
          paymentRequestPaymentMode: null,
          paymentRequestTransaction: null,
          subscriptionActualValue: null,
          subscriptionAddOnValue: null,
          subscriptionGstValue: null,
          subscriptionTotalValue: null,
          subscriptionPaymentMode: null,
          subscriptionTransaction: null,
        };
      }

      const tenantId = String(commission.tenantId || '').trim();
      const subscription = tenantId
        ? subscriptionByTenantId.get(tenantId)
        : undefined;
      const linkedPayment = tenantId
        ? paymentByTenantId.get(tenantId)
        : undefined;
      if (!subscription && !linkedPayment) {
        return {
          ...commission,
          productCode:
            this.normalizeOptionalProductCode(
              (commission as any).productCode,
            ) || null,
          productLabel: null,
          planValue: null,
          addOnValue: null,
          contractValue: null,
          gstValue: null,
          totalPaid: null,
          paymentMode: null,
          paymentRequestActualValue: null,
          paymentRequestAddOnValue: null,
          paymentRequestGstValue: null,
          paymentRequestTotalValue: null,
          paymentRequestPaymentMode: null,
          paymentRequestTransaction: null,
          subscriptionActualValue: null,
          subscriptionAddOnValue: null,
          subscriptionGstValue: null,
          subscriptionTotalValue: null,
          subscriptionPaymentMode: null,
          subscriptionTransaction: null,
        };
      }

      const breakdown = subscription
        ? this.getActivationBreakdownFromSubscription(subscription)
        : { planAmount: 0, addOnAmount: 0, contractValue: 0 };
      const metadata =
        linkedPayment?.metadata && typeof linkedPayment.metadata === 'object'
          ? (linkedPayment.metadata as Record<string, unknown>)
          : {};
      const planSnapshot =
        subscription?.planSnapshot &&
        typeof subscription.planSnapshot === 'object'
          ? (subscription.planSnapshot as Record<string, unknown>)
          : {};
      const paymentProductCode = this.normalizeOptionalProductCode(
        metadata.productCode,
      );
      const subscriptionProductCode = this.normalizeOptionalProductCode(
        planSnapshot.productCode,
      );
      const commissionProductCode = this.normalizeOptionalProductCode(
        (commission as any).productCode,
      );
      const resolvedProductCode =
        paymentProductCode ||
        subscriptionProductCode ||
        commissionProductCode ||
        null;
      const resolvedProductLabel = resolvedProductCode
        ? String(
            metadata.productLabel ||
              planSnapshot.productLabel ||
              getProductLabel(resolvedProductCode),
          ).trim() || getProductLabel(resolvedProductCode)
        : null;
      const paymentPlanId = String(metadata.planId || '').trim();
      const metadataInterval = this.getScalarString(metadata.interval)
        .trim()
        .toUpperCase();
      const subscriptionBillingCycle = this.getScalarString(
        subscription?.billingCycle,
      )
        .trim()
        .toUpperCase();
      const paymentInterval =
        metadataInterval || subscriptionBillingCycle || 'YEARLY';
      const useMonthly = paymentInterval.includes('MONTH');
      const paymentSubtotal = Number(linkedPayment?.amount || 0);
      const paymentPlanPrices = paymentPlanById.get(paymentPlanId);
      const paymentPlanMonthly = Number(paymentPlanPrices?.monthly || 0);
      const paymentPlanYearly = Number(paymentPlanPrices?.yearly || 0);
      let paymentPlanValue = useMonthly
        ? paymentPlanMonthly > 0
          ? paymentPlanMonthly
          : paymentPlanYearly
        : paymentPlanYearly > 0
          ? paymentPlanYearly
          : paymentPlanMonthly;
      // Older rows may miss interval in metadata; infer monthly when subtotal is below yearly plan value.
      if (
        !metadataInterval &&
        paymentSubtotal > 0 &&
        paymentPlanMonthly > 0 &&
        paymentPlanYearly > 0 &&
        paymentSubtotal + 0.01 < paymentPlanYearly
      ) {
        paymentPlanValue = paymentPlanMonthly;
      }
      if (paymentPlanValue <= 0) {
        paymentPlanValue = Number(breakdown.planAmount || 0);
      }
      const metadataAddOnIds = extractMetadataAddOnIds(metadata);
      const paymentAddOnValueByMetadataEntries: number = Array.isArray(
        metadata.addOns,
      )
        ? (metadata.addOns as unknown[]).reduce<number>((sum, entry) => {
            if (!entry || typeof entry !== 'object') return sum;
            const record = entry as Record<string, unknown>;
            const explicitAmount =
              Number(record.price || 0) ||
              Number(record.amount || 0) ||
              Number(record.value || 0);
            return explicitAmount > 0 ? sum + explicitAmount : sum;
          }, 0)
        : 0;
      const paymentAddOnValueByMetadata = metadataAddOnIds.reduce(
        (sum, addOnId) => {
          const addOn = paymentAddOnById.get(addOnId);
          if (!addOn) return sum;
          const price = useMonthly
            ? Number(addOn.priceMonthly || 0) ||
              Number(addOn.priceYearly || 0) ||
              Number(addOn.price || 0)
            : Number(addOn.priceYearly || 0) ||
              Number(addOn.priceMonthly || 0) ||
              Number(addOn.price || 0);
          return sum + price;
        },
        0,
      );
      const paymentAddOnValueByDelta =
        paymentSubtotal > 0
          ? Math.max(paymentSubtotal - paymentPlanValue, 0)
          : 0;
      const subscriptionAddOnFromSubscription = Number(
        breakdown.addOnAmount || 0,
      );
      const resolvedPaymentAddOnValue =
        [
          paymentAddOnValueByMetadata,
          paymentAddOnValueByMetadataEntries,
          paymentAddOnValueByDelta,
          subscriptionAddOnFromSubscription,
        ]
          .map((value) => Number(value || 0))
          .find((value) => value > 0) ?? 0;
      const paymentAddOnValue =
        paymentSubtotal > 0
          ? Math.min(resolvedPaymentAddOnValue, paymentSubtotal)
          : resolvedPaymentAddOnValue;
      const paymentActualValue =
        paymentSubtotal > 0
          ? Math.max(paymentSubtotal - paymentAddOnValue, 0)
          : paymentPlanValue;
      const paymentGstValue = Number(linkedPayment?.gstAmount || 0);
      const paymentTotalFromRecord = Number(linkedPayment?.totalAmount || 0);
      const paymentTotalValue =
        paymentTotalFromRecord > 0
          ? paymentTotalFromRecord
          : paymentSubtotal + paymentGstValue;
      const paymentRequestMode = linkedPayment?.paymentMethod || null;
      const paymentTransaction = linkedPayment?.transactionId || null;

      const subscriptionActualFromSubscription = Number(
        breakdown.planAmount || 0,
      );
      const subscriptionActualValue =
        subscriptionActualFromSubscription > 0
          ? subscriptionActualFromSubscription
          : paymentActualValue;
      const subscriptionAddOnValue =
        subscriptionAddOnFromSubscription > 0
          ? subscriptionAddOnFromSubscription
          : paymentAddOnValue;
      const subscriptionTotalFromSubscription = Number(
        subscription?.amountPaid || 0,
      );
      const subscriptionTotalValue =
        subscriptionTotalFromSubscription > 0
          ? subscriptionTotalFromSubscription
          : paymentTotalValue;
      const subscriptionGstValue =
        subscriptionTotalValue > 0
          ? Math.max(
              subscriptionTotalValue -
                (subscriptionActualValue + subscriptionAddOnValue),
              0,
            )
          : paymentGstValue;
      const subscriptionMode =
        subscription?.paymentMethod || paymentRequestMode || null;
      const subscriptionTransaction =
        subscription?.transactionId || paymentTransaction || null;

      const totalPaid = linkedPayment
        ? paymentTotalValue
        : Number(subscription?.amountPaid || 0);
      const normalizedTotalPaid = totalPaid > 0 ? totalPaid : 0;
      const explicitGst = paymentGstValue;
      const inferredGst =
        normalizedTotalPaid > 0
          ? Math.max(
              normalizedTotalPaid - Number(breakdown.contractValue || 0),
              0,
            )
          : 0;
      const gstValue = explicitGst > 0 ? explicitGst : inferredGst;
      const normalizedPlanValue =
        Number(breakdown.planAmount || 0) > 0
          ? Number(breakdown.planAmount || 0)
          : paymentActualValue;
      const normalizedAddOnValue =
        Number(breakdown.addOnAmount || 0) > 0
          ? Number(breakdown.addOnAmount || 0)
          : paymentAddOnValue;
      const normalizedContractValue =
        Number(breakdown.contractValue || 0) > 0
          ? Number(breakdown.contractValue || 0)
          : normalizedPlanValue + normalizedAddOnValue;
      const effectivePaymentMode =
        linkedPayment?.paymentMethod || subscription?.paymentMethod || null;

      return {
        ...commission,
        productCode: resolvedProductCode,
        productLabel: resolvedProductLabel,
        planValue: normalizedPlanValue,
        addOnValue: normalizedAddOnValue,
        contractValue: normalizedContractValue,
        gstValue,
        totalPaid: normalizedTotalPaid,
        paymentMode: effectivePaymentMode,
        paymentRequestActualValue: paymentActualValue,
        paymentRequestAddOnValue: paymentAddOnValue,
        paymentRequestGstValue: paymentGstValue,
        paymentRequestTotalValue: paymentTotalValue,
        paymentRequestPaymentMode: paymentRequestMode,
        paymentRequestTransaction: paymentTransaction,
        subscriptionActualValue,
        subscriptionAddOnValue,
        subscriptionGstValue,
        subscriptionTotalValue,
        subscriptionPaymentMode: subscriptionMode,
        subscriptionTransaction,
      };
    });
  }

  async updateCommissionStatus(
    commissionId: string,
    status: CommissionStatus,
    actorUserId: string,
    reason?: string,
  ) {
    if (
      status !== CommissionStatus.APPROVED &&
      status !== CommissionStatus.REVERSED
    ) {
      throw new BadRequestException(
        'Only APPROVED or REVERSED status transitions are allowed',
      );
    }

    const existing = await this.prisma.commission.findUnique({
      where: { id: commissionId },
      select: { id: true, status: true, description: true },
    });

    if (!existing) {
      throw new NotFoundException('Commission not found');
    }

    if (existing.status === CommissionStatus.PAID) {
      throw new BadRequestException('Paid commission cannot be changed');
    }

    const appendReason = reason?.trim()
      ? ` | ${status === CommissionStatus.REVERSED ? 'Rejected' : 'Approved'}: ${reason.trim()}`
      : ` | ${status === CommissionStatus.REVERSED ? 'Rejected' : 'Approved'}`;

    return this.prisma.commission.update({
      where: { id: commissionId },
      data: {
        status,
        approvedAt: status === CommissionStatus.APPROVED ? new Date() : null,
        description: `${existing.description || ''}${appendReason}`.trim(),
      },
      include: { salesExecutive: true },
    });
  }

  async settleCommissionPayout(
    commissionId: string,
    actorUserId: string,
    transactionRef?: string,
  ) {
    const commission = await this.prisma.commission.findUnique({
      where: { id: commissionId },
      select: {
        id: true,
        salesId: true,
        amount: true,
        status: true,
        description: true,
      },
    });

    if (!commission) {
      throw new NotFoundException('Commission not found');
    }
    if (commission.status !== CommissionStatus.APPROVED) {
      throw new BadRequestException(
        'Only APPROVED commissions can be marked as PAID',
      );
    }

    const paidAt = new Date();
    const appended = ` | Paid${transactionRef ? ` (Txn: ${transactionRef})` : ''}`;

    return this.prisma.$transaction(async (tx) => {
      const updatedCommission = await tx.commission.update({
        where: { id: commissionId },
        data: {
          status: CommissionStatus.PAID,
          approvedAt: paidAt,
          description: `${commission.description || ''}${appended}`.trim(),
        },
        include: { salesExecutive: true },
      });

      await tx.payout.create({
        data: {
          salesId: commission.salesId,
          amount: commission.amount,
          status: PayoutStatus.PROCESSED,
          transactionRef: transactionRef || null,
          requestedAt: paidAt,
          processedAt: paidAt,
        },
      });

      return updatedCommission;
    });
  }

  async getGlobalCommissionRules() {
    return this.prisma.commissionRule.findMany({
      orderBy: [{ region: 'asc' }, { action: 'asc' }],
    });
  }

  async getCommissionRules() {
    return this.prisma.salesCommissionRule.findMany({
      include: {
        salesExecutive: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            status: true,
          },
        },
      },
      orderBy: [{ action: 'asc' }, { createdAt: 'desc' }],
    });
  }

  async upsertCommissionRule(data: {
    salesId: string;
    action: CommissionType;
    amount: number;
    calcType?: string;
    isActive?: boolean;
  }) {
    if (
      data.action !== CommissionType.ACTIVATION &&
      data.action !== CommissionType.RENEWAL
    ) {
      throw new BadRequestException(
        'Only ACTIVATION and RENEWAL commission rules are supported',
      );
    }

    if (data.amount < 0) {
      throw new BadRequestException('Commission value cannot be negative');
    }

    const normalizedCalcType = String(data.calcType || '')
      .toUpperCase()
      .includes('PERCENT')
      ? CommissionCalcType.PERCENTAGE
      : CommissionCalcType.FIXED;

    if (
      normalizedCalcType === CommissionCalcType.PERCENTAGE &&
      (data.amount < 0 || data.amount > 100)
    ) {
      throw new BadRequestException(
        'Percentage commission must be between 0 and 100',
      );
    }

    const salesExecutive = await this.prisma.salesExecutive.findUnique({
      where: { id: data.salesId },
      select: { id: true },
    });
    if (!salesExecutive) {
      throw new NotFoundException('Sales executive not found');
    }

    return this.prisma.$transaction(async (tx) => {
      const upserted = await tx.salesCommissionRule.upsert({
        where: {
          salesId_action: {
            salesId: data.salesId,
            action: data.action,
          },
        },
        update: {
          amount: data.amount,
          calcType: normalizedCalcType,
          isActive: data.isActive ?? true,
        },
        create: {
          salesId: data.salesId,
          action: data.action,
          amount: data.amount,
          calcType: normalizedCalcType,
          isActive: data.isActive ?? true,
        },
      });

      if (
        upserted.action === CommissionType.ACTIVATION &&
        upserted.isActive === true
      ) {
        await this.backfillZeroActivationCommissions(tx, {
          salesId: upserted.salesId,
        });
      }

      return upserted;
    });
  }

  async calculatePricing(data: {
    planId: string;
    productCode?: string;
    region?: 'RURAL' | 'SEMI_URBAN' | 'URBAN';
    addOnIds?: string[];
    hasGST: boolean;
    email?: string;
    interval?: 'MONTHLY' | 'YEARLY';
    termYears?: number;
    gstInclusive?: boolean; // New parameter
  }) {
    const GST_RATE = 0.18; // 18%
    if (data.interval && data.interval === 'MONTHLY') {
      throw new BadRequestException(
        'Monthly billing is disabled. Please choose yearly terms.',
      );
    }
    const region = data.region || 'RURAL';

    // 1. Fetch plan
    const plan = await this.prisma.plan.findUnique({
      where: { id: data.planId },
      include: {
        features: true,
      },
    });

    if (!plan) {
      throw new NotFoundException(`Plan not found: ${data.planId}`);
    }

    const normalizedConfig = normalizePlanConfig({
      config: plan.config,
      plan: {
        name: plan.name,
        productCode: plan.productCode,
        yearlyPrice: plan.yearlyPrice,
        monthlyPrice: plan.monthlyPrice,
        userLimit: plan.userLimit,
        branchLimit: plan.branchLimit,
        invoiceLimit: plan.invoiceLimit,
      },
      featureKeys: plan.features
        .filter((feature) => feature.isEnabled)
        .map((feature) => feature.featureKey),
    });
    const planProduct =
      this.resolveProductContextFromPlanConfig(normalizedConfig);
    const requestedProductCode = this.normalizeOptionalProductCode(
      data.productCode,
    );
    if (
      requestedProductCode &&
      requestedProductCode !== planProduct.productCode
    ) {
      throw new BadRequestException(
        `Selected plan does not belong to product '${requestedProductCode}'.`,
      );
    }

    const termYearsFromInterval = 1;
    const selectedTermYears = Math.max(
      1,
      Math.floor(Number(data.termYears || termYearsFromInterval || 1)),
    );

    const pricingFromConfig = resolveSubscriptionPricing(
      normalizedConfig,
      selectedTermYears,
    );

    if (Number(data.termYears || 1) !== Number(pricingFromConfig.termYears)) {
      throw new BadRequestException(
        `Selected term '${selectedTermYears}' year(s) is not available for this plan.`,
      );
    }

    const basePrice = pricingFromConfig.netAmount;
    const businessBilling = this.resolveBusinessBillingConfig(normalizedConfig);
    const includedBusinessCount = businessBilling.includedBusinesses;
    const additionalBusinessYearlyPrice =
      businessBilling.additionalBusinessYearlyPrice;
    const existingBusinessCount = await this.getActiveBusinessCountForEmail(
      String(data.email || ''),
    );
    const projectedBusinessCount = existingBusinessCount + 1;
    const additionalBusinessUnits =
      projectedBusinessCount > includedBusinessCount ? 1 : 0;
    if (
      additionalBusinessUnits > 0 &&
      !businessBilling.additionalBusinessBillingEnabled
    ) {
      throw new BadRequestException(
        `Plan '${plan.name}' allows up to ${includedBusinessCount} businesses in current pricing. You already have ${existingBusinessCount}. Ask admin to enable extra business billing for this plan.`,
      );
    }
    const additionalBusinessCharge =
      businessBilling.additionalBusinessBillingEnabled
        ? additionalBusinessUnits * additionalBusinessYearlyPrice
        : 0;

    const addOnsTotal = additionalBusinessCharge;
    const addOnsDetails: Array<{
      id: string;
      name: string;
      price: number;
      isIncluded: boolean;
    }> = [];
    if (additionalBusinessCharge > 0) {
      addOnsDetails.push({
        id: 'additional_business',
        name: 'Additional Business Account',
        price: additionalBusinessCharge,
        isIncluded: false,
      });
    }

    // Calculate pricing based on GST mode
    const gstInclusive = data.gstInclusive || false;
    let subtotal: number;
    let gst: number;
    let total: number;
    let baseWithoutGst: number;
    let addOnsWithoutGst: number;

    if (gstInclusive && data.hasGST) {
      // Prices include GST - need to extract GST amount
      total = basePrice + addOnsTotal;
      subtotal = total / (1 + GST_RATE); // Remove GST to get base
      gst = total - subtotal;
      baseWithoutGst = basePrice / (1 + GST_RATE);
      addOnsWithoutGst = addOnsTotal / (1 + GST_RATE);
    } else {
      // Prices exclude GST - add GST on top
      subtotal = basePrice + addOnsTotal;
      gst = data.hasGST ? subtotal * GST_RATE : 0;
      total = subtotal + gst;
      baseWithoutGst = basePrice;
      addOnsWithoutGst = addOnsTotal;
    }

    subtotal = this.roundToCurrency(subtotal);
    gst = this.roundToCurrency(gst);
    total = this.roundToCurrency(total);
    baseWithoutGst = this.roundToCurrency(baseWithoutGst);
    addOnsWithoutGst = this.roundToCurrency(addOnsWithoutGst);

    return {
      plan: {
        id: plan.id,
        name: plan.name,
        productCode: planProduct.productCode,
        productLabel: planProduct.productLabel,
        price: basePrice,
        priceWithoutGst: baseWithoutGst,
        yearlyBasePrice: pricingFromConfig.yearlyBasePrice,
        termYears: pricingFromConfig.termYears,
        discountPercent: pricingFromConfig.discountPercent,
        discountAmount: pricingFromConfig.discountAmount,
        grossAmount: pricingFromConfig.grossAmount,
        netAmount: pricingFromConfig.netAmount,
      },
      addOns: addOnsDetails,
      businessCharge: {
        existingBusinessCount,
        projectedBusinessCount,
        includedBusinessCount,
        additionalBusinessUnits,
        additionalBusinessBillingEnabled:
          businessBilling.additionalBusinessBillingEnabled,
        additionalBusinessCharge: this.roundToCurrency(
          additionalBusinessCharge,
        ),
        additionalBusinessChargePerBusiness: this.roundToCurrency(
          additionalBusinessYearlyPrice,
        ),
      },
      region,
      basePrice,
      addOnsTotal,
      subtotal,
      gst,
      total,
      gstRate: data.hasGST ? GST_RATE * 100 : 0,
      gstInclusive,
      hasGST: data.hasGST,
      interval: 'YEARLY',
      termYears: pricingFromConfig.termYears,
      terms: pricingFromConfig.terms,
      productCode: planProduct.productCode,
      productLabel: planProduct.productLabel,
    };
  }

  async generateQuotation(data: {
    businessName: string;
    contactPerson: string;
    email: string;
    phone: string;
    address?: string;
    gstin?: string;
    planId: string;
    productCode?: string;
    region: 'RURAL' | 'SEMI_URBAN' | 'URBAN';
    addOnIds?: string[];
    hasGST: boolean;
    termYears?: number;
    gstInclusive?: boolean;
  }) {
    // Calculate pricing
    const pricing = await this.calculatePricing({
      planId: data.planId,
      productCode: data.productCode,
      region: data.region,
      addOnIds: data.addOnIds,
      hasGST: data.hasGST,
      email: data.email,
      termYears: data.termYears,
      gstInclusive: data.gstInclusive,
    });

    // Generate quotation number
    const quotationNumber = `QT-${Date.now()}`;
    const quotationDate = new Date().toISOString();

    return {
      quotationNumber,
      quotationDate,
      businessDetails: {
        name: data.businessName,
        contactPerson: data.contactPerson,
        email: data.email,
        phone: data.phone,
        address: data.address,
        gstin: data.gstin,
        productCode: pricing.productCode,
        productLabel: pricing.productLabel,
      },
      pricing,
      validUntil: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(), // 30 days
    };
  }

  async getTenantsBySales(salesId: string, actor?: any) {
    const activations = await this.prisma.salesActivation.findMany({
      where: { salesId },
      include: {
        tenant: {
          include: {
            subscription: {
              include: {
                plan: true,
              },
            },
            users: {
              where: { role: 'ADMIN' },
              take: 1,
            },
          },
        },
      },
      orderBy: { activatedAt: 'desc' },
    });

    const now = Date.now();
    return activations.map((activation) => {
      const tenant = activation.tenant;
      const trialEndAt = tenant.trialEndDate
        ? new Date(tenant.trialEndDate).getTime()
        : null;
      const isTrialActive =
        Boolean(tenant.isTrial) &&
        !tenant.trialExpired &&
        (trialEndAt === null || trialEndAt >= now);
      const isTrialExpired = Boolean(tenant.isTrial) && !isTrialActive;

      const basePlan = tenant.subscription?.plan?.name || 'N/A';
      const planLabel = isTrialActive
        ? 'Trial'
        : isTrialExpired
          ? 'Trial Expired'
          : basePlan;

      return {
        id: tenant.id,
        name: tenant.name,
        businessType: tenant.businessType,
        phone: tenant.phone,
        plan: planLabel,
        status: isTrialActive
          ? 'TRIAL_ACTIVE'
          : isTrialExpired
            ? 'TRIAL_EXPIRED'
            : tenant.subscription?.status || 'INACTIVE',
        onboardedAt: activation.activatedAt,
        adminEmail: tenant.users[0]?.email || 'N/A',
        isTrial: Boolean(tenant.isTrial),
        trialEndDate: tenant.trialEndDate,
      };
    });
  }

  async backfillTrialPlanAssignments() {
    return this.prisma.$transaction(async (tx) => {
      let trialPlan = await tx.plan.findFirst({
        where: { name: { equals: 'Trial', mode: 'insensitive' } },
      });
      if (!trialPlan) {
        trialPlan = await tx.plan.create({
          data: {
            name: 'Trial',
            description: 'System trial plan',
            productCode: this.productRegistry
              .getDefaultProductCodes()[0]
              .toUpperCase(),
            monthlyPrice: 0,
            yearlyPrice: 0,
            userLimit: 50,
            branchLimit: 20,
            invoiceLimit: 100,
            trialDays: 7,
            isActive: true,
          },
        });
      }
      const trialPlanSnapshot = normalizePlanConfig({
        config: trialPlan.config,
        plan: {
          name: trialPlan.name,
          productCode: trialPlan.productCode,
          yearlyPrice: trialPlan.yearlyPrice,
          monthlyPrice: trialPlan.monthlyPrice,
          userLimit: trialPlan.userLimit,
          branchLimit: trialPlan.branchLimit,
          invoiceLimit: trialPlan.invoiceLimit,
        },
        featureKeys: [],
      }) as unknown as Prisma.JsonObject;

      const trialTenants = await tx.tenant.findMany({
        where: { isTrial: true },
        select: { id: true },
      });

      let updatedSubscriptions = 0;
      let createdSubscriptions = 0;
      const now = new Date();

      for (const tenant of trialTenants) {
        const sub = await tx.subscription.findUnique({
          where: { tenantId: tenant.id },
          select: { id: true },
        });

        if (sub) {
          await tx.subscription.update({
            where: { id: sub.id },
            data: {
              planId: trialPlan.id,
              productCode: trialPlan.productCode,
              termYears: 1,
              planSnapshot: trialPlanSnapshot,
              billingCycle: 'YEARLY',
              status: 'TRIAL',
              paymentStatus: PaymentStatus.PENDING,
              amountPaid: 0,
            } as any,
          });
          updatedSubscriptions += 1;
        } else {
          const endDate = new Date(now);
          endDate.setDate(endDate.getDate() + 7);
          await tx.subscription.create({
            data: {
              tenantId: tenant.id,
              planId: trialPlan.id,
              productCode: trialPlan.productCode,
              termYears: 1,
              planSnapshot: trialPlanSnapshot,
              billingCycle: 'YEARLY',
              status: 'TRIAL',
              startDate: now,
              endDate,
              paymentStatus: PaymentStatus.PENDING,
              amountPaid: 0,
              autoRenew: false,
            } as any,
          });
          createdSubscriptions += 1;
        }
      }

      return {
        ok: true,
        trialPlanId: trialPlan.id,
        tenantsConsidered: trialTenants.length,
        updatedSubscriptions,
        createdSubscriptions,
      };
    });
  }

  async getOnboardingGstinStatus(gstinInput: string) {
    const gstin = this.normalizeGstin(gstinInput);
    if (!gstin) {
      throw new BadRequestException('GSTIN is required');
    }

    const [tenant, latestPayment] = await Promise.all([
      this.prisma.tenant.findFirst({
        where: {
          gstin,
          status: { not: TenantStatus.REMOVED },
        },
        select: {
          id: true,
          name: true,
          status: true,
          subscription: {
            select: {
              status: true,
              paymentStatus: true,
            },
          },
        },
      }),
      this.prisma.paymentRequest.findFirst({
        where: {
          status: {
            in: [
              PaymentStatus.PENDING,
              PaymentStatus.PAID,
              PaymentStatus.VERIFIED,
            ],
          },
          AND: [
            { metadata: { path: ['type'], equals: 'TENANT_ONBOARDING' } },
            { metadata: { path: ['gstin'], equals: gstin } },
          ],
        },
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          status: true,
          quotationNumber: true,
          totalAmount: true,
          createdAt: true,
          paidAt: true,
          verifiedAt: true,
          metadata: true,
        },
      }),
    ]);

    const paymentConsumed = latestPayment
      ? this.isConsumedPayment({ metadata: latestPayment.metadata })
      : false;

    if (tenant) {
      const subscriptionStatus = tenant.subscription?.status || null;
      const subscriptionPaymentStatus =
        tenant.subscription?.paymentStatus || null;
      const hasActivatedPlan =
        subscriptionStatus === SubscriptionStatus.ACTIVE ||
        subscriptionStatus === SubscriptionStatus.TRIAL ||
        subscriptionStatus === SubscriptionStatus.PAST_DUE;

      if (hasActivatedPlan) {
        return {
          gstin,
          state: 'ALREADY_ACTIVE',
          canCreatePaymentRequest: false,
          canActivateTenant: false,
          message:
            'GSTIN already exists. A plan is already activated for this GSTIN.',
          tenantId: tenant.id,
          tenantName: tenant.name,
          tenantStatus: tenant.status,
          subscriptionStatus,
          subscriptionPaymentStatus,
          latestPayment: latestPayment
            ? {
                id: latestPayment.id,
                status: latestPayment.status,
                quotationNumber: latestPayment.quotationNumber,
                totalAmount: Number(latestPayment.totalAmount || 0),
                createdAt: latestPayment.createdAt,
                paidAt: latestPayment.paidAt,
                verifiedAt: latestPayment.verifiedAt,
                consumed: paymentConsumed,
              }
            : null,
        };
      }

      if (
        subscriptionPaymentStatus === PaymentStatus.PAID ||
        subscriptionPaymentStatus === PaymentStatus.VERIFIED
      ) {
        return {
          gstin,
          state: 'ACTIVATION_PENDING',
          canCreatePaymentRequest: false,
          canActivateTenant: false,
          message:
            'Activation is pending for this GSTIN. Payment is already received.',
          tenantId: tenant.id,
          tenantName: tenant.name,
          tenantStatus: tenant.status,
          subscriptionStatus,
          subscriptionPaymentStatus,
          latestPayment: latestPayment
            ? {
                id: latestPayment.id,
                status: latestPayment.status,
                quotationNumber: latestPayment.quotationNumber,
                totalAmount: Number(latestPayment.totalAmount || 0),
                createdAt: latestPayment.createdAt,
                paidAt: latestPayment.paidAt,
                verifiedAt: latestPayment.verifiedAt,
                consumed: paymentConsumed,
              }
            : null,
        };
      }

      if (subscriptionPaymentStatus === PaymentStatus.PENDING) {
        return {
          gstin,
          state: 'PAYMENT_PENDING',
          canCreatePaymentRequest: true,
          canActivateTenant: false,
          message:
            'Onboarding for this GSTIN has pending payment. Create a new payment request (or complete existing payment) and retry activation.',
          tenantId: tenant.id,
          tenantName: tenant.name,
          tenantStatus: tenant.status,
          subscriptionStatus,
          subscriptionPaymentStatus,
          latestPayment: latestPayment
            ? {
                id: latestPayment.id,
                status: latestPayment.status,
                quotationNumber: latestPayment.quotationNumber,
                totalAmount: Number(latestPayment.totalAmount || 0),
                createdAt: latestPayment.createdAt,
                paidAt: latestPayment.paidAt,
                verifiedAt: latestPayment.verifiedAt,
                consumed: paymentConsumed,
              }
            : null,
        };
      }
    }

    if (latestPayment && !paymentConsumed) {
      if (latestPayment.status === PaymentStatus.PENDING) {
        return {
          gstin,
          state: 'PAYMENT_PENDING',
          canCreatePaymentRequest: true,
          canActivateTenant: false,
          message:
            'Onboarding payment is pending for this GSTIN. You can create a new payment request or complete existing payment.',
          tenantId: null,
          tenantName: null,
          tenantStatus: null,
          subscriptionStatus: null,
          subscriptionPaymentStatus: null,
          latestPayment: {
            id: latestPayment.id,
            status: latestPayment.status,
            quotationNumber: latestPayment.quotationNumber,
            totalAmount: Number(latestPayment.totalAmount || 0),
            createdAt: latestPayment.createdAt,
            paidAt: latestPayment.paidAt,
            verifiedAt: latestPayment.verifiedAt,
            consumed: false,
          },
        };
      }

      if (
        latestPayment.status === PaymentStatus.PAID ||
        latestPayment.status === PaymentStatus.VERIFIED
      ) {
        return {
          gstin,
          state: 'ACTIVATION_PENDING',
          canCreatePaymentRequest: false,
          canActivateTenant: false,
          message:
            'Activation is pending for this GSTIN. Payment is already received.',
          tenantId: null,
          tenantName: null,
          tenantStatus: null,
          subscriptionStatus: null,
          subscriptionPaymentStatus: null,
          latestPayment: {
            id: latestPayment.id,
            status: latestPayment.status,
            quotationNumber: latestPayment.quotationNumber,
            totalAmount: Number(latestPayment.totalAmount || 0),
            createdAt: latestPayment.createdAt,
            paidAt: latestPayment.paidAt,
            verifiedAt: latestPayment.verifiedAt,
            consumed: false,
          },
        };
      }
    }

    return {
      gstin,
      state: 'AVAILABLE',
      canCreatePaymentRequest: true,
      canActivateTenant: true,
      message: 'GSTIN is available for onboarding.',
      tenantId: null,
      tenantName: null,
      tenantStatus: null,
      subscriptionStatus: null,
      subscriptionPaymentStatus: null,
      latestPayment: latestPayment
        ? {
            id: latestPayment.id,
            status: latestPayment.status,
            quotationNumber: latestPayment.quotationNumber,
            totalAmount: Number(latestPayment.totalAmount || 0),
            createdAt: latestPayment.createdAt,
            paidAt: latestPayment.paidAt,
            verifiedAt: latestPayment.verifiedAt,
            consumed: paymentConsumed,
          }
        : null,
    };
  }

  // ============================================
  // Payment Methods (delegate to PaymentService)
  // ============================================

  async createPaymentRequest(data: any) {
    return this.paymentService.createPaymentRequest(data);
  }

  async getPaymentRequest(id: string) {
    return this.paymentService.getPaymentRequest(id);
  }

  async getPaymentByQuotation(quotationNumber: string) {
    return this.paymentService.getPaymentByQuotation(quotationNumber);
  }

  async markPaymentAsPaid(
    id: string,
    transactionId?: string,
    paymentMethod?: string,
    actor?: any,
  ) {
    return this.paymentService.markAsPaid(
      id,
      transactionId,
      paymentMethod,
      actor,
    );
  }

  async verifyPayment(
    id: string,
    verifiedBy: string,
    paymentMethod?: string,
    transactionId?: string,
  ) {
    return this.paymentService.verifyPayment(
      id,
      verifiedBy,
      paymentMethod,
      transactionId,
    );
  }

  async createGatewayOrder(paymentRequestId: string, actor?: any) {
    return this.paymentService.createGatewayOrder(paymentRequestId, actor);
  }

  async confirmGatewayPayment(
    paymentRequestId: string,
    actor: any,
    data: {
      razorpayOrderId: string;
      razorpayPaymentId: string;
      razorpaySignature: string;
      verifiedBy?: string;
    },
  ) {
    return this.paymentService.confirmGatewayPayment(
      paymentRequestId,
      actor,
      data,
    );
  }

  async markPaymentFailed(
    paymentRequestId: string,
    details?: { reason?: string; code?: string; source?: string },
    actor?: any,
  ) {
    return this.paymentService.markAsFailed(paymentRequestId, details, actor);
  }

  async markAsRefunded(
    paymentRequestId: string,
    details: { reason?: string; refundedBy: string; transactionId?: string },
  ) {
    return this.paymentService.markAsRefunded(paymentRequestId, details);
  }

  async getPendingPayments() {
    return this.paymentService.getPendingPayments();
  }

  async getPaymentsForTenant(tenantId: string) {
    return this.paymentService.getPaymentsForTenant(tenantId);
  }

  async cleanupDuplicateOnboardingPayments(
    actorUserId: string,
    dryRun = false,
  ) {
    return this.paymentService.cleanupDuplicateOnboardingPayments(
      actorUserId,
      dryRun,
    );
  }

  async reconcileTenantPaymentStatus(tenantId: string) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      include: { subscription: true },
    });

    if (!tenant) {
      throw new NotFoundException('Tenant not found');
    }
    if (!tenant.subscription) {
      throw new NotFoundException('Subscription not found for tenant');
    }

    const email = this.normalizeEmail(tenant.email || '');
    const phone = this.normalizePhone(tenant.phone || '');

    const candidates = await this.prisma.paymentRequest.findMany({
      where: {
        status: { in: [PaymentStatus.PAID, PaymentStatus.VERIFIED] },
        OR: [
          {
            metadata: {
              path: ['tenantId'],
              equals: tenantId,
            },
          },
          ...(email
            ? [
                {
                  contactEmail: email,
                  ...(phone ? { contactPhone: phone } : {}),
                },
              ]
            : []),
        ],
      },
      orderBy: { createdAt: 'desc' },
      take: 20,
    });

    const matched = candidates.find((payment) => {
      const metadata =
        payment.metadata && typeof payment.metadata === 'object'
          ? (payment.metadata as Record<string, unknown>)
          : {};
      return (
        this.getScalarString(metadata.type) === 'TENANT_ONBOARDING' ||
        this.getScalarString(metadata.tenantId) === tenantId
      );
    });

    if (!matched) {
      return {
        ok: false,
        tenantId,
        message:
          'No PAID/VERIFIED onboarding payment found for this tenant identity.',
      };
    }

    const targetStatus =
      matched.status === PaymentStatus.VERIFIED
        ? PaymentStatus.VERIFIED
        : PaymentStatus.PAID;

    await this.prisma.$transaction(async (tx) => {
      await tx.subscription.update({
        where: { id: tenant.subscription!.id },
        data: {
          paymentStatus: targetStatus,
          amountPaid: matched.totalAmount,
          paymentMethod: matched.paymentMethod || 'UPI',
          transactionId: matched.transactionId || undefined,
        },
      });

      const metadata =
        matched.metadata && typeof matched.metadata === 'object'
          ? (matched.metadata as Record<string, unknown>)
          : {};
      await tx.paymentRequest.updateMany({
        where: { id: matched.id },
        data: {
          metadata: {
            ...metadata,
            type: 'TENANT_ONBOARDING',
            tenantId,
            reconciledAt: new Date().toISOString(),
          },
        },
      });
    });

    return {
      ok: true,
      tenantId,
      paymentRequestId: matched.id,
      paymentStatus: matched.status,
      amountPaid: matched.totalAmount,
    };
  }

  // ========================================
  // Sales Executive Status Management
  // ========================================

  /**
   * Update sales executive status
   */
  async updateSalesStatus(
    salesId: string,
    status: SalesStatus,
    adminId: string,
    reason?: string,
  ) {
    if (status === SalesStatus.REMOVED) {
      return this.removeSalesExecutive(salesId, adminId, reason);
    }

    return this.prisma.salesExecutive.update({
      where: { id: salesId },
      data: {
        status,
        inactivatedAt: status === SalesStatus.INACTIVE ? new Date() : null,
        inactivatedBy: status === SalesStatus.INACTIVE ? adminId : null,
        inactiveReason: reason,
      },
      include: {
        user: {
          select: {
            email: true,
            phone: true,
          },
        },
      },
    });
  }

  /**
   * Remove and archive sales executive
   */
  async removeSalesExecutive(
    salesId: string,
    adminId: string,
    reason?: string,
  ) {
    const sales = await this.prisma.salesExecutive.findUnique({
      where: { id: salesId },
      include: {
        user: true, // Includes passwordHash
        activations: true,
        commissions: true,
        payouts: true,
      },
    });

    if (!sales) {
      throw new NotFoundException('Sales executive not found');
    }

    // Calculate total commissions
    const totalCommissions = sales.commissions.reduce(
      (sum, c) => sum + Number(c.amount),
      0,
    );

    // Delete locally stored profile image file if exists.
    // Remote URLs (S3/CDN) are intentionally not deleted from here.
    if (
      sales.profileImage &&
      String(sales.profileImage || '')
        .trim()
        .startsWith('/uploads/')
    ) {
      try {
        const fs = require('fs');
        const path = require('path');
        const normalizedUrl = String(sales.profileImage || '')
          .trim()
          .replace(/^\/+/, '');
        const filePath = path.join(process.cwd(), normalizedUrl);
        if (fs.existsSync(filePath)) {
          fs.unlinkSync(filePath);
          console.log(`✅ Deleted profile image: ${filePath}`);
        }
      } catch (error) {
        console.error('❌ Failed to delete profile image:', error);
        // Continue with removal even if file deletion fails
      }
    }

    // Archive to RemovedSalesExecutive
    await this.prisma.removedSalesExecutive.create({
      data: {
        originalId: sales.id,
        userId: sales.userId,
        name: sales.name,
        email: sales.user.email,
        phone: sales.user.phone,
        passwordHash: sales.user.passwordHash, // Backup hash

        totalEarnings: sales.totalEarnings,
        pendingPayout: sales.pendingPayout,
        totalActivations: sales.activations.length,
        totalCommissions,
        removedBy: adminId,
        removalReason: reason,
        activationsData: sales.activations as any, // Cast to any for JSON if strict
        commissionsData: sales.commissions as any,
        payoutsData: sales.payouts as any,
      },
    });

    // Mark as REMOVED (don't delete)
    return this.prisma.salesExecutive.update({
      where: { id: salesId },
      data: {
        status: SalesStatus.REMOVED,
        inactivatedAt: new Date(),
        inactivatedBy: adminId,
        inactiveReason: reason,
      },
    });
  }

  /**
   * Get all removed sales executives
   */
  async getRemovedExecutives() {
    return this.prisma.removedSalesExecutive.findMany({
      orderBy: { removedAt: 'desc' },
    });
  }

  /**
   * Get removed executive details
   */
  async getRemovedExecutiveDetails(id: string) {
    return this.prisma.removedSalesExecutive.findUnique({
      where: { id },
    });
  }

  // ========================================
  // States and Cities
  // ========================================

  /**
   * Get all Indian states with GST codes from database
   */
  async getAllStates() {
    return this.prisma.state.findMany({
      select: {
        id: true,
        name: true,
        code: true,
        gstCode: true,
      },
      orderBy: {
        name: 'asc',
      },
    });
  }

  /**
   * Get cities by state GST code from database
   */
  async getCitiesByState(stateCode: string) {
    const state = await this.prisma.state.findUnique({
      where: { gstCode: stateCode },
      include: {
        cities: {
          select: {
            id: true,
            name: true,
            regionType: true, // Include regionType for auto-detection
          },
          orderBy: {
            name: 'asc',
          },
        },
      },
    });

    if (!state) {
      throw new NotFoundException(`State with GST code ${stateCode} not found`);
    }

    return {
      stateCode: state.gstCode,
      stateName: state.name,
      cities: state.cities, // Return full city objects with regionType
    };
  }
}
