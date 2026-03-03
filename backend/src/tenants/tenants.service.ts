import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { SettingScope, Tenant, UserRole } from '@prisma/client';
import { SalesService } from '../sales/sales.service';
import {
  ADMIN_GST_MASTER_SECTION,
  normalizeAdminGstMasterConfig,
  resolveTenantDefaultsFromGlobal,
} from '../common/config/gst-master.config';

@Injectable()
export class TenantsService {
  constructor(
    private prisma: PrismaService,
    private salesService: SalesService,
  ) { }

  private normalizeInventoryCostingMethod(value: unknown) {
    const normalized = String(value || '')
      .trim()
      .toUpperCase()
      .replace(/[\s-]+/g, '_');
    if (normalized === 'FIFO') return 'FIFO';
    if (normalized === 'FEFO') return 'FEFO';
    if (normalized === 'BATCH_LOT') return 'BATCH_LOT';
    if (normalized === 'STANDARD_COST') return 'STANDARD_COST';
    return 'MOVING_AVERAGE';
  }

  private withInventoryCostingDefaults(config: Record<string, unknown>) {
    return {
      ...config,
      inventoryCostingMethod: this.normalizeInventoryCostingMethod(
        config.inventoryCostingMethod,
      ),
      allowNegativeStock: Boolean(config.allowNegativeStock),
      allowDecimalQty:
        config.allowDecimalQty === undefined
          ? true
          : Boolean(config.allowDecimalQty),
    };
  }

  private async getGlobalGstMasterConfig() {
    const setting = await this.prisma.platformSetting.findUnique({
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

  async create(data: {
    name: string;
    businessType: string;
    address?: string;
    pincode?: string;
    phone?: string;
    gstin?: string;
    email?: string;
    state?: string;
    stateCode?: string;
    city?: string;
    onboardingChoice?: 'TRIAL' | 'SUBSCRIPTION';
    planId?: string;
    onboardedBy?: 'TENANT' | 'ADMIN' | 'SALES';
    onboardedById?: string;
  }) {
    const globalGstMaster = await this.getGlobalGstMasterConfig();
    const { primary, secondary } = resolveTenantDefaultsFromGlobal(
      globalGstMaster,
      null,
      null,
    );
    const onboardingChoice = data.onboardingChoice || 'TRIAL';
    const isTrial = onboardingChoice === 'TRIAL';

    let trialEndDate: Date | null = null;
    if (isTrial) {
      const date = new Date();
      date.setDate(date.getDate() + 7);
      trialEndDate = date;
    }

    // 1. Create Tenant
    // Note: We use any cast for enum values to avoid TS errors until client is fully regenerated in IDE context
    const tenant = await this.prisma.tenant.create({
      data: {
        name: data.name,
        businessType: data.businessType,
        address: data.address,
        pincode: data.pincode,
        state: data.state,
        stateCode: data.stateCode,
        city: data.city,
        phone: data.phone,
        gstin: data.gstin,
        email: data.email,
        onboardingChoice: onboardingChoice as any,
        isTrial: isTrial,
        trialStartDate: isTrial ? new Date() : null,
        trialEndDate: trialEndDate,
        canCreateInvoice: true, // Always true initially (Trial has full access, Subscription has access)
        onboardedBy: (data.onboardedBy || 'TENANT') as any,
        onboardedById: data.onboardedById,
        businessConfig: {
          invoiceTemplate: 'Classic',
          inventoryEnabled: true,
          taxIncluded: false,
          inventoryCostingMethod: 'MOVING_AVERAGE',
          allowNegativeStock: false,
          allowDecimalQty: true,
          gstRates: globalGstMaster.rates,
          defaultGstRate: primary,
          defaultGstRateSecondary: secondary,
        },
      },
    });

    // 2. Handle Subscription if chosen
    if (onboardingChoice === 'SUBSCRIPTION' && data.planId) {
      const plan = await this.prisma.plan.findUnique({
        where: { id: data.planId },
      });
      if (plan) {
        // Calculate end date based on plan interval (assuming Yearly for now as per seed)
        // TODO: Fetch plan interval logic properly
        const endDate = new Date();
        endDate.setFullYear(endDate.getFullYear() + 1);

        await this.prisma.subscription.create({
          data: {
            tenantId: tenant.id,
            planId: data.planId,
            status: 'ACTIVE',
            startDate: new Date(),
            endDate: endDate,
            paymentStatus: 'PAID', // Simulating successful payment
            amountPaid: 0, // Should come from plan price
          },
        });
      }
    }

    // 3. Update Sales Stats if onboarded by Sales
    if (data.onboardedBy === 'SALES' && data.onboardedById) {
      // onboardedById for SALES should be the User ID or SalesExecutive ID?
      // Doc says "onboarded_by_user_id". My schema has `SalesExecutive.userId`.
      // Let's assume passed ID is the `userId` or `id` of SalesExecutive.
      // Safe to assume it's `userId` usually in this context, but let's check.
      // If it's the SalesExecutive ID (profile ID), we update directly.

      // Try to find matching SalesExecutive by ID or UserID
      const salesExec = await this.prisma.salesExecutive.findFirst({
        where: {
          OR: [{ id: data.onboardedById }, { userId: data.onboardedById }],
        },
      });

      if (salesExec) {
        await this.prisma.salesExecutive.update({
          where: { id: salesExec.id },
          data: {
            totalTenantsOnboarded: { increment: 1 },
            activeTenantsCount: { increment: 1 },
          },
        });
      }
    }

    return tenant;
  }

  async findAll() {
    return this.prisma.tenant.findMany({
      include: {
        subscription: {
          include: { plan: true },
        },
        activation: {
          include: { salesExecutive: true },
        },
        createdBy: true,
      },
    });
  }

  async findOne(id: string) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id },
      include: {
        users: true,
        overrides: true,
        _count: {
          select: {
            users: true,
            branches: true,
            invoices: true,
          },
        },
        tenantAddons: {
          where: { status: 'ACTIVE' },
          include: {
            addon: {
              include: {
                features: true,
              },
            },
          },
          orderBy: { createdAt: 'desc' },
        },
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

    if (!tenant) {
      throw new NotFoundException(`Tenant with ID ${id} not found`);
    }

    const globalGstMaster = await this.getGlobalGstMasterConfig();
    const tenantBusinessConfig =
      tenant.businessConfig && typeof tenant.businessConfig === 'object'
        ? (tenant.businessConfig as Record<string, unknown>)
        : {};
    const normalizedBusinessConfig =
      this.withInventoryCostingDefaults(tenantBusinessConfig);
    const { primary, secondary } = resolveTenantDefaultsFromGlobal(
      globalGstMaster,
      tenantBusinessConfig.defaultGstRate,
      tenantBusinessConfig.defaultGstRateSecondary,
    );

    // Format response to match frontend expectations
    return {
      ...tenant,
      businessConfig: {
        ...normalizedBusinessConfig,
        gstRates: globalGstMaster.rates,
        defaultGstRate: primary,
        defaultGstRateSecondary: secondary,
      },
      plan: tenant.subscription?.plan || null,
    };
  }

  async update(
    id: string,
    data: {
      name?: string;
      businessType?: string;
      phone?: string;
      email?: string;
      street?: string;
      city?: string;
      pincode?: string;
      state?: string;
      stateCode?: string;
      planId?: string;
      businessConfig?: any;
    },
  ) {
    // Prepare update data (excluding GSTIN which cannot be changed)
    const updateData: any = {};
    let normalizedTenantEmail: string | undefined;

    if (data.name !== undefined) updateData.name = data.name;
    if (data.businessType !== undefined) updateData.businessType = data.businessType;
    if (data.phone !== undefined) updateData.phone = data.phone;
    if (data.email !== undefined) {
      normalizedTenantEmail = String(data.email || '').trim().toLowerCase();
      if (!normalizedTenantEmail) {
        throw new BadRequestException('Email cannot be empty');
      }
      updateData.email = normalizedTenantEmail;
    }
    if (data.street !== undefined) updateData.street = data.street;
    if (data.city !== undefined) updateData.city = data.city;
    if (data.pincode !== undefined) updateData.pincode = data.pincode;
    if (data.state !== undefined) updateData.state = data.state;
    if (data.stateCode !== undefined) updateData.stateCode = data.stateCode;

    // Update tenant
    const currentTenant = await this.prisma.tenant.findUnique({
      where: { id },
    });

    if (data.businessConfig) {
      const globalGstMaster = await this.getGlobalGstMasterConfig();
      const mergedBusinessConfig = {
        ...((currentTenant?.businessConfig as Record<string, unknown>) || {}),
        ...(data.businessConfig as Record<string, unknown>),
      };
      const normalizedBusinessConfig = this.withInventoryCostingDefaults(
        mergedBusinessConfig,
      );
      const { primary, secondary } = resolveTenantDefaultsFromGlobal(
        globalGstMaster,
        normalizedBusinessConfig['defaultGstRate'],
        normalizedBusinessConfig['defaultGstRateSecondary'],
      );

      updateData.businessConfig = {
        ...normalizedBusinessConfig,
        gstRates: globalGstMaster.rates,
        defaultGstRate: primary,
        defaultGstRateSecondary: secondary,
      };
    }

    const primaryTenantAdmin = normalizedTenantEmail
      ? await this.prisma.user.findFirst({
          where: {
            tenantId: id,
            role: UserRole.TENANT_ADMIN,
          },
          orderBy: { createdAt: 'asc' },
          select: { id: true, email: true },
        })
      : null;

    if (normalizedTenantEmail) {
      const existingTenant = await this.prisma.tenant.findFirst({
        where: {
          id: { not: id },
          email: {
            equals: normalizedTenantEmail,
            mode: 'insensitive',
          },
        },
        select: { id: true, name: true },
      });
      if (existingTenant) {
        throw new BadRequestException(
          'This email address is already in use. Please use a different email.',
        );
      }

      const existingUser = await this.prisma.user.findFirst({
        where: {
          email: {
            equals: normalizedTenantEmail,
            mode: 'insensitive',
          },
          ...(primaryTenantAdmin?.id
            ? { id: { not: primaryTenantAdmin.id } }
            : {}),
        },
        select: { id: true },
      });
      if (existingUser) {
        throw new BadRequestException(
          'This email address is already in use. Please use a different email.',
        );
      }
    }

    await this.prisma.$transaction(async (tx) => {
      const tenant = await tx.tenant.update({
        where: { id },
        data: updateData,
        include: {
          subscription: {
            include: {
              plan: true,
            },
          },
        },
      });

      if (
        normalizedTenantEmail &&
        primaryTenantAdmin &&
        primaryTenantAdmin.email !== normalizedTenantEmail
      ) {
        await tx.user.update({
          where: { id: primaryTenantAdmin.id },
          data: { email: normalizedTenantEmail },
        });
      }

      // If plan is being changed, update subscription
      if (data.planId && tenant.subscription) {
        await tx.subscription.update({
          where: { id: tenant.subscription.id },
          data: { planId: data.planId },
        });
      }
    });

    return this.findOne(id);
  }

  async updateStatus(id: string, status: 'ACTIVE' | 'SUSPENDED' | 'REMOVED') {
    const statusEnum = status as any;
    return this.prisma.tenant.update({
      where: { id },
      data: { status: statusEnum },
    });
  }

  async permanentDelete(id: string) {
    // Find tenant first to check for sales onboarding
    const tenant = await this.prisma.tenant.findUnique({ where: { id } });

    if (tenant && tenant.onboardedBy === 'SALES' && tenant.onboardedById) {
      // Decrement active tenants count
      // onboardedById assumed to be UserId or SalesId.
      // We search for SalesExecutive linked to this ID.
      const salesExec = await this.prisma.salesExecutive.findFirst({
        where: {
          OR: [{ id: tenant.onboardedById }, { userId: tenant.onboardedById }],
        },
      });

      if (salesExec) {
        await this.prisma.salesExecutive.update({
          where: { id: salesExec.id },
          data: {
            activeTenantsCount: {
              decrement: 1,
            },
          },
        });

        // Ensure it doesn't go below 0 (Postgres handles this if using check constraint, but here we trust logic or use raw query if needed.
        // Prisma decrement handles it but won't stop at 0 if unchecked.
        // Ideally: data: { activeTenantsCount: { set: Math.max(0, salesExec.activeTenantsCount - 1) } }
        // But since we can't do mix of update and js calculation atomic easily without read, let's just decrement.
      }
    }

    // Delete tenant (cascading deletes related data)
    return this.prisma.tenant.delete({
      where: { id },
    });
  }

  // ===================================
  // Upgrade Methods
  // ===================================

  async upgradePreview(data: {
    planId: string;
    region: 'RURAL' | 'SEMI_URBAN' | 'URBAN';
    addOnIds?: string[];
    hasGST: boolean;
    interval?: 'MONTHLY' | 'YEARLY'; // START
  }) {
    return this.salesService.calculatePricing(data);
  }

  async initiateUpgrade(
    id: string,
    data: {
      planId: string;
      region: 'RURAL' | 'SEMI_URBAN' | 'URBAN';
      addOnIds?: string[];
      hasGST: boolean;
      contactPerson: string;
      phone: string;
      email: string;
      gstin?: string;
      interval?: 'MONTHLY' | 'YEARLY'; // NEW
    },
  ) {
    // 1. Get Pricing
    const pricing = await this.salesService.calculatePricing({
      planId: data.planId,
      region: data.region,
      addOnIds: data.addOnIds,
      hasGST: data.hasGST,
      interval: data.interval, // NEW
    });

    // 2. Create Payment Request
    // We assume User is upgrading directly, so no Sales ID
    const tenant = await this.prisma.tenant.findUnique({ where: { id } });
    if (!tenant) throw new Error('Tenant not found');
    const activation = await this.prisma.salesActivation.findUnique({
      where: { tenantId: id },
      select: { salesId: true },
    });

    const quotationNumber = `UPG-${Date.now()}`; // Upgrade Quotation

    const paymentRequest = await this.salesService.createPaymentRequest({
      quotationNumber,
      businessName: tenant.name,
      contactEmail: data.email,
      contactPhone: data.phone,
      amount: pricing.subtotal, // Base Amount
      gstAmount: pricing.gst,
      totalAmount: pricing.total,
      salesId: activation?.salesId, // Credit original sales executive if present
      metadata: {
        type: 'SUBSCRIPTION_UPGRADE',
        tenantId: id,
        planId: data.planId,
        region: data.region,
        addOnIds: data.addOnIds,
        interval: data.interval, // NEW
        salesId: activation?.salesId || null,
      },
    });

    return {
      quotationNumber,
      pricing,
      paymentRequest,
    };
  }
}
