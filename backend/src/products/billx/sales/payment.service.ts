import {
  BadGatewayException,
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { createHmac } from 'crypto';
import { PrismaService } from '../../../core/prisma/prisma.service';
import {
  CommissionCalcType,
  CommissionStatus,
  CommissionType,
  PaymentStatus,
  SubscriptionStatus,
  TenantStatus,
} from '@prisma/client';
import { Prisma } from '@prisma/client';
import { NotificationsService } from '../../../core/notifications/notifications.service';
import {
  getProductLabel,
  normalizePlanConfig,
  normalizeProductCode,
} from '../../../core/subscriptions/subscription-config.util';

type OnboardingPaymentSource = 'SELF' | 'SALES' | 'ADMIN';

@Injectable()
export class PaymentService {
  constructor(
    private prisma: PrismaService,
    private notificationsService: NotificationsService,
  ) {}

  private subscriptionFieldSupported(fieldName: string) {
    const model = Prisma.dmmf.datamodel.models.find(
      (entry) => entry.name === 'Subscription',
    );
    return Boolean(model?.fields?.some((field) => field.name === fieldName));
  }

  private assertPaymentAccess(
    payment: any,
    actor: {
      id: string;
      globalRole?: string;
      role?: string;
      salesId?: string;
      email?: string;
      tenants?: any[];
    },
  ) {
    if (!actor) return;
    const globalRole = actor.globalRole || actor.role;
    if (globalRole === 'SUPER_ADMIN') return;

    // If the actor is a sales executive, they can access payments they created
    if (actor.salesId && payment.salesId === actor.salesId) return;

    // Check if the payment is linked to one of the user's tenants
    const metadata =
      payment.metadata && typeof payment.metadata === 'object'
        ? payment.metadata
        : {};
    const tenantId = metadata.tenantId;
    if (tenantId && actor.tenants && Array.isArray(actor.tenants)) {
      const isMember = actor.tenants.some(
        (t: any) => t.tenantId === tenantId || t.id === tenantId,
      );
      if (isMember) return;
    }

    // Self-serve onboarding payments using email
    if (
      actor.email &&
      payment.contactEmail &&
      actor.email.toLowerCase() === payment.contactEmail.toLowerCase()
    )
      return;

    throw new ForbiddenException('Access denied to this payment request');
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
    const cleaned = (phone || '').replace(/\D/g, '');
    if (cleaned.length === 12 && cleaned.startsWith('91')) {
      return cleaned.slice(2);
    }
    return cleaned;
  }

  private normalizeGstin(gstin: unknown) {
    return String(gstin || '')
      .trim()
      .toUpperCase();
  }

  private normalizeOptionalProductCode(value: unknown) {
    const raw = String(value || '').trim();
    if (!raw) return '';
    return normalizeProductCode(raw);
  }

  private roundToCurrency(value: number) {
    return Math.round((Number(value || 0) + Number.EPSILON) * 100) / 100;
  }

  private resolveCommissionAdjustment(
    config: ReturnType<typeof normalizePlanConfig>,
  ) {
    const salesCommission = config?.productSettings?.salesCommission || {};
    const renewalMultiplierRaw = Number(salesCommission.renewalMultiplier ?? 1);
    const renewalFlatBonusRaw = Number(salesCommission.renewalFlatBonus ?? 0);
    const renewalMultiplier = Number.isFinite(renewalMultiplierRaw)
      ? Math.max(0, renewalMultiplierRaw)
      : 1;
    const renewalFlatBonus = Number.isFinite(renewalFlatBonusRaw)
      ? Math.max(0, renewalFlatBonusRaw)
      : 0;
    return {
      renewalMultiplier,
      renewalFlatBonus,
    };
  }

  private applyCommissionAdjustment(
    baseCommissionAmount: number,
    adjustment: {
      renewalMultiplier: number;
      renewalFlatBonus: number;
    },
  ) {
    const normalizedBase = Number(baseCommissionAmount || 0);
    if (normalizedBase <= 0 && adjustment.renewalFlatBonus <= 0) {
      return 0;
    }
    return this.roundToCurrency(
      normalizedBase * adjustment.renewalMultiplier +
        adjustment.renewalFlatBonus,
    );
  }

  private getRazorpayConfig() {
    const keyId = String(process.env.RAZORPAY_KEY_ID || '').trim();
    const keySecret = String(process.env.RAZORPAY_KEY_SECRET || '').trim();
    if (!keyId || !keySecret) {
      throw new BadRequestException(
        'Payment gateway is not configured. Contact admin.',
      );
    }
    return { keyId, keySecret };
  }

  private isActivatedSubscriptionStatus(
    status: SubscriptionStatus | null | undefined,
  ) {
    return (
      status === SubscriptionStatus.ACTIVE ||
      status === SubscriptionStatus.TRIAL ||
      status === SubscriptionStatus.PAST_DUE
    );
  }

  private normalizeOnboardingPaymentSource(
    value: unknown,
  ): OnboardingPaymentSource | null {
    const normalized = this.getScalarString(value).trim().toUpperCase();
    if (
      normalized === 'SELF' ||
      normalized === 'SALES' ||
      normalized === 'ADMIN'
    ) {
      return normalized;
    }
    return null;
  }

  private getOnboardingSourceFromMetadata(
    metadata: Record<string, unknown>,
    fallbackSalesId?: string | null,
  ): OnboardingPaymentSource {
    const fromMetadata = this.normalizeOnboardingPaymentSource(
      metadata.onboardingSource,
    );
    if (fromMetadata) {
      return fromMetadata;
    }

    const createdByRole = this.getScalarString(metadata.createdByRole)
      .trim()
      .toUpperCase();
    if (createdByRole === 'SUPER_ADMIN' || createdByRole === 'ADMIN') {
      return 'ADMIN';
    }

    if (fallbackSalesId) {
      return 'SALES';
    }

    return 'SELF';
  }

  private resolveOnboardingSourceFromPayment(payment: {
    metadata: unknown;
    salesId?: string | null;
  }): OnboardingPaymentSource {
    const metadata =
      payment.metadata && typeof payment.metadata === 'object'
        ? (payment.metadata as Record<string, unknown>)
        : {};

    return this.getOnboardingSourceFromMetadata(metadata, payment.salesId);
  }

  private getOnboardingAllowedMethods(source: OnboardingPaymentSource) {
    if (source === 'SELF') {
      return ['ONLINE_GATEWAY'] as const;
    }
    return ['CASH', 'UPI_QR'] as const;
  }

  private normalizeAddOnIds(addOnIds: unknown): string[] {
    if (!Array.isArray(addOnIds)) return [];
    return [
      ...new Set(addOnIds.map((id) => String(id)).filter(Boolean)),
    ].sort();
  }

  private isConsumed(payment: { metadata: unknown }) {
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
      totalAmount: number;
    },
  ) {
    const metadata =
      payment.metadata && typeof payment.metadata === 'object'
        ? (payment.metadata as Record<string, unknown>)
        : {};

    const paymentAddOns = this.normalizeAddOnIds(metadata.addOnIds);
    const paymentProductCode = this.normalizeOptionalProductCode(
      metadata.productCode,
    );
    const intentProductCode = this.normalizeOptionalProductCode(
      intent.productCode,
    );
    const sameAmount =
      Math.abs(
        Number(payment.totalAmount || 0) - Number(intent.totalAmount || 0),
      ) < 0.01;
    const sameProductCode =
      !intentProductCode ||
      !paymentProductCode ||
      intentProductCode === paymentProductCode;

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
      Number(metadata.termYears || 1) === Number(intent.termYears || 1) &&
      sameAmount
    );
  }

  private buildOnboardingIntentKey(payment: {
    contactEmail: string;
    contactPhone: string;
    totalAmount: any;
    metadata: unknown;
  }) {
    const metadata =
      payment.metadata && typeof payment.metadata === 'object'
        ? (payment.metadata as Record<string, unknown>)
        : {};

    return JSON.stringify({
      contactEmail: this.normalizeEmail(payment.contactEmail),
      contactPhone: this.normalizePhone(payment.contactPhone),
      planId: this.getScalarString(metadata.planId),
      productCode: this.normalizeOptionalProductCode(metadata.productCode),
      region: this.getScalarString(metadata.region),
      addOnIds: this.normalizeAddOnIds(metadata.addOnIds),
      termYears: Number(metadata.termYears || 1),
      totalAmount: Number(payment.totalAmount || 0).toFixed(2),
    });
  }

  /**
   * Create a new payment request
   */
  async createPaymentRequest(data: {
    quotationNumber: string;
    businessName: string;
    contactEmail: string;
    contactPhone: string;
    amount: number;
    gstAmount?: number;
    totalAmount: number;
    salesId?: string;
    metadata?: any;
  }) {
    const normalizedEmail = this.normalizeEmail(data.contactEmail);
    const normalizedPhone = this.normalizePhone(data.contactPhone);
    const incomingMetadata =
      data.metadata && typeof data.metadata === 'object'
        ? (data.metadata as Record<string, unknown>)
        : {};
    const isTenantOnboardingRequest =
      this.getScalarString(incomingMetadata.type) === 'TENANT_ONBOARDING';
    const normalizedAddOns = this.normalizeAddOnIds(incomingMetadata.addOnIds);
    const normalizedTermYears = Math.max(
      1,
      Math.floor(Number(incomingMetadata.termYears || 1)),
    );
    incomingMetadata.termYears = normalizedTermYears;
    const normalizedGstin = this.normalizeGstin(incomingMetadata.gstin);
    if (normalizedGstin) {
      incomingMetadata.gstin = normalizedGstin;
    }

    if (isTenantOnboardingRequest) {
      let resolvedProductCode = this.normalizeOptionalProductCode(
        incomingMetadata.productCode,
      );
      const metadataPlanId = this.getScalarString(incomingMetadata.planId);
      if (!resolvedProductCode && metadataPlanId) {
        const plan = await this.prisma.plan.findUnique({
          where: { id: metadataPlanId },
          select: { config: true },
        });
        const planConfig =
          plan?.config && typeof plan.config === 'object'
            ? (plan.config as Record<string, unknown>)
            : {};
        resolvedProductCode = this.normalizeOptionalProductCode(
          planConfig.productCode,
        );
      }
      incomingMetadata.productCode = normalizeProductCode(resolvedProductCode);

      const onboardingSource = this.getOnboardingSourceFromMetadata(
        incomingMetadata,
        data.salesId || null,
      );
      incomingMetadata.onboardingSource = onboardingSource;
      incomingMetadata.allowedPaymentMethods =
        this.getOnboardingAllowedMethods(onboardingSource);
    }
    const normalizedProductCode = this.normalizeOptionalProductCode(
      incomingMetadata.productCode,
    );

    // Idempotent payment intent for tenant onboarding:
    // do not create duplicate payment rows for same customer+plan combo.
    if (isTenantOnboardingRequest) {
      if (normalizedGstin) {
        const existingTenant = await this.prisma.tenant.findFirst({
          where: {
            gstin: normalizedGstin,
            status: { not: TenantStatus.REMOVED },
          },
          select: {
            id: true,
            subscription: {
              select: {
                status: true,
                paymentStatus: true,
              },
            },
          },
        });

        if (existingTenant) {
          if (
            this.isActivatedSubscriptionStatus(
              existingTenant.subscription?.status,
            )
          ) {
            throw new BadRequestException(
              'GSTIN already exists. A plan is already activated for this GSTIN.',
            );
          }

          if (
            existingTenant.subscription?.paymentStatus === PaymentStatus.PAID ||
            existingTenant.subscription?.paymentStatus ===
              PaymentStatus.VERIFIED
          ) {
            throw new BadRequestException(
              'Activation is pending for this GSTIN. Payment is already received.',
            );
          }
        }
      }

      const candidates = await this.prisma.paymentRequest.findMany({
        where: {
          contactEmail: normalizedEmail,
          contactPhone: normalizedPhone,
          status: {
            in: [
              PaymentStatus.PENDING,
              PaymentStatus.PAID,
              PaymentStatus.VERIFIED,
            ],
          },
        },
        include: {
          salesExecutive: {
            select: {
              id: true,
              name: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        take: 20,
      });

      const match = candidates.find(
        (payment) =>
          !this.isConsumed(payment) &&
          this.isSameOnboardingIntent(payment, {
            contactEmail: normalizedEmail,
            contactPhone: normalizedPhone,
            planId: incomingMetadata.planId
              ? this.getScalarString(incomingMetadata.planId)
              : undefined,
            productCode: this.normalizeOptionalProductCode(
              incomingMetadata.productCode,
            ),
            region: incomingMetadata.region
              ? this.getScalarString(incomingMetadata.region)
              : undefined,
            addOnIds: normalizedAddOns,
            termYears: normalizedTermYears,
            totalAmount: Number(data.totalAmount || 0),
          }),
      );

      if (match) {
        if (normalizedGstin && match.status === PaymentStatus.PENDING) {
          // Pending GST onboarding can request a fresh payment intent.
        } else {
          return match;
        }
      }
    }

    // Generate UPI QR code data
    const upiId = process.env.UPI_ID || 'merchant@upi';
    const merchantName = process.env.MERCHANT_NAME || 'VMark Ledger';

    const qrCodeData = `upi://pay?pa=${upiId}&pn=${encodeURIComponent(merchantName)}&am=${data.totalAmount}&cu=INR&tn=${encodeURIComponent(`Payment for ${data.quotationNumber}`)}`;

    // Create payment request
    const paymentRequest = await this.prisma.paymentRequest.create({
      data: {
        quotationNumber: data.quotationNumber,
        businessName: data.businessName,
        contactEmail: normalizedEmail,
        contactPhone: normalizedPhone,
        amount: data.amount,
        gstAmount: data.gstAmount || 0,
        totalAmount: data.totalAmount,
        qrCodeData,
        salesId: data.salesId,
        productCode: normalizedProductCode || null,
        metadata: {
          ...incomingMetadata,
          addOnIds: normalizedAddOns,
          termYears: normalizedTermYears,
          ...(normalizedGstin ? { gstin: normalizedGstin } : {}),
        },
        status: PaymentStatus.PENDING,
      },
      include: {
        salesExecutive: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    try {
      await this.notificationsService.notifyPaymentPending({
        paymentRequestId: paymentRequest.id,
        quotationNumber: paymentRequest.quotationNumber,
        businessName: paymentRequest.businessName,
        totalAmount: Number(paymentRequest.totalAmount || 0),
        salesId: paymentRequest.salesId || null,
        contactEmail: paymentRequest.contactEmail || null,
        contactPhone: paymentRequest.contactPhone || null,
      });
    } catch (error) {
      console.error('Failed to create payment-pending notifications:', error);
    }

    return paymentRequest;
  }

  /**
   * Get payment request by ID
   */
  async getPaymentRequest(id: string) {
    return this.prisma.paymentRequest.findUnique({
      where: { id },
      include: {
        salesExecutive: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });
  }

  /**
   * Get payment request by quotation number
   */
  async getPaymentByQuotation(quotationNumber: string) {
    return this.prisma.paymentRequest.findUnique({
      where: { quotationNumber },
      include: {
        salesExecutive: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });
  }

  async createGatewayOrder(paymentRequestId: string, actor?: any) {
    const payment = await this.prisma.paymentRequest.findUnique({
      where: { id: paymentRequestId },
    });
    if (!payment) {
      throw new NotFoundException('Payment request not found');
    }

    const metadata =
      payment.metadata && typeof payment.metadata === 'object'
        ? (payment.metadata as Record<string, unknown>)
        : {};
    const isTenantOnboarding =
      this.getScalarString(metadata.type) === 'TENANT_ONBOARDING';
    if (isTenantOnboarding) {
      const source = this.resolveOnboardingSourceFromPayment(payment);
      if (source !== 'SELF') {
        throw new BadRequestException(
          'Online gateway is disabled for sales/admin onboarding. Use Cash or VM BillX QR.',
        );
      }
    }

    if (payment.status === PaymentStatus.VERIFIED) {
      return {
        alreadyCompleted: true,
        paymentRequestId: payment.id,
        status: payment.status,
      };
    }

    if (payment.status === PaymentStatus.PAID) {
      if (
        String(metadata.type || '').toUpperCase() === 'SUBSCRIPTION_UPGRADE'
      ) {
        const verified = await this.verifyPayment(
          payment.id,
          'SYSTEM_AUTO_VERIFY',
          payment.paymentMethod || 'UPI',
          payment.transactionId || undefined,
        );
        return {
          alreadyCompleted: true,
          paymentRequestId: verified.id,
          status: verified.status,
        };
      }
      throw new BadRequestException(
        'Payment is received but pending verification. Please contact support.',
      );
    }

    const { keyId, keySecret } = this.getRazorpayConfig();
    const totalAmount = Number(payment.totalAmount || 0);
    const amountInPaise = Math.round(totalAmount * 100);
    if (!Number.isFinite(amountInPaise) || amountInPaise <= 0) {
      throw new BadRequestException('Invalid payment amount');
    }

    const authHeader = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
    const gatewayPayload = {
      amount: amountInPaise,
      currency: 'INR',
      receipt: payment.quotationNumber,
      notes: {
        paymentRequestId: payment.id,
        quotationNumber: payment.quotationNumber,
        businessName: payment.businessName,
      },
    };
    const requestTimeoutMs = Number(
      process.env.RAZORPAY_REQUEST_TIMEOUT_MS || 15000,
    );
    const controller = new AbortController();
    const timeoutHandle = setTimeout(
      () => controller.abort(),
      requestTimeoutMs,
    );
    let orderResponse: Response;
    try {
      orderResponse = await fetch('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        headers: {
          Authorization: `Basic ${authHeader}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(gatewayPayload),
        signal: controller.signal,
      });
    } catch (error) {
      const err = error as {
        message?: string;
        code?: string;
        cause?: { message?: string; code?: string };
      };
      const code = String(err?.code || err?.cause?.code || '').trim();
      const rawMessage = String(
        err?.cause?.message || err?.message || 'fetch failed',
      ).trim();
      const message = rawMessage
        ? `Unable to reach Razorpay gateway (${code || 'NETWORK_ERROR'}): ${rawMessage}`
        : `Unable to reach Razorpay gateway (${code || 'NETWORK_ERROR'})`;
      throw new BadGatewayException(message);
    } finally {
      clearTimeout(timeoutHandle);
    }

    const raw = await orderResponse.text();
    let payload: any = null;
    try {
      payload = raw ? JSON.parse(raw) : null;
    } catch {
      payload = null;
    }

    if (!orderResponse.ok || !payload?.id) {
      const reason =
        payload?.error?.description ||
        payload?.description ||
        'Failed to create gateway order';
      if (orderResponse.status === 401 || orderResponse.status === 403) {
        throw new BadRequestException(
          `Razorpay authentication failed. Check RAZORPAY_KEY_ID/RAZORPAY_KEY_SECRET. ${reason}`,
        );
      }
      throw new BadRequestException(reason);
    }

    const existingMetadata =
      payment.metadata && typeof payment.metadata === 'object'
        ? (payment.metadata as Record<string, unknown>)
        : {};

    await this.prisma.paymentRequest.update({
      where: { id: payment.id },
      data: {
        paymentMethod: 'ONLINE_GATEWAY',
        metadata: {
          ...existingMetadata,
          gatewayProvider: 'RAZORPAY',
          gatewayOrderId: payload.id,
          gatewayOrderStatus: payload.status || 'created',
          gatewayOrderCreatedAt: new Date().toISOString(),
        },
      },
    });

    return {
      provider: 'RAZORPAY',
      keyId,
      orderId: payload.id,
      amount: payload.amount,
      currency: payload.currency || 'INR',
      paymentRequestId: payment.id,
      quotationNumber: payment.quotationNumber,
      businessName: payment.businessName,
      contactEmail: payment.contactEmail,
      contactPhone: payment.contactPhone,
      description: `Payment for ${payment.quotationNumber}`,
    };
  }

  async confirmGatewayPayment(
    paymentRequestId: string,
    data: {
      razorpayOrderId: string;
      razorpayPaymentId: string;
      razorpaySignature: string;
      verifiedBy?: string;
    },
  ) {
    const payment = await this.prisma.paymentRequest.findUnique({
      where: { id: paymentRequestId },
    });
    if (!payment) {
      throw new NotFoundException('Payment request not found');
    }

    const metadata =
      payment.metadata && typeof payment.metadata === 'object'
        ? (payment.metadata as Record<string, unknown>)
        : {};
    if (this.getScalarString(metadata.type) === 'TENANT_ONBOARDING') {
      const source = this.resolveOnboardingSourceFromPayment(payment);
      if (source !== 'SELF') {
        throw new BadRequestException(
          'Gateway confirmation is not allowed for sales/admin onboarding payments.',
        );
      }
    }

    const orderId = String(data.razorpayOrderId || '').trim();
    const paymentId = String(data.razorpayPaymentId || '').trim();
    const signature = String(data.razorpaySignature || '').trim();
    if (!orderId || !paymentId || !signature) {
      throw new BadRequestException('Incomplete gateway payment payload');
    }

    const { keySecret } = this.getRazorpayConfig();
    const expectedSignature = createHmac('sha256', keySecret)
      .update(`${orderId}|${paymentId}`)
      .digest('hex');

    if (expectedSignature !== signature) {
      await this.markAsFailed(paymentRequestId, {
        reason: 'Invalid gateway signature',
        code: 'GATEWAY_SIGNATURE_MISMATCH',
        source: 'RAZORPAY',
      });
      throw new BadRequestException(
        'Tenant activation failed because of the payment failure.',
      );
    }

    await this.prisma.paymentRequest.update({
      where: { id: paymentRequestId },
      data: {
        transactionId: paymentId,
        paymentMethod: 'ONLINE_GATEWAY',
        metadata: {
          ...metadata,
          gatewayProvider: 'RAZORPAY',
          gatewayOrderId: orderId,
          gatewayPaymentId: paymentId,
          gatewaySignature: signature,
          gatewayConfirmedAt: new Date().toISOString(),
        },
      },
    });

    return this.verifyPayment(
      paymentRequestId,
      data.verifiedBy || 'RAZORPAY_GATEWAY',
      'ONLINE_GATEWAY',
      paymentId,
    );
  }

  /**
   * Mark payment as paid (by customer or sales)
   */
  async markAsPaid(
    id: string,
    transactionId?: string,
    paymentMethod?: string,
    actor?: any,
  ) {
    try {
      const existing = await this.prisma.paymentRequest.findUnique({
        where: { id },
      });
      if (!existing) {
        throw new NotFoundException('Payment request not found');
      }
      this.assertPaymentAccess(existing, actor);

      const alreadyReceived =
        existing.status === PaymentStatus.PAID ||
        existing.status === PaymentStatus.VERIFIED;

      if (alreadyReceived) {
        return existing;
      }

      const requestedMethod = String(paymentMethod || '')
        .trim()
        .toUpperCase();
      const existingMetadata =
        existing.metadata && typeof existing.metadata === 'object'
          ? (existing.metadata as Record<string, unknown>)
          : {};
      const isTenantOnboarding =
        this.getScalarString(existingMetadata.type) === 'TENANT_ONBOARDING';

      let resolvedMethod =
        requestedMethod || String(existing.paymentMethod || '');
      const normalizedResolved = resolvedMethod.trim().toUpperCase();

      if (isTenantOnboarding) {
        const source = this.resolveOnboardingSourceFromPayment(existing);
        if (source === 'SELF') {
          throw new BadRequestException(
            'Self onboarding supports only online gateway payment.',
          );
        }

        const allowedMethods = new Set(
          this.getOnboardingAllowedMethods(source),
        );
        const normalizedRequestedOnboardingMethod =
          normalizedResolved === 'UPI' ||
          normalizedResolved === 'QR' ||
          normalizedResolved === 'UPI/QR'
            ? 'UPI_QR'
            : normalizedResolved;

        if (normalizedRequestedOnboardingMethod) {
          if (!allowedMethods.has(normalizedRequestedOnboardingMethod as any)) {
            throw new BadRequestException(
              'Only Cash or VM BillX QR payment methods are allowed for sales/admin onboarding.',
            );
          }
          resolvedMethod = normalizedRequestedOnboardingMethod;
        } else {
          resolvedMethod = 'CASH';
        }
      } else {
        resolvedMethod =
          normalizedResolved ||
          String(existing.paymentMethod || '')
            .trim()
            .toUpperCase() ||
          'UPI';
      }

      const payment = await this.prisma.paymentRequest.update({
        where: { id },
        data: {
          status: PaymentStatus.PAID,
          paidAt: new Date(),
          transactionId,
          paymentMethod: resolvedMethod,
        },
      });

      const metadata =
        payment.metadata && typeof payment.metadata === 'object'
          ? (payment.metadata as Record<string, unknown>)
          : {};
      const tenantId = this.getScalarString(metadata.tenantId);
      if (tenantId) {
        await this.prisma.subscription.updateMany({
          where: { tenantId },
          data: {
            paymentStatus: PaymentStatus.PAID,
            amountPaid: payment.totalAmount,
            paymentMethod: resolvedMethod || payment.paymentMethod || 'UPI',
            transactionId: transactionId || payment.transactionId || undefined,
          },
        });
      }

      try {
        await this.notificationsService.notifyPaymentReceived({
          paymentRequestId: payment.id,
          quotationNumber: payment.quotationNumber,
          businessName: payment.businessName,
          totalAmount: Number(payment.totalAmount || 0),
          paymentStatus: 'PAID',
          salesId: payment.salesId || null,
          contactEmail: payment.contactEmail || null,
          contactPhone: payment.contactPhone || null,
        });
      } catch (notifyError) {
        console.error(
          'Failed to create payment-received notifications (PAID):',
          notifyError,
        );
      }

      return payment;
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2025'
      ) {
        throw new NotFoundException('Payment request not found');
      }
      throw error;
    }
  }

  /**
   * Verify payment (by admin or sales)
   */
  async verifyPayment(
    id: string,
    verifiedBy: string,
    paymentMethod?: string,
    transactionId?: string,
  ) {
    const existing = await this.prisma.paymentRequest.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException('Payment request not found');
    }

    const shouldNotifyReceived =
      existing.status !== PaymentStatus.PAID &&
      existing.status !== PaymentStatus.VERIFIED;

    const payment = await this.prisma.$transaction(async (tx) => {
      const payment =
        existing.status === PaymentStatus.VERIFIED
          ? existing
          : await tx.paymentRequest.update({
              where: { id },
              data: {
                status: PaymentStatus.VERIFIED,
                verifiedAt: new Date(),
                verifiedBy,
                paymentMethod: paymentMethod || 'UPI',
                transactionId: transactionId || undefined,
              },
            });

      const metadata = (payment.metadata as any) || {};
      const isUpgradeFlow =
        metadata.type === 'SUBSCRIPTION_UPGRADE' && metadata.tenantId;

      if (isUpgradeFlow) {
        const tenantId = String(metadata.tenantId);
        const planId = String(metadata.planId || '').trim();
        const termYears = Math.max(
          1,
          Math.floor(Number(metadata.termYears || 1)),
        );
        const salesId =
          payment.salesId ||
          (metadata.salesId ? String(metadata.salesId) : null);

        if (!planId) {
          throw new BadRequestException(
            'Plan is missing in upgrade payment metadata.',
          );
        }

        const plan = await tx.plan.findUnique({
          where: { id: planId },
          include: {
            features: true,
          },
        });
        if (!plan) {
          throw new NotFoundException('Upgrade plan not found');
        }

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
        const planSnapshot =
          normalizedPlanConfig as unknown as Prisma.JsonObject;
        const commissionAdjustment =
          this.resolveCommissionAdjustment(normalizedPlanConfig);
        const resolvedUpgradeProductCode = this.normalizeOptionalProductCode(
          normalizedPlanConfig.productCode,
        );

        const subscriptionStart = new Date();
        const subscriptionEnd = new Date(subscriptionStart);
        subscriptionEnd.setFullYear(subscriptionEnd.getFullYear() + termYears);

        const existingSubscription = await tx.subscription.findUnique({
          where: { tenantId },
          select: { id: true },
        });

        const supportsTermYears = this.subscriptionFieldSupported('termYears');
        const supportsPlanSnapshot =
          this.subscriptionFieldSupported('planSnapshot');
        const supportsBillingCycle =
          this.subscriptionFieldSupported('billingCycle');
        const supportsProductCode =
          this.subscriptionFieldSupported('productCode');

        const commonSubscriptionData: Record<string, unknown> = {
          status: SubscriptionStatus.ACTIVE,
          startDate: subscriptionStart,
          endDate: subscriptionEnd,
          paymentStatus: PaymentStatus.VERIFIED,
          amountPaid: payment.totalAmount,
          paymentMethod: payment.paymentMethod || 'UPI',
          transactionId: payment.transactionId || undefined,
          autoRenew: false,
        };

        if (supportsBillingCycle) {
          commonSubscriptionData.billingCycle = 'YEARLY';
        }
        if (supportsTermYears) {
          commonSubscriptionData.termYears = termYears;
        }
        if (supportsPlanSnapshot) {
          commonSubscriptionData.planSnapshot = planSnapshot;
        }
        if (supportsProductCode) {
          commonSubscriptionData.productCode =
            resolvedUpgradeProductCode || 'VMBILLX';
        }

        if (existingSubscription) {
          await tx.subscription.update({
            where: { id: existingSubscription.id },
            data: {
              ...commonSubscriptionData,
              plan: {
                connect: { id: plan.id },
              },
            } as any,
          });
        } else {
          await tx.subscription.create({
            data: {
              ...commonSubscriptionData,
              tenant: {
                connect: { id: tenantId },
              },
              plan: {
                connect: { id: plan.id },
              },
            } as any,
          });
        }

        const tenantRecord = await tx.tenant.findUnique({
          where: { id: tenantId },
          select: { businessConfig: true, isTrial: true },
        });

        const existingBusinessConfig =
          tenantRecord?.businessConfig &&
          typeof tenantRecord.businessConfig === 'object'
            ? (tenantRecord.businessConfig as Record<string, unknown>)
            : {};
        const wasTrialBeforeUpgrade = Boolean(tenantRecord?.isTrial);
        const previousMigrationState =
          existingBusinessConfig.subscriptionMigration &&
          typeof existingBusinessConfig.subscriptionMigration === 'object' &&
          !Array.isArray(existingBusinessConfig.subscriptionMigration)
            ? (existingBusinessConfig.subscriptionMigration as Record<
                string,
                unknown
              >)
            : {};
        const nextMigrationState = wasTrialBeforeUpgrade
          ? {
              ...previousMigrationState,
              required: true,
              mode: null,
              completedAt: null,
              completedBy: null,
              requiredAt: new Date().toISOString(),
            }
          : {
              ...previousMigrationState,
              required: false,
            };

        await tx.tenant.update({
          where: { id: tenantId },
          data: {
            isTrial: false,
            trialExpired: false,
            trialEndDate: null,
            trialStartDate: null,
            onboardingChoice: 'SUBSCRIPTION',
            productCode: resolvedUpgradeProductCode || 'VMBILLX',
            businessConfig: {
              ...existingBusinessConfig,
              selectedPlanId: plan.id,
              selectedPlanName: plan.name,
              selectedProductCode: resolvedUpgradeProductCode || 'VMBILLX',
              selectedProductLabel:
                normalizedPlanConfig.productLabel ||
                getProductLabel(resolvedUpgradeProductCode),
              subscriptionMigration: nextMigrationState,
            } as any,
          },
        });

        await tx.paymentRequest.update({
          where: { id: payment.id },
          data: {
            productCode: resolvedUpgradeProductCode || null,
            metadata: {
              ...metadata,
              type: 'SUBSCRIPTION_UPGRADE',
              tenantId,
              planId: plan.id,
              productCode: resolvedUpgradeProductCode || null,
              termYears,
              consumedAt: new Date().toISOString(),
            },
          },
        });

        if (salesId) {
          const existingRenewalCommission = await tx.commission.findFirst({
            where: {
              salesId,
              tenantId,
              type: CommissionType.RENEWAL,
              description: `Renewal commission for ${payment.businessName} (${payment.quotationNumber})`,
            },
            select: { id: true },
          });

          if (!existingRenewalCommission) {
            const tenant = await tx.tenant.findUnique({
              where: { id: tenantId },
              select: { id: true, name: true },
            });

            const subscription = await tx.subscription.findUnique({
              where: { tenantId },
              select: { region: true },
            });

            const rule = await tx.salesCommissionRule.findUnique({
              where: {
                salesId_action: {
                  salesId,
                  action: CommissionType.RENEWAL,
                },
              },
            });

            const fallbackRule = subscription
              ? await tx.commissionRule.findUnique({
                  where: {
                    region_action: {
                      region: subscription.region,
                      action: 'RENEWAL',
                    },
                  },
                })
              : null;

            const baseCommissionAmount =
              rule && rule.isActive
                ? rule.calcType === CommissionCalcType.PERCENTAGE
                  ? (Number(payment.totalAmount) * Number(rule.amount)) / 100
                  : Number(rule.amount)
                : fallbackRule
                  ? Number(fallbackRule.amount)
                  : 0;
            const commissionAmount = this.applyCommissionAdjustment(
              baseCommissionAmount,
              commissionAdjustment,
            );

            await tx.commission.create({
              data: {
                salesId,
                tenantId: tenantId,
                productCode: resolvedUpgradeProductCode || null,
                amount: commissionAmount,
                type: CommissionType.RENEWAL,
                status: CommissionStatus.PENDING,
                description: `Renewal commission for ${tenant?.name || payment.businessName} (${payment.quotationNumber})`,
              },
            });
          }
        }
      }

      return payment;
    });

    if (shouldNotifyReceived) {
      try {
        await this.notificationsService.notifyPaymentReceived({
          paymentRequestId: payment.id,
          quotationNumber: payment.quotationNumber,
          businessName: payment.businessName,
          totalAmount: Number(payment.totalAmount || 0),
          paymentStatus: 'VERIFIED',
          salesId: payment.salesId || null,
          contactEmail: payment.contactEmail || null,
          contactPhone: payment.contactPhone || null,
        });
      } catch (notifyError) {
        console.error(
          'Failed to create payment-received notifications (VERIFIED):',
          notifyError,
        );
      }
    }

    return payment;
  }

  async markAsFailed(
    id: string,
    details?: { reason?: string; code?: string; source?: string },
    actor?: any,
  ) {
    const existing = await this.prisma.paymentRequest.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException('Payment request not found');
    }
    this.assertPaymentAccess(existing, actor);
    if (
      existing.status === PaymentStatus.VERIFIED ||
      existing.status === PaymentStatus.PAID
    ) {
      return existing;
    }

    const existingMetadata =
      existing.metadata && typeof existing.metadata === 'object'
        ? (existing.metadata as Record<string, unknown>)
        : {};

    return this.prisma.paymentRequest.update({
      where: { id },
      data: {
        status: PaymentStatus.FAILED,
        metadata: {
          ...existingMetadata,
          paymentFailureReason: String(details?.reason || '').trim() || null,
          paymentFailureCode: String(details?.code || '').trim() || null,
          paymentFailureSource: String(details?.source || '').trim() || null,
          paymentFailedAt: new Date().toISOString(),
        },
      },
    });
  }

  async markAsRefunded(
    id: string,
    details: { reason?: string; refundedBy: string; transactionId?: string },
  ) {
    const existing = await this.prisma.paymentRequest.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException('Payment request not found');
    }
    // Only paid or verified payments can be refunded usually,
    // but in case of manual overrides we allow it if it's not already refunded.
    if (existing.status === PaymentStatus.REFUNDED) {
      return existing;
    }

    const existingMetadata =
      existing.metadata && typeof existing.metadata === 'object'
        ? (existing.metadata as Record<string, unknown>)
        : {};

    const updated = await this.prisma.paymentRequest.update({
      where: { id },
      data: {
        status: PaymentStatus.REFUNDED,
        metadata: {
          ...existingMetadata,
          refundReason: String(details.reason || '').trim() || null,
          refundTransactionId:
            String(details.transactionId || '').trim() || null,
          refundedBy: details.refundedBy,
          refundedAt: new Date().toISOString(),
        },
      },
    });

    // Option: If this was tied to a tenant subscription, we might want to suspend the tenant.
    // For now, we just track the refund status on the payment request.
    return updated;
  }

  async getPaymentsForTenant(tenantIdInput: string) {
    const tenantId = String(tenantIdInput || '').trim();
    console.log(`[PaymentHistory] Searching for tenant: ${tenantId}`);

    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      include: { overrides: true },
    });

    if (!tenant) {
      console.log(`[PaymentHistory] Tenant not found: ${tenantId}`);
      throw new NotFoundException('Tenant not found');
    }

    const email = this.normalizeEmail(tenant.email || '');
    const phone = this.normalizePhone(tenant.phone || '');
    const name = (tenant.name || '').trim();
    const ol = (tenant.overrides?.overrideLimits as any) || {};
    const quotationNumber = ol.quotationNumber;

    console.log(
      `[PaymentHistory] Tenant Info - Email: ${email}, Phone: ${phone}, Name: ${name}, QN: ${quotationNumber}`,
    );

    const payments = await this.prisma.paymentRequest.findMany({
      where: {
        OR: [
          // 1. Explicitly linked via metadata.tenantId
          {
            metadata: {
              path: ['tenantId'],
              equals: tenantId,
            },
          },
          // 2. Linked via the recorded quotation number in overrides
          ...(quotationNumber ? [{ quotationNumber }] : []),
          // 3. Match by email (case-insensitive)
          ...(email
            ? [
                {
                  contactEmail: {
                    contains: email,
                    mode: 'insensitive' as const,
                  },
                },
              ]
            : []),
          // 4. Match by phone
          ...(phone ? [{ contactPhone: { contains: phone } }] : []),
          // 5. Match by business name (if it's a unique-ish name like Bala Stores)
          ...(name.length > 3
            ? [
                {
                  businessName: {
                    contains: name,
                    mode: 'insensitive' as const,
                  },
                },
              ]
            : []),
        ],
      },
      include: {
        salesExecutive: {
          select: {
            id: true,
            name: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    console.log(
      `[PaymentHistory] Found ${payments.length} payments for ${tenantId}`,
    );
    return payments;
  }

  /**
   * Get all pending payments
   */
  async getPendingPayments() {
    return this.prisma.paymentRequest.findMany({
      where: {
        status: {
          in: [PaymentStatus.PENDING, PaymentStatus.PAID],
        },
      },
      include: {
        salesExecutive: {
          select: {
            id: true,
            name: true,
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    });
  }

  /**
   * Get payments by sales executive
   */
  async getPaymentsBySales(salesId: string) {
    return this.prisma.paymentRequest.findMany({
      where: { salesId },
      orderBy: {
        createdAt: 'desc',
      },
    });
  }

  async cleanupDuplicateOnboardingPayments(
    actorUserId: string,
    dryRun = false,
  ) {
    const candidates = await this.prisma.paymentRequest.findMany({
      where: {
        status: {
          in: [PaymentStatus.PAID, PaymentStatus.VERIFIED],
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    const grouped = new Map<string, typeof candidates>();
    for (const payment of candidates) {
      const metadata =
        payment.metadata && typeof payment.metadata === 'object'
          ? (payment.metadata as Record<string, unknown>)
          : {};
      if (this.getScalarString(metadata.type) !== 'TENANT_ONBOARDING') continue;
      if (this.isConsumed(payment)) continue;

      const key = this.buildOnboardingIntentKey(payment);
      if (!grouped.has(key)) grouped.set(key, []);
      grouped.get(key)!.push(payment);
    }

    const changes: Array<{
      refundedPaymentId: string;
      keptPaymentId: string;
      groupKey: string;
      previousStatus: string;
    }> = [];
    let duplicateGroups = 0;

    for (const [groupKey, payments] of grouped.entries()) {
      if (payments.length <= 1) continue;
      duplicateGroups += 1;

      const keep =
        payments.find((p) => p.status === PaymentStatus.VERIFIED) ||
        payments[0];
      const duplicates = payments.filter((p) => p.id !== keep.id);

      for (const duplicate of duplicates) {
        const existingMetadata =
          duplicate.metadata && typeof duplicate.metadata === 'object'
            ? (duplicate.metadata as Record<string, unknown>)
            : {};

        if (!dryRun) {
          await this.prisma.paymentRequest.update({
            where: { id: duplicate.id },
            data: {
              status: PaymentStatus.REFUNDED,
              metadata: {
                ...existingMetadata,
                duplicateOfPaymentId: keep.id,
                duplicateReason: 'DUPLICATE_ONBOARDING_PAYMENT',
                refundPending: true,
                markedRefundedAt: new Date().toISOString(),
                markedRefundedBy: actorUserId,
              },
            },
          });
        }

        changes.push({
          refundedPaymentId: duplicate.id,
          keptPaymentId: keep.id,
          groupKey,
          previousStatus: String(duplicate.status),
        });
      }
    }

    await this.prisma.auditLog.create({
      data: {
        userId: actorUserId,
        action: 'PAYMENT_DUPLICATE_CLEANUP',
        entity: 'PaymentRequest',
        details: {
          dryRun,
          duplicateGroups,
          updatedCount: changes.length,
          changes,
        },
      },
    });

    return {
      dryRun,
      duplicateGroups,
      updatedCount: changes.length,
      changes,
    };
  }

  /**
   * Update payment status
   */
  async updatePaymentStatus(id: string, status: PaymentStatus) {
    return this.prisma.paymentRequest.update({
      where: { id },
      data: { status },
    });
  }
}
