import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  DEFAULT_PRODUCT_CODES,
  DEFAULT_PRODUCT_CODE,
  getProductLabel,
  getCapabilityMapFromConfig,
  normalizeProductCode,
  normalizePlanConfig,
} from '../subscriptions/subscription-config.util';

@Injectable()
export class PlansService {
  constructor(private prisma: PrismaService) {}

  private resolvePlanProductCode(config: unknown) {
    const raw =
      config && typeof config === 'object'
        ? (config as Record<string, unknown>)
        : {};
    return normalizeProductCode(raw.productCode, DEFAULT_PRODUCT_CODE);
  }

  private withProductDefaults(config: unknown, productCodeInput?: unknown) {
    const raw =
      config && typeof config === 'object'
        ? { ...(config as Record<string, unknown>) }
        : {};
    const productCode = normalizeProductCode(
      productCodeInput || raw.productCode,
      DEFAULT_PRODUCT_CODE,
    );
    const productLabel =
      String(raw.productLabel || getProductLabel(productCode)).trim() ||
      getProductLabel(productCode);
    return {
      ...raw,
      productCode,
      productLabel,
    };
  }

  private normalizeFeatureKeys(features?: string[]): string[] {
    if (!Array.isArray(features)) return [];
    return Array.from(
      new Set(features.map((f) => String(f || '').trim()).filter(Boolean)),
    );
  }

  private normalizePricing(pricing?: any[]) {
    if (!Array.isArray(pricing)) return [];
    return pricing
      .filter((p) => p?.region && p?.price !== undefined && p?.price !== null)
      .map((p) => ({
        region: p.region,
        price: p.price,
        interval: p.interval || 'YEARLY',
      }));
  }

  private deriveFeatureKeysFromConfig(config: unknown) {
    const normalized = normalizePlanConfig({ config });
    const map = getCapabilityMapFromConfig(normalized, 'plan');
    return Object.keys(map.features).filter((key) => map.features[key]);
  }

  async create(data: any) {
    const configInput = this.withProductDefaults(data.config, data.productCode);
    const config = normalizePlanConfig({
      config: configInput,
      plan: {
        name: data.name,
        productCode: data.productCode,
        yearlyPrice: data.yearlyPrice || 0,
        monthlyPrice: data.monthlyPrice || 0,
        userLimit: data.userLimit || 1,
        branchLimit: data.branchLimit || 1,
        invoiceLimit: data.invoiceLimit || 500,
      },
      featureKeys: this.normalizeFeatureKeys(data.features),
    });
    const featureKeys = this.normalizeFeatureKeys(
      data.features && data.features.length
        ? data.features
        : this.deriveFeatureKeysFromConfig(config),
    );
    const pricingData = this.normalizePricing(data.pricing);

    return this.prisma.plan.create({
      data: {
        name: data.name,
        description: data.description,
        productCode: config.productCode,
        monthlyPrice: 0,
        yearlyPrice: config.pricing.yearlyBasePrice,
        userLimit: config.limits.users,
        branchLimit: config.limits.branches,
        invoiceLimit: config.limits.invoicesPerYear,
        trialDays: data.trialDays || 14,
        isActive: data.isActive ?? true,
        config: config as any,
        features: {
          create: featureKeys.map((featureKey) => ({
            featureKey,
            isEnabled: true,
          })),
        },
        pricing: {
          create: pricingData,
        },
      },
      include: {
        features: true,
        pricing: true,
      },
    });
  }

  async findAll() {
    return this.prisma.plan.findMany({
      include: {
        features: true,
        pricing: true,
      },
    });
  }

  async findAllByProduct(args?: {
    productCode?: string;
    includeAll?: boolean;
  }) {
    const includeAll = Boolean(args?.includeAll);
    const productCode = normalizeProductCode(
      args?.productCode,
      DEFAULT_PRODUCT_CODE,
    );
    return this.prisma.plan.findMany({
      where: includeAll
        ? undefined
        : {
            OR: [
              { productCode },
              {
                config: {
                  path: ['productCode'],
                  equals: productCode,
                } as any,
              },
            ],
          },
      include: {
        features: true,
        pricing: true,
      },
    });
  }

  async listProducts() {
    const plans = await this.prisma.plan.findMany({
      select: { config: true, productCode: true },
    });
    const discovered = new Set<string>(DEFAULT_PRODUCT_CODES);
    for (const row of plans) {
      discovered.add(normalizeProductCode(row.productCode));
      discovered.add(this.resolvePlanProductCode(row.config));
    }
    return Array.from(discovered).map((code) => ({
      code,
      label: getProductLabel(code),
      isDefault: code === DEFAULT_PRODUCT_CODE,
    }));
  }

  async update(id: string, data: any) {
    const existingPlan = await this.prisma.plan.findUnique({
      where: { id },
      include: {
        features: true,
      },
    });
    if (!existingPlan) {
      throw new NotFoundException('Plan not found');
    }

    const requestedFeatureKeys =
      data.features !== undefined
        ? this.normalizeFeatureKeys(data.features)
        : undefined;

    const normalizedConfig = normalizePlanConfig({
      config:
        data.config !== undefined
          ? this.withProductDefaults(
              data.config,
              data.productCode ||
                this.resolvePlanProductCode(existingPlan.config),
            )
          : this.withProductDefaults(
              existingPlan.config as any,
              data.productCode ||
                this.resolvePlanProductCode(existingPlan.config),
            ),
      plan: {
        name: data.name ?? existingPlan.name,
        productCode:
          data.productCode ||
          this.resolvePlanProductCode(
            data.config !== undefined ? data.config : existingPlan.config,
          ),
        yearlyPrice:
          data.yearlyPrice !== undefined
            ? data.yearlyPrice
            : Number(existingPlan.yearlyPrice || 0),
        monthlyPrice:
          data.monthlyPrice !== undefined
            ? data.monthlyPrice
            : Number(existingPlan.monthlyPrice || 0),
        userLimit:
          data.userLimit !== undefined
            ? data.userLimit
            : Number(existingPlan.userLimit || 1),
        branchLimit:
          data.branchLimit !== undefined
            ? data.branchLimit
            : Number(existingPlan.branchLimit || 1),
        invoiceLimit:
          data.invoiceLimit !== undefined
            ? data.invoiceLimit
            : Number(existingPlan.invoiceLimit || 500),
      },
      featureKeys:
        requestedFeatureKeys ??
        existingPlan.features
          .filter((row) => row.isEnabled)
          .map((row) => row.featureKey),
    });

    const featureKeys =
      data.features !== undefined ? requestedFeatureKeys : undefined;
    const pricingData =
      data.pricing !== undefined
        ? this.normalizePricing(data.pricing)
        : undefined;

    const planData: any = {};
    const assignableFields = ['name', 'description', 'trialDays', 'isActive'];
    for (const field of assignableFields) {
      if (data[field] !== undefined) {
        planData[field] = data[field];
      }
    }
    planData.monthlyPrice = 0;
    planData.productCode = normalizedConfig.productCode;
    planData.yearlyPrice = normalizedConfig.pricing.yearlyBasePrice;
    planData.userLimit = normalizedConfig.limits.users;
    planData.branchLimit = normalizedConfig.limits.branches;
    planData.invoiceLimit = normalizedConfig.limits.invoicesPerYear;
    planData.config = normalizedConfig as any;

    return this.prisma.$transaction(async (tx) => {
      await tx.plan.update({
        where: { id },
        data: planData,
      });

      if (featureKeys !== undefined) {
        await tx.planFeature.deleteMany({ where: { planId: id } });
        const keysToPersist = featureKeys.length
          ? featureKeys
          : this.deriveFeatureKeysFromConfig(normalizedConfig);
        if (keysToPersist.length) {
          await tx.planFeature.createMany({
            data: keysToPersist.map((featureKey) => ({
              planId: id,
              featureKey,
              isEnabled: true,
            })),
          });
        }
      }

      if (pricingData !== undefined) {
        await tx.planPricing.deleteMany({ where: { planId: id } });
        if (pricingData.length) {
          await tx.planPricing.createMany({
            data: pricingData.map((row) => ({ ...row, planId: id })),
          });
        }
      }

      return tx.plan.findUnique({
        where: { id },
        include: {
          features: true,
          pricing: true,
        },
      });
    });
  }

  async remove(id: string) {
    // Delete plan and related data (cascade should handle features/pricing)
    return this.prisma.plan.delete({
      where: { id },
    });
  }
}
