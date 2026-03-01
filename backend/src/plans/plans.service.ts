import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class PlansService {
  constructor(private prisma: PrismaService) { }

  private normalizeFeatureKeys(features?: string[]): string[] {
    if (!Array.isArray(features)) return [];
    return Array.from(
      new Set(
        features
          .map((f) => String(f || '').trim())
          .filter(Boolean),
      ),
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

  async create(data: any) {
    const featureKeys = this.normalizeFeatureKeys(data.features);
    const pricingData = this.normalizePricing(data.pricing);

    return this.prisma.plan.create({
      data: {
        name: data.name,
        description: data.description,
        monthlyPrice: data.monthlyPrice || 0,
        yearlyPrice: data.yearlyPrice || 0,
        userLimit: data.userLimit || 1,
        branchLimit: data.branchLimit || 1,
        invoiceLimit: data.invoiceLimit || 500,
        trialDays: data.trialDays || 14,
        isActive: data.isActive ?? true,
        config: data.config || {},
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

  async update(id: string, data: any) {
    const featureKeys =
      data.features !== undefined
        ? this.normalizeFeatureKeys(data.features)
        : undefined;
    const pricingData =
      data.pricing !== undefined ? this.normalizePricing(data.pricing) : undefined;

    const planData: any = {};
    const assignableFields = [
      'name',
      'description',
      'monthlyPrice',
      'yearlyPrice',
      'userLimit',
      'branchLimit',
      'invoiceLimit',
      'trialDays',
      'isActive',
      'config',
    ];
    for (const field of assignableFields) {
      if (data[field] !== undefined) {
        planData[field] = data[field];
      }
    }

    return this.prisma.$transaction(async (tx) => {
      await tx.plan.update({
        where: { id },
        data: planData,
      });

      if (featureKeys !== undefined) {
        await tx.planFeature.deleteMany({ where: { planId: id } });
        if (featureKeys.length) {
          await tx.planFeature.createMany({
            data: featureKeys.map((featureKey) => ({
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
