// @ts-nocheck
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  Prisma,
  SettingScope,
  TaxMode,
  Tenant,
  GlobalRole,
  TenantRole,
} from '@prisma/client';
import { SalesService } from '../../products/billx/sales/sales.service';
import {
  ADMIN_GST_MASTER_SECTION,
  normalizeAdminGstMasterConfig,
  resolveTenantDefaultsFromGlobal,
} from '../common/config/gst-master.config';
import {
  normalizeTaxMode,
  resolveTaxModeContext,
} from '../common/config/tax-mode.config';
import {
  normalizeTenantPaymentConfig,
  resolveBranchOnlyPaymentProfile,
  resolvePaymentProfile,
  toLegacyBankDetails,
} from '../common/config/payment-profile.config';
import { normalizePlanConfig } from '../subscriptions/subscription-config.util';
import { OutboxService } from '../outbox/outbox.service';

@Injectable()
export class TenantsService {
  constructor(
    private prisma: PrismaService,
    private salesService: SalesService,
    private outboxService: OutboxService,
  ) {}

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

  private toBusinessConfigRecord(value: unknown): Record<string, unknown> {
    return value && typeof value === 'object'
      ? (value as Record<string, unknown>)
      : {};
  }

  private normalizeAndValidatePaymentConfig(
    rawBusinessConfig: Record<string, unknown>,
    fallbackPayeeName: string,
  ) {
    const normalizedPayment = normalizeTenantPaymentConfig(
      rawBusinessConfig,
      fallbackPayeeName,
    );

    return {
      upiId: normalizedPayment.upiId,
      upiPayeeName: normalizedPayment.upiPayeeName || fallbackPayeeName || '',
      upiQrEnabled: Boolean(normalizedPayment.upiQrEnabled),
      bankDetails: normalizedPayment.bankDetails,
    };
  }

  private normalizeTenantProfileImage(value: unknown): string | null {
    const raw = String(value ?? '').trim();
    if (!raw) return null;

    if (/^https?:\/\//i.test(raw) || raw.startsWith('/uploads/')) {
      if (raw.length > 2048) {
        throw new BadRequestException(
          'Business profile image URL is too long.',
        );
      }
      return raw;
    }

    const dataUrlPrefix = /^data:image\/(png|jpe?g|webp|gif);base64,/i;
    if (!dataUrlPrefix.test(raw)) {
      throw new BadRequestException(
        'Business profile image must be PNG, JPG, WEBP or GIF.',
      );
    }

    const commaIndex = raw.indexOf(',');
    const base64Payload = commaIndex >= 0 ? raw.slice(commaIndex + 1) : '';
    if (!base64Payload || !/^[A-Za-z0-9+/=\s]+$/.test(base64Payload)) {
      throw new BadRequestException('Business profile image data is invalid.');
    }

    const normalizedPayload = base64Payload.replace(/\s+/g, '');
    const approximateBytes = Math.floor((normalizedPayload.length * 3) / 4);
    const maxBytes = 2 * 1024 * 1024;
    if (approximateBytes > maxBytes) {
      throw new BadRequestException(
        'Business profile image must be 2MB or smaller.',
      );
    }

    return raw;
  }

  private normalizeUpgradeMigrationMode(value: unknown) {
    const normalized = String(value || '')
      .trim()
      .toUpperCase();
    if (
      normalized === 'CONTINUE_TRIAL_DATA' ||
      normalized === 'START_FRESH' ||
      normalized === 'CONTINUE_EXTERNAL_SYSTEM'
    ) {
      return normalized;
    }
    throw new BadRequestException(
      'Invalid migration mode. Use CONTINUE_TRIAL_DATA, START_FRESH, or CONTINUE_EXTERNAL_SYSTEM.',
    );
  }

  private getCurrentFinancialYearMeta(date = new Date()) {
    const month = date.getMonth();
    const year = date.getFullYear();
    const startYear = month >= 3 ? year : year - 1;
    const fyShort = (startYear % 100).toString();
    const fyDb = `${startYear % 100}-${(startYear + 1) % 100}`;
    return { fyDb, fyShort };
  }

  private normalizeInvoicePrefix(value: unknown) {
    const normalized = String(value || '')
      .trim()
      .toUpperCase()
      .replace(/\s+/g, '-')
      .replace(/[^A-Z0-9-_]/g, '');
    if (!normalized) {
      throw new BadRequestException('Invoice prefix is required.');
    }
    if (normalized.length > 20) {
      throw new BadRequestException(
        'Invoice prefix is too long (max 20 chars).',
      );
    }
    return normalized;
  }

  private async purgeTenantOperationalData(
    tx: Prisma.TransactionClient,
    tenantId: string,
  ) {
    // 1. Core data purge
    await tx.bankStatementEntry.deleteMany({ where: { tenantId } });
    await tx.journalLine.deleteMany({
      where: { journalEntry: { tenantId } },
    });
    await tx.journalEntry.deleteMany({ where: { tenantId } });

    // 2. Dispatch domain event to notify other modules (BillX, TaskX) to delete their own data
    await this.outboxService.createEvent(tx, {
      eventType: 'TenantDeletedEvent',
      aggregateType: 'Tenant',
      aggregateId: tenantId,
      tenantId: tenantId,
      payload: { tenantId },
    });

    await tx.branchInventoryBalance.deleteMany({ where: { tenantId } });
    await tx.stockAdjustment.deleteMany({ where: { tenantId } });
    await tx.stockTransferItem.deleteMany({
      where: { stockTransfer: { tenantId } },
    });
    await tx.stockTransfer.deleteMany({ where: { tenantId } });
    await tx.refund.deleteMany({
      where: {
        OR: [{ creditNote: { tenantId } }, { debitNote: { tenantId } }],
      },
    });
    await tx.creditAdjustment.deleteMany({
      where: { creditNote: { tenantId } },
    });
    await tx.debitAdjustment.deleteMany({
      where: { debitNote: { tenantId } },
    });
    await tx.customerCredit.deleteMany({ where: { tenantId } });
    await tx.supplierCredit.deleteMany({ where: { tenantId } });
    await tx.creditNote.deleteMany({ where: { tenantId } });
    await tx.debitNote.deleteMany({ where: { tenantId } });
    await tx.payment.deleteMany({ where: { invoice: { tenantId } } });
    const deletedInvoices = await tx.invoice.deleteMany({
      where: { tenantId },
    });
    await tx.purchasePayment.deleteMany({
      where: { purchase: { tenantId } },
    });
    await tx.purchase.deleteMany({ where: { tenantId } });
    await tx.expense.deleteMany({ where: { tenantId } });
    await tx.supplier.deleteMany({ where: { tenantId } });
    const deletedCustomers = await tx.customer.deleteMany({
      where: { tenantId },
    });
    await tx.stockLayer.deleteMany({ where: { tenantId } });
    const deletedItems = await tx.item.deleteMany({ where: { tenantId } });

    return {
      invoices: deletedInvoices.count,
      customers: deletedCustomers.count,
      items: deletedItems.count,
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

  async create(
    data: {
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
      profileImageUrl?: string | null;
      onboardingChoice?: 'TRIAL' | 'SUBSCRIPTION';
      planId?: string;
      onboardedBy?: 'TENANT' | 'ADMIN' | 'SALES';
      onboardedById?: string;
      createdById?: string;
    },
    options?: { actorUserId?: string; actorRole?: GlobalRole | TenantRole },
  ) {
    const globalGstMaster = await this.getGlobalGstMasterConfig();
    const { primary, secondary } = resolveTenantDefaultsFromGlobal(
      globalGstMaster,
      null,
      null,
    );
    const onboardingChoice = data.onboardingChoice || 'TRIAL';
    const isTrial = onboardingChoice === 'TRIAL';
    const tenantDefaultTaxMode = data.gstin ? TaxMode.GST : TaxMode.NON_GST;

    let trialEndDate: Date | null = null;
    if (isTrial) {
      const date = new Date();
      date.setDate(date.getDate() + 7);
      trialEndDate = date;
    }

    // Wrap in transaction to support outbox pattern
    const tenant = await this.prisma.$transaction(async (tx) => {
      // 1. Create Tenant
      // Note: We use any cast for enum values to avoid TS errors until client is fully regenerated in IDE context
      const tenantRow = await tx.tenant.create({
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
          createdById: data.createdById || options?.actorUserId || null,
          profileImageUrl: this.normalizeTenantProfileImage(
            data.profileImageUrl,
          ),
          defaultTaxMode: tenantDefaultTaxMode,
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
            defaultTaxMode: tenantDefaultTaxMode,
            gstRates: globalGstMaster.rates,
            defaultGstRate: primary,
            defaultGstRateSecondary: secondary,
            payment: {
              upiId: '',
              upiPayeeName: data.name,
              upiQrEnabled: true,
              bankDetails: {
                bankAccountName: '',
                bankAccountNumber: '',
                bankIFSC: '',
                bankName: '',
                bankBranch: '',
              },
            },
            bankDetails: {
              bankName: '',
              accountNumber: '',
              ifscCode: '',
              branchName: '',
            },
          },
        },
      });

      // 2. Handle Subscription if chosen
      if (onboardingChoice === 'SUBSCRIPTION' && data.planId) {
        const plan = await tx.plan.findUnique({
          where: { id: data.planId },
          include: {
            features: true,
          },
        });
        if (plan) {
          const planSnapshot = normalizePlanConfig({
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
          const endDate = new Date();
          endDate.setFullYear(endDate.getFullYear() + 1);

          await tx.subscription.create({
            data: {
              tenantId: tenantRow.id,
              planId: data.planId,
              productCode: plan.productCode,
              termYears: 1,
              planSnapshot: planSnapshot as any,
              billingCycle: 'YEARLY',
              status: 'ACTIVE',
              startDate: new Date(),
              endDate: endDate,
              paymentStatus: 'PAID', // Simulating successful payment
              amountPaid: 0, // Should come from plan price
            } as any,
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
        const salesExec = await tx.salesExecutive.findFirst({
          where: {
            OR: [{ id: data.onboardedById }, { userId: data.onboardedById }],
          },
        });

        if (salesExec) {
          await tx.salesExecutive.update({
            where: { id: salesExec.id },
            data: {
              totalTenantsOnboarded: { increment: 1 },
              activeTenantsCount: { increment: 1 },
            },
          });
        }
      }

      // Tenant admin can own multiple tenants under a single global login.
      if (options?.actorUserId && options?.actorRole === TenantRole.ADMIN) {
        await tx.tenantUser.upsert({
          where: {
            tenantId_userId: {
              tenantId: tenantRow.id,
              userId: options.actorUserId,
            },
          },
          update: {
            role: TenantRole.ADMIN,
            isDefault: false,
          },
          create: {
            tenantId: tenantRow.id,
            userId: options.actorUserId,
            role: TenantRole.ADMIN,
            isDefault: false,
          },
        });

        // Dual Write to new TenantProductRole
        const productCodeToAssign = 'VMBILLX';

        let product = await tx.product.findUnique({
          where: { code: productCodeToAssign },
        });

        // Auto-seed for development/migration phase if missing
        if (!product) {
          product = await tx.product.create({
            data: {
              code: productCodeToAssign,
              name: 'VM BillX',
              description: 'Invoicing and Billing software',
            },
          });
        }

        await tx.tenantProductRole.upsert({
          where: {
            tenantId_userId_productId: {
              tenantId: tenantRow.id,
              userId: options.actorUserId,
              productId: product.id,
            },
          },
          update: { role: 'ADMIN' },
          create: {
            tenantId: tenantRow.id,
            userId: options.actorUserId,
            productId: product.id,
            role: 'ADMIN',
          },
        });
      }

      await this.outboxService.createEvent(tx, {
        eventType: 'TenantCreatedEvent',
        aggregateType: 'Tenant',
        aggregateId: tenantRow.id,
        tenantId: tenantRow.id,
        payload: { name: tenantRow.name, email: tenantRow.email },
      });

      return tenantRow;
    });

    return tenant;
  }

  async findAll(options?: {
    actorRole?: GlobalRole | TenantRole;
    tenantIds?: string[];
  }) {
    const actorRole = options?.actorRole;
    const tenantIds = Array.isArray(options?.tenantIds)
      ? options?.tenantIds.map((id) => String(id || '').trim()).filter(Boolean)
      : [];

    const isGlobalActor =
      actorRole === GlobalRole.SUPER_ADMIN ||
      actorRole === GlobalRole.SALES_EXECUTIVE;

    const where = !isGlobalActor
      ? {
          id: {
            in: tenantIds.length > 0 ? tenantIds : ['__no_tenant_access__'],
          },
        }
      : undefined;

    return this.prisma.tenant.findMany({
      where,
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

  async findOne(
    id: string,
    branchId?: string,
    actor?: { role?: GlobalRole | TenantRole; branchId?: string | null },
  ) {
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

    const actorRole = String(actor?.role || '').toUpperCase();
    const isTenantUser = actorRole === TenantRole.USER;
    if (
      isTenantUser &&
      actor?.branchId &&
      branchId &&
      actor.branchId !== branchId
    ) {
      throw new ForbiddenException(
        'Tenant users can access only their assigned branch details',
      );
    }
    const effectiveBranchId = isTenantUser
      ? actor?.branchId || branchId
      : branchId;

    const selectedBranch = effectiveBranchId
      ? await this.prisma.branch.findFirst({
          where: { id: effectiveBranchId, tenantId: id },
          select: {
            id: true,
            name: true,
            code: true,
            address: true,
            phone: true,
            email: true,
            gstin: true,
            taxMode: true,
            nonGstBillingMode: true,
            upiId: true,
            upiPayeeName: true,
            upiQrEnabled: true,
            bankAccountName: true,
            bankAccountNumber: true,
            bankIFSC: true,
            bankName: true,
            bankBranch: true,
          },
        })
      : null;

    const globalGstMaster = await this.getGlobalGstMasterConfig();
    const tenantBusinessConfig = this.toBusinessConfigRecord(
      tenant.businessConfig,
    );
    const normalizedBusinessConfig =
      this.withInventoryCostingDefaults(tenantBusinessConfig);
    const taxModeContext = resolveTaxModeContext({
      tenant: {
        defaultTaxMode: tenant.defaultTaxMode,
        businessConfig: tenantBusinessConfig,
      },
      branch: selectedBranch,
    });
    const { primary, secondary } = resolveTenantDefaultsFromGlobal(
      globalGstMaster,
      tenantBusinessConfig.defaultGstRate,
      tenantBusinessConfig.defaultGstRateSecondary,
    );
    const resolvedPaymentProfile = isTenantUser
      ? resolveBranchOnlyPaymentProfile({
          branch: selectedBranch,
          fallbackPayeeName: tenant.name,
        })
      : resolvePaymentProfile({
          tenantBusinessConfig,
          branch: selectedBranch,
          fallbackPayeeName: tenant.name,
        });
    const tenantPaymentConfig = this.normalizeAndValidatePaymentConfig(
      tenantBusinessConfig,
      tenant.name,
    );
    const scopedPaymentConfig = isTenantUser
      ? {
          upiId: resolvedPaymentProfile.upiId,
          upiPayeeName: resolvedPaymentProfile.upiPayeeName || tenant.name,
          upiQrEnabled: resolvedPaymentProfile.upiQrEnabled,
          bankDetails: resolvedPaymentProfile.bankDetails,
        }
      : tenantPaymentConfig;

    // Format response to match frontend expectations
    return {
      ...tenant,
      phone: isTenantUser ? selectedBranch?.phone || '' : tenant.phone,
      email: isTenantUser ? selectedBranch?.email || '' : tenant.email,
      gstin: isTenantUser ? selectedBranch?.gstin || '' : tenant.gstin,
      street: isTenantUser ? selectedBranch?.address || '' : tenant.street,
      address: isTenantUser ? selectedBranch?.address || '' : tenant.address,
      businessConfig: {
        ...normalizedBusinessConfig,
        payment: scopedPaymentConfig,
        upiId: scopedPaymentConfig.upiId,
        upiPayeeName: scopedPaymentConfig.upiPayeeName,
        upiQrEnabled: scopedPaymentConfig.upiQrEnabled,
        bankDetails: toLegacyBankDetails(scopedPaymentConfig.bankDetails),
        defaultTaxMode: taxModeContext.tenantDefaultTaxMode,
        gstRates: globalGstMaster.rates,
        defaultGstRate: primary,
        defaultGstRateSecondary: secondary,
      },
      defaultTaxMode: taxModeContext.tenantDefaultTaxMode,
      branchTaxModeOverride: taxModeContext.branchTaxModeOverride,
      effectiveTaxMode: taxModeContext.effectiveTaxMode,
      nonGstBillingMode: taxModeContext.nonGstBillingMode,
      selectedBranch: selectedBranch
        ? {
            id: selectedBranch.id,
            name: selectedBranch.name,
            code: selectedBranch.code,
            contactOverrides: {
              address: selectedBranch.address || '',
              phone: selectedBranch.phone || '',
              email: selectedBranch.email || '',
              gstin: selectedBranch.gstin || '',
            },
            paymentOverrides: {
              upiId: selectedBranch.upiId || '',
              upiPayeeName: selectedBranch.upiPayeeName || '',
              upiQrEnabled: selectedBranch.upiQrEnabled ?? null,
              bankDetails: {
                bankAccountName: selectedBranch.bankAccountName || '',
                bankAccountNumber: selectedBranch.bankAccountNumber || '',
                bankIFSC: selectedBranch.bankIFSC || '',
                bankName: selectedBranch.bankName || '',
                bankBranch: selectedBranch.bankBranch || '',
              },
            },
          }
        : null,
      paymentProfile: {
        ...resolvedPaymentProfile,
        bankDetails: resolvedPaymentProfile.bankDetails,
        hasActionRequired:
          !resolvedPaymentProfile.isBankDetailsComplete ||
          (resolvedPaymentProfile.upiQrEnabled &&
            !resolvedPaymentProfile.isUpiComplete),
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
      profileImageUrl?: string | null;
      street?: string;
      city?: string;
      pincode?: string;
      state?: string;
      stateCode?: string;
      defaultTaxMode?: TaxMode | string;
      planId?: string;
      businessConfig?: any;
      isRuntimeTaxModeEnabled?: boolean;
    },
  ) {
    // Prepare update data (excluding GSTIN which cannot be changed)
    const updateData: any = {};
    let normalizedTenantEmail: string | undefined;

    if (data.name !== undefined) updateData.name = data.name;
    if (data.businessType !== undefined)
      updateData.businessType = data.businessType;
    if (data.phone !== undefined) updateData.phone = data.phone;
    if (data.email !== undefined) {
      normalizedTenantEmail = String(data.email || '')
        .trim()
        .toLowerCase();
      if (!normalizedTenantEmail) {
        throw new BadRequestException('Email cannot be empty');
      }
      updateData.email = normalizedTenantEmail;
    }
    if (data.profileImageUrl !== undefined) {
      updateData.profileImageUrl = this.normalizeTenantProfileImage(
        data.profileImageUrl,
      );
    }
    if (data.street !== undefined) updateData.street = data.street;
    if (data.city !== undefined) updateData.city = data.city;
    if (data.pincode !== undefined) updateData.pincode = data.pincode;
    if (data.state !== undefined) updateData.state = data.state;
    if (data.stateCode !== undefined) updateData.stateCode = data.stateCode;
    if (data.defaultTaxMode !== undefined) {
      updateData.defaultTaxMode = normalizeTaxMode(
        data.defaultTaxMode,
        TaxMode.GST,
      );
    }
    if (data.isRuntimeTaxModeEnabled !== undefined) {
      updateData.isRuntimeTaxModeEnabled = data.isRuntimeTaxModeEnabled;
    }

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
      const normalizedBusinessConfig =
        this.withInventoryCostingDefaults(mergedBusinessConfig);
      const fallbackPayeeName = String(
        updateData.name || currentTenant?.name || '',
      ).trim();
      const tenantPaymentConfig = this.normalizeAndValidatePaymentConfig(
        normalizedBusinessConfig,
        fallbackPayeeName,
      );
      if (
        tenantPaymentConfig.upiId &&
        !tenantPaymentConfig.upiId.includes('@')
      ) {
        throw new BadRequestException(
          'UPI ID must be in valid format (example@upi).',
        );
      }
      const { primary, secondary } = resolveTenantDefaultsFromGlobal(
        globalGstMaster,
        normalizedBusinessConfig['defaultGstRate'],
        normalizedBusinessConfig['defaultGstRateSecondary'],
      );

      updateData.businessConfig = {
        ...normalizedBusinessConfig,
        payment: tenantPaymentConfig,
        upiId: tenantPaymentConfig.upiId,
        upiPayeeName: tenantPaymentConfig.upiPayeeName,
        upiQrEnabled: tenantPaymentConfig.upiQrEnabled,
        bankDetails: toLegacyBankDetails(tenantPaymentConfig.bankDetails),
        defaultTaxMode:
          updateData.defaultTaxMode ||
          normalizeTaxMode(
            normalizedBusinessConfig['defaultTaxMode'],
            currentTenant?.defaultTaxMode || TaxMode.GST,
          ),
        gstRates: globalGstMaster.rates,
        defaultGstRate: primary,
        defaultGstRateSecondary: secondary,
        isRuntimeTaxModeEnabled:
          data.isRuntimeTaxModeEnabled ??
          currentTenant?.isRuntimeTaxModeEnabled ??
          false,
      };
    } else if (updateData.defaultTaxMode !== undefined) {
      updateData.businessConfig = {
        ...((currentTenant?.businessConfig as Record<string, unknown>) || {}),
        defaultTaxMode: updateData.defaultTaxMode,
      };
    }

    const primaryTenantAdmin = normalizedTenantEmail
      ? await this.prisma.user.findFirst({
          where: {
            tenantId: id,
            role: TenantRole.ADMIN,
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
        const updatedPlan = await tx.plan.findUnique({
          where: { id: data.planId },
          include: {
            features: true,
          },
        });
        if (!updatedPlan) {
          throw new NotFoundException('Plan not found');
        }
        const planSnapshot = normalizePlanConfig({
          config: updatedPlan.config,
          plan: {
            name: updatedPlan.name,
            productCode: updatedPlan.productCode,
            yearlyPrice: updatedPlan.yearlyPrice,
            monthlyPrice: updatedPlan.monthlyPrice,
            userLimit: updatedPlan.userLimit,
            branchLimit: updatedPlan.branchLimit,
            invoiceLimit: updatedPlan.invoiceLimit,
          },
          featureKeys: updatedPlan.features
            .filter((feature) => feature.isEnabled)
            .map((feature) => feature.featureKey),
        });
        await tx.subscription.update({
          where: { id: tenant.subscription.id },
          data: {
            planId: data.planId,
            productCode: updatedPlan.productCode,
            termYears: (tenant.subscription as any).termYears || 1,
            planSnapshot: planSnapshot as any,
            billingCycle: 'YEARLY',
          } as any,
        });
        const currentBusinessConfig =
          tenant.businessConfig && typeof tenant.businessConfig === 'object'
            ? (tenant.businessConfig as Record<string, unknown>)
            : {};
        await tx.tenant.update({
          where: { id },
          data: {
            productCode: updatedPlan.productCode,
            businessConfig: {
              ...currentBusinessConfig,
              selectedPlanId: data.planId,
              selectedPlanName: updatedPlan.name,
              selectedProductCode: updatedPlan.productCode,
            } as any,
          },
        });
      }
    });

    return this.findOne(id);
  }

  async getResolvedPaymentProfile(
    tenantId: string,
    branchId?: string | null,
    options?: { includeTenantFallback?: boolean },
  ) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      select: {
        id: true,
        name: true,
        businessConfig: true,
      },
    });
    if (!tenant) {
      throw new NotFoundException(`Tenant with ID ${tenantId} not found`);
    }

    const branch = branchId
      ? await this.prisma.branch.findFirst({
          where: { id: branchId, tenantId },
          select: {
            id: true,
            name: true,
            code: true,
            upiId: true,
            upiPayeeName: true,
            upiQrEnabled: true,
            bankAccountName: true,
            bankAccountNumber: true,
            bankIFSC: true,
            bankName: true,
            bankBranch: true,
          },
        })
      : null;

    const includeTenantFallback = options?.includeTenantFallback !== false;
    const paymentProfile = includeTenantFallback
      ? resolvePaymentProfile({
          tenantBusinessConfig: tenant.businessConfig,
          branch,
          fallbackPayeeName: tenant.name,
        })
      : resolveBranchOnlyPaymentProfile({
          branch,
          fallbackPayeeName: tenant.name,
        });

    return {
      ...paymentProfile,
      hasActionRequired:
        !paymentProfile.isBankDetailsComplete ||
        (paymentProfile.upiQrEnabled && !paymentProfile.isUpiComplete),
      legacyBankDetails: toLegacyBankDetails(paymentProfile.bankDetails),
      branch: branch
        ? {
            id: branch.id,
            name: branch.name,
            code: branch.code,
          }
        : null,
    };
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
      }
    }

    // Delete tenant (cascading deletes related data)
    return this.prisma.$transaction(async (tx) => {
      // Emit event for modules to react
      await this.outboxService.createEvent(tx, {
        eventType: 'TenantDeletedEvent',
        aggregateType: 'Tenant',
        aggregateId: id,
        tenantId: id,
        payload: { tenantId: id },
      });

      return await tx.tenant.delete({
        where: { id },
      });
    });
  }

  // ===================================
  // Upgrade Methods
  // ===================================

  async upgradePreview(data: {
    planId: string;
    region?: 'RURAL' | 'SEMI_URBAN' | 'URBAN';
    addOnIds?: string[];
    hasGST: boolean;
    interval?: 'MONTHLY' | 'YEARLY';
    termYears?: number;
  }) {
    if (String(data.interval || '').toUpperCase() === 'MONTHLY') {
      throw new BadRequestException(
        'Monthly billing is disabled. Please choose yearly terms.',
      );
    }
    return this.salesService.calculatePricing({
      ...data,
      region: data.region || 'RURAL',
      addOnIds: [],
      termYears: Number(data.termYears || 1),
      interval: 'YEARLY',
    });
  }

  async initiateUpgrade(
    id: string,
    data: {
      planId: string;
      region?: 'RURAL' | 'SEMI_URBAN' | 'URBAN';
      addOnIds?: string[];
      hasGST: boolean;
      contactPerson: string;
      phone: string;
      email: string;
      gstin?: string;
      interval?: 'MONTHLY' | 'YEARLY';
      termYears?: number;
    },
  ) {
    if (String(data.interval || '').toUpperCase() === 'MONTHLY') {
      throw new BadRequestException(
        'Monthly billing is disabled. Please choose yearly terms.',
      );
    }

    // 1. Get Pricing
    const pricing = await this.salesService.calculatePricing({
      planId: data.planId,
      region: data.region || 'RURAL',
      addOnIds: [],
      hasGST: data.hasGST,
      interval: 'YEARLY',
      termYears: Number(data.termYears || 1),
    });
    const resolvedTermYears = Math.max(
      1,
      Math.floor(Number((pricing as any)?.termYears || data.termYears || 1)),
    );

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
        region: data.region || 'RURAL',
        addOnIds: [],
        interval: 'YEARLY',
        termYears: resolvedTermYears,
        salesId: activation?.salesId || null,
      },
    });

    return {
      quotationNumber,
      pricing,
      paymentRequest,
    };
  }

  async applyUpgradeMigration(
    tenantId: string,
    data: {
      mode: string;
      prefix?: string;
      lastInvoiceNumber?: number;
    },
    actorUserId?: string,
  ) {
    const mode = this.normalizeUpgradeMigrationMode(data?.mode);

    return this.prisma.$transaction(async (tx) => {
      const tenant = await tx.tenant.findUnique({
        where: { id: tenantId },
        include: {
          subscription: {
            select: { id: true, status: true },
          },
          branches: {
            select: { id: true, code: true, isMain: true },
            orderBy: [{ isMain: 'desc' }, { createdAt: 'asc' }],
          },
        },
      });

      if (!tenant) {
        throw new NotFoundException('Tenant not found');
      }
      if (!tenant.subscription) {
        throw new BadRequestException('Active subscription not found.');
      }
      if (
        !['ACTIVE', 'TRIAL', 'PAST_DUE'].includes(
          String(tenant.subscription.status || '').toUpperCase(),
        )
      ) {
        throw new BadRequestException(
          'Subscription is not active. Complete upgrade first.',
        );
      }
      if (tenant.isTrial) {
        throw new BadRequestException(
          'Migration setup is available only after trial upgrade activation.',
        );
      }

      const mainBranch =
        tenant.branches.find((row) => row.isMain) || tenant.branches[0];
      if (!mainBranch) {
        throw new BadRequestException(
          'No branch is configured for this tenant.',
        );
      }

      const { fyDb, fyShort } = this.getCurrentFinancialYearMeta(new Date());
      const businessConfig = this.toBusinessConfigRecord(tenant.businessConfig);
      const existingMigration =
        businessConfig.subscriptionMigration &&
        typeof businessConfig.subscriptionMigration === 'object' &&
        !Array.isArray(businessConfig.subscriptionMigration)
          ? (businessConfig.subscriptionMigration as Record<string, unknown>)
          : {};
      const isMigrationRequired = Boolean(existingMigration.required);
      if (!isMigrationRequired) {
        throw new BadRequestException(
          'No pending migration setup found for this tenant.',
        );
      }
      const migrationCompletedAt = new Date().toISOString();
      let migrationContext: Record<string, unknown> = {};

      let result: Record<string, unknown> = {
        mode,
      };

      if (mode === 'START_FRESH') {
        const deleted = await this.purgeTenantOperationalData(tx, tenantId);
        await tx.invoiceSeries.deleteMany({
          where: {
            tenantId,
            documentType: 'INV',
          },
        });

        const defaultPrefix = `${mainBranch.code}-IV`;
        await tx.invoiceSeries.create({
          data: {
            tenantId,
            branchId: mainBranch.id,
            documentType: 'INV',
            financialYear: fyDb,
            prefix: defaultPrefix,
            nextNumber: 1,
          },
        });

        result = {
          ...result,
          deleted,
          resetInvoiceSeries: {
            prefix: defaultPrefix,
            nextInvoicePreview: `${defaultPrefix}-${fyShort}-000001`,
          },
        };
      }

      if (mode === 'CONTINUE_EXTERNAL_SYSTEM') {
        const prefix = this.normalizeInvoicePrefix(data?.prefix);
        const lastInvoiceNumber = Math.max(
          0,
          Math.floor(Number(data?.lastInvoiceNumber || 0)),
        );

        await tx.invoiceSeries.upsert({
          where: {
            tenantId_branchId_documentType_financialYear: {
              tenantId,
              branchId: mainBranch.id,
              documentType: 'INV',
              financialYear: fyDb,
            },
          },
          update: {
            prefix,
            nextNumber: lastInvoiceNumber + 1,
          },
          create: {
            tenantId,
            branchId: mainBranch.id,
            documentType: 'INV',
            financialYear: fyDb,
            prefix,
            nextNumber: lastInvoiceNumber + 1,
          },
        });

        result = {
          ...result,
          series: {
            prefix,
            lastInvoiceNumber,
            nextInvoicePreview: `${prefix}-${fyShort}-${String(lastInvoiceNumber + 1).padStart(6, '0')}`,
          },
        };
        migrationContext = {
          prefix,
          lastInvoiceNumber,
        };
      }

      const nextMigrationState = {
        ...existingMigration,
        ...migrationContext,
        required: false,
        mode,
        completedAt: migrationCompletedAt,
        completedBy: actorUserId || null,
      };

      await tx.tenant.update({
        where: { id: tenantId },
        data: {
          businessConfig: {
            ...businessConfig,
            subscriptionMigration: nextMigrationState,
          } as any,
        },
      });

      return {
        ok: true,
        tenantId,
        ...result,
        migration: nextMigrationState,
      };
    });
  }

  async purgeExpiredTrials(
    actorUserId: string,
    options?: { graceDays?: number; dryRun?: boolean },
  ) {
    const graceDays = Math.max(1, Math.floor(Number(options?.graceDays || 30)));
    const dryRun = Boolean(options?.dryRun ?? true);
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - graceDays);

    const expiredTrials = await this.prisma.tenant.findMany({
      where: {
        isTrial: true,
        status: { not: 'REMOVED' as any },
        trialEndDate: {
          not: null,
          lt: cutoff,
        },
      },
      select: {
        id: true,
        name: true,
        trialEndDate: true,
      },
      orderBy: { trialEndDate: 'asc' },
    });

    if (dryRun) {
      return {
        dryRun: true,
        graceDays,
        cutoff,
        totalCandidates: expiredTrials.length,
        tenants: expiredTrials,
      };
    }

    let deleted = 0;
    for (const tenant of expiredTrials) {
      await this.permanentDelete(tenant.id);
      deleted += 1;
    }

    return {
      dryRun: false,
      graceDays,
      cutoff,
      totalCandidates: expiredTrials.length,
      deleted,
      actorUserId,
    };
  }

  // ─── Enterprise Override Methods ────────────────────────────────────────────

  async getOverrides(tenantId: string) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { id: true, name: true, overrides: true },
    });
    if (!tenant) throw new NotFoundException('Tenant not found');
    return tenant.overrides ?? null;
  }

  async setOverrides(
    tenantId: string,
    data: {
      userLimit?: number | null;
      branchLimit?: number | null;
      invoiceLimit?: number | null;
      enabledFeatures?: string[];
      disabledFeatures?: string[];
      enterprisePricing?: {
        dealYearlyRate?: number | null;
        dealTermYears?: number | null;
        dealDiscountPercent?: number | null;
        dealTotalAmount?: number | null;
        dealCurrency?: string;
        dealStartDate?: string | null;
        dealEndDate?: string | null;
        dealNotes?: string | null;
      } | null;
    },
  ) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { id: true, overrides: true },
    });
    if (!tenant) throw new NotFoundException('Tenant not found');

    const toIntOrNull = (v: unknown) => {
      const n = Number(v);
      return Number.isFinite(n) && n > 0 ? Math.floor(n) : null;
    };

    const userLimit =
      data.userLimit !== undefined ? toIntOrNull(data.userLimit) : undefined;
    const branchLimit =
      data.branchLimit !== undefined
        ? toIntOrNull(data.branchLimit)
        : undefined;
    // Enterprise invoices → unlimited (999999)
    const invoiceLimit =
      data.invoiceLimit !== undefined
        ? toIntOrNull(data.invoiceLimit)
        : undefined;

    const enabledFeatures: string[] = Array.isArray(data.enabledFeatures)
      ? data.enabledFeatures.map((f) => String(f).trim()).filter(Boolean)
      : [];
    const disabledFeatures: string[] = Array.isArray(data.disabledFeatures)
      ? data.disabledFeatures.map((f) => String(f).trim()).filter(Boolean)
      : [];

    const overrideFeatures: Record<string, boolean> = {};
    for (const f of enabledFeatures) overrideFeatures[f] = true;
    for (const f of disabledFeatures) overrideFeatures[f] = false;

    // Merge enterprise pricing into overrideLimits JSON
    const existingOverrideLimits =
      (tenant.overrides as any)?.overrideLimits &&
      typeof (tenant.overrides as any).overrideLimits === 'object'
        ? (tenant.overrides as any).overrideLimits
        : {};

    let overrideLimits: Record<string, unknown> = { ...existingOverrideLimits };
    if (data.enterprisePricing !== undefined) {
      if (data.enterprisePricing === null) {
        // Clear pricing
        const {
          dealYearlyRate,
          dealTermYears,
          dealDiscountPercent,
          dealTotalAmount,
          dealCurrency,
          dealStartDate,
          dealEndDate,
          dealNotes,
          ...rest
        } = overrideLimits;
        void dealYearlyRate;
        void dealTermYears;
        void dealDiscountPercent;
        void dealTotalAmount;
        void dealCurrency;
        void dealStartDate;
        void dealEndDate;
        void dealNotes;
        overrideLimits = rest;
      } else {
        const p = data.enterprisePricing;
        if (p.dealYearlyRate !== undefined)
          overrideLimits.dealYearlyRate = p.dealYearlyRate;
        if (p.dealTermYears !== undefined)
          overrideLimits.dealTermYears = p.dealTermYears;
        if (p.dealDiscountPercent !== undefined)
          overrideLimits.dealDiscountPercent = p.dealDiscountPercent;
        if (p.dealTotalAmount !== undefined)
          overrideLimits.dealTotalAmount = p.dealTotalAmount;
        if (p.dealCurrency !== undefined)
          overrideLimits.dealCurrency = p.dealCurrency || 'INR';
        if (p.dealStartDate !== undefined)
          overrideLimits.dealStartDate = p.dealStartDate;
        if (p.dealEndDate !== undefined)
          overrideLimits.dealEndDate = p.dealEndDate;
        if (p.dealNotes !== undefined) overrideLimits.dealNotes = p.dealNotes;
      }
    }

    const result = await this.prisma.tenantOverride.upsert({
      where: { tenantId },
      create: {
        tenantId,
        ...(userLimit !== undefined && { userLimit }),
        ...(branchLimit !== undefined && { branchLimit }),
        ...(invoiceLimit !== undefined && { invoiceLimit }),
        overrideFeatures:
          Object.keys(overrideFeatures).length > 0
            ? overrideFeatures
            : undefined,
        overrideLimits:
          Object.keys(overrideLimits).length > 0
            ? (overrideLimits as any)
            : undefined,
      },
      update: {
        ...(userLimit !== undefined && { userLimit }),
        ...(branchLimit !== undefined && { branchLimit }),
        ...(invoiceLimit !== undefined && { invoiceLimit }),
        ...(Object.keys(overrideFeatures).length > 0 && { overrideFeatures }),
        overrideLimits:
          Object.keys(overrideLimits).length > 0
            ? (overrideLimits as any)
            : undefined,
      },
    });

    return result;
  }
}
