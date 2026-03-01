import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { createHmac } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import {
  CommissionCalcType,
  CommissionStatus,
  CommissionType,
  PaymentStatus,
  SubscriptionStatus,
  TenantStatus,
} from '@prisma/client';
import { Prisma } from '@prisma/client';
import { NotificationsService } from '../notifications/notifications.service';

@Injectable()
export class PaymentService {
  constructor(
    private prisma: PrismaService,
    private notificationsService: NotificationsService,
  ) {}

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
    return String(gstin || '').trim().toUpperCase();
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
      region?: string;
      addOnIds: string[];
      totalAmount: number;
    },
  ) {
    const metadata =
      payment.metadata && typeof payment.metadata === 'object'
        ? (payment.metadata as Record<string, unknown>)
        : {};

    const paymentAddOns = this.normalizeAddOnIds(metadata.addOnIds);
    const sameAmount =
      Math.abs(
        Number(payment.totalAmount || 0) - Number(intent.totalAmount || 0),
      ) < 0.01;

    return (
      this.normalizeEmail(payment.contactEmail) ===
        this.normalizeEmail(intent.contactEmail) &&
      this.normalizePhone(payment.contactPhone) ===
        this.normalizePhone(intent.contactPhone) &&
      this.getScalarString(metadata.type) === 'TENANT_ONBOARDING' &&
      this.getScalarString(metadata.planId) ===
        this.getScalarString(intent.planId) &&
      this.getScalarString(metadata.region) ===
        this.getScalarString(intent.region) &&
      JSON.stringify(paymentAddOns) === JSON.stringify(intent.addOnIds) &&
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
      region: this.getScalarString(metadata.region),
      addOnIds: this.normalizeAddOnIds(metadata.addOnIds),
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
    const normalizedAddOns = this.normalizeAddOnIds(incomingMetadata.addOnIds);
    const normalizedGstin = this.normalizeGstin(incomingMetadata.gstin);
    if (normalizedGstin) {
      incomingMetadata.gstin = normalizedGstin;
    }

    // Idempotent payment intent for tenant onboarding:
    // do not create duplicate payment rows for same customer+plan combo.
    if (this.getScalarString(incomingMetadata.type) === 'TENANT_ONBOARDING') {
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
            this.isActivatedSubscriptionStatus(existingTenant.subscription?.status)
          ) {
            throw new BadRequestException(
              'GSTIN already exists. A plan is already activated for this GSTIN.',
            );
          }

          if (
            existingTenant.subscription?.paymentStatus === PaymentStatus.PAID ||
            existingTenant.subscription?.paymentStatus === PaymentStatus.VERIFIED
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
            region: incomingMetadata.region
              ? this.getScalarString(incomingMetadata.region)
              : undefined,
            addOnIds: normalizedAddOns,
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
        metadata: {
          ...incomingMetadata,
          addOnIds: normalizedAddOns,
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

  async createGatewayOrder(paymentRequestId: string) {
    const payment = await this.prisma.paymentRequest.findUnique({
      where: { id: paymentRequestId },
    });
    if (!payment) {
      throw new NotFoundException('Payment request not found');
    }

    if (
      payment.status === PaymentStatus.PAID ||
      payment.status === PaymentStatus.VERIFIED
    ) {
      return {
        alreadyCompleted: true,
        paymentRequestId: payment.id,
        status: payment.status,
      };
    }

    const { keyId, keySecret } = this.getRazorpayConfig();
    const totalAmount = Number(payment.totalAmount || 0);
    const amountInPaise = Math.round(totalAmount * 100);
    if (!Number.isFinite(amountInPaise) || amountInPaise <= 0) {
      throw new BadRequestException('Invalid payment amount');
    }

    const authHeader = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
    const orderResponse = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${authHeader}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: amountInPaise,
        currency: 'INR',
        receipt: payment.quotationNumber,
        notes: {
          paymentRequestId: payment.id,
          quotationNumber: payment.quotationNumber,
          businessName: payment.businessName,
        },
      }),
    });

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

    const existingMetadata =
      payment.metadata && typeof payment.metadata === 'object'
        ? (payment.metadata as Record<string, unknown>)
        : {};

    await this.prisma.paymentRequest.update({
      where: { id: paymentRequestId },
      data: {
        transactionId: paymentId,
        paymentMethod: 'ONLINE_GATEWAY',
        metadata: {
          ...existingMetadata,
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
  async markAsPaid(id: string, transactionId?: string, paymentMethod?: string) {
    try {
      const existing = await this.prisma.paymentRequest.findUnique({
        where: { id },
      });
      if (!existing) {
        throw new NotFoundException('Payment request not found');
      }

      const alreadyReceived =
        existing.status === PaymentStatus.PAID ||
        existing.status === PaymentStatus.VERIFIED;

      if (alreadyReceived) {
        return existing;
      }

      const payment = await this.prisma.paymentRequest.update({
        where: { id },
        data: {
          status: PaymentStatus.PAID,
          paidAt: new Date(),
          transactionId,
          paymentMethod:
            String(paymentMethod || '').trim() || existing.paymentMethod || 'UPI',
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
            paymentMethod:
              String(paymentMethod || '').trim() ||
              payment.paymentMethod ||
              'UPI',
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
        const salesId =
          payment.salesId ||
          (metadata.salesId ? String(metadata.salesId) : null);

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

            const commissionAmount =
              rule && rule.isActive
                ? rule.calcType === CommissionCalcType.PERCENTAGE
                  ? (Number(payment.totalAmount) * Number(rule.amount)) / 100
                  : Number(rule.amount)
                : fallbackRule
                  ? Number(fallbackRule.amount)
                  : 0;

            await tx.commission.create({
              data: {
                salesId,
                tenantId: tenantId,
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
  ) {
    const existing = await this.prisma.paymentRequest.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException('Payment request not found');
    }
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
