import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class AddOnsService {
  constructor(private prisma: PrismaService) {}

  /**
   * Get all add-ons with their features and plan mappings
   */
  async findAll() {
    return this.prisma.addOn.findMany({
      include: {
        features: true,
        planMappings: {
          include: {
            plan: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        },
      },
      where: {
        isActive: true,
      },
    });
  }

  /**
   * Get add-ons available for a specific plan
   * Filters out add-ons not mapped to the plan
   */
  async findByPlan(planId: string) {
    return this.prisma.addOn.findMany({
      where: {
        isActive: true,
        planMappings: {
          some: {
            planId: planId,
            isAvailable: true,
          },
        },
      },
      include: {
        features: true,
        planMappings: {
          where: {
            planId: planId,
          },
        },
      },
    });
  }

  /**
   * Get add-ons available for a plan by name
   * Also filters out features already included in the plan
   */
  async findAvailableForPlan(planName: string) {
    // Get the plan with its features
    const plan = await this.prisma.plan.findFirst({
      where: { name: planName },
      include: {
        features: true,
      },
    });

    if (!plan) {
      return [];
    }

    // Get plan feature keys
    const planFeatureKeys = plan.features.map((f) => f.featureKey);

    // Get all add-ons mapped to this plan
    const addOns = await this.prisma.addOn.findMany({
      where: {
        isActive: true,
        planMappings: {
          some: {
            planId: plan.id,
            isAvailable: true,
          },
        },
      },
      include: {
        features: true,
        planMappings: true,
      },
    });

    // Filter out add-ons where ALL features are already in the plan
    return addOns.filter((addon) => {
      // If it's a COUNT type addon (Scale Pack, Invoice Booster), always show it
      if (addon.type === 'COUNT') {
        return true;
      }

      // For BUNDLE type, check if any feature is NOT in the plan
      const addonFeatureKeys = addon.features.map((f) => f.featureKey);
      const hasNewFeatures = addonFeatureKeys.some(
        (key) => !planFeatureKeys.includes(key),
      );

      return hasNewFeatures;
    });
  }

  /**
   * Create a new add-on with features and plan mappings
   */
  async create(data: any) {
    const featuresFromPayload: string[] = Array.isArray(data.features)
      ? data.features
      : data.featureKey
        ? [data.featureKey]
        : [];
    const planIdsFromPayload: string[] = Array.isArray(data.planIds)
      ? data.planIds
      : Array.isArray(data.availablePlans)
        ? data.availablePlans
        : [];

    return this.prisma.addOn.create({
      data: {
        name: data.name,
        type: data.type || 'BUNDLE',
        description: data.description || data.name,
        priceMonthly: data.priceMonthly ?? data.monthlyPrice ?? 0,
        priceYearly: data.priceYearly ?? data.yearlyPrice ?? 0,
        isActive: data.isActive ?? true,
        features: featuresFromPayload.length
          ? {
              create: featuresFromPayload.map((featureKey: string) => ({
                featureKey,
              })),
            }
          : undefined,
        planMappings: planIdsFromPayload.length
          ? {
              create: planIdsFromPayload.map((planId: string) => ({
                planId,
                isAvailable: true,
              })),
            }
          : undefined,
      },
      include: {
        features: true,
        planMappings: true,
      },
    });
  }

  /**
   * Update an add-on
   */
  async update(id: string, data: any) {
    const featuresFromPayload: string[] = Array.isArray(data.features)
      ? data.features
      : data.featureKey
        ? [data.featureKey]
        : [];
    const planIdsFromPayload: string[] = Array.isArray(data.planIds)
      ? data.planIds
      : Array.isArray(data.availablePlans)
        ? data.availablePlans
        : [];

    // Delete existing features and mappings if provided
    if (featuresFromPayload.length) {
      await this.prisma.addonFeature.deleteMany({
        where: { addonId: id },
      });
    }

    if (planIdsFromPayload.length) {
      await this.prisma.addonPlanMapping.deleteMany({
        where: { addonId: id },
      });
    }

    return this.prisma.addOn.update({
      where: { id },
      data: {
        name: data.name,
        description: data.description || data.name,
        type: data.type,
        priceMonthly: data.priceMonthly ?? data.monthlyPrice,
        priceYearly: data.priceYearly ?? data.yearlyPrice,
        isActive: data.isActive,
        features: featuresFromPayload.length
          ? {
              create: featuresFromPayload.map((featureKey: string) => ({
                featureKey,
              })),
            }
          : undefined,
        planMappings: planIdsFromPayload.length
          ? {
              create: planIdsFromPayload.map((planId: string) => ({
                planId,
                isAvailable: true,
              })),
            }
          : undefined,
      },
      include: {
        features: true,
        planMappings: true,
      },
    });
  }

  async remove(id: string) {
    await this.prisma.addonFeature.deleteMany({
      where: { addonId: id },
    });
    await this.prisma.addonPlanMapping.deleteMany({
      where: { addonId: id },
    });
    return this.prisma.addOn.delete({
      where: { id },
    });
  }
}
