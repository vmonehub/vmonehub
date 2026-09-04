// @ts-nocheck
import { Injectable } from '@nestjs/common';
import {
  NotificationKind,
  Prisma,
  GlobalRole,
  TenantRole,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

type BroadcastRecipient = {
  id: string;
  role: GlobalRole | TenantRole;
  email: string | null;
  phone: string | null;
};

type NotificationPayload = {
  kind: NotificationKind;
  title: string;
  message: string;
  entityType?: string;
  entityId?: string;
  metadata?: Prisma.InputJsonValue;
};

@Injectable()
export class NotificationsService {
  constructor(private readonly prisma: PrismaService) {}

  private readonly trueValues = new Set(['1', 'true', 'yes', 'on']);

  private isSupportedRecipientRole(
    role: GlobalRole | TenantRole | string | null | undefined,
  ) {
    return (
      role === GlobalRole.SUPER_ADMIN || role === GlobalRole.SALES_EXECUTIVE
    );
  }

  private getEnv(name: string) {
    return String(process.env[name] || '').trim();
  }

  private isEnabledEnvFlag(name: string) {
    const value = this.getEnv(name).toLowerCase();
    return this.trueValues.has(value);
  }

  private resolveEmailMode() {
    if (!this.isEnabledEnvFlag('NOTIFICATIONS_EMAIL_ENABLED')) {
      return 'none' as const;
    }

    const mode = this.getEnv('NOTIFICATIONS_EMAIL_MODE').toLowerCase();
    if (mode === 'resend' || mode === 'webhook') return mode;

    if (this.getEnv('NOTIFICATIONS_EMAIL_WEBHOOK_URL')) {
      return 'webhook' as const;
    }

    if (
      this.getEnv('NOTIFICATIONS_RESEND_API_KEY') &&
      this.getEnv('NOTIFICATIONS_EMAIL_FROM')
    ) {
      return 'resend' as const;
    }

    return 'none' as const;
  }

  private resolveWhatsAppMode() {
    if (!this.isEnabledEnvFlag('NOTIFICATIONS_WHATSAPP_ENABLED')) {
      return 'none' as const;
    }

    const mode = this.getEnv('NOTIFICATIONS_WHATSAPP_MODE').toLowerCase();
    if (mode === 'meta' || mode === 'webhook') return mode;

    if (this.getEnv('NOTIFICATIONS_WHATSAPP_WEBHOOK_URL')) {
      return 'webhook' as const;
    }

    if (
      this.getEnv('NOTIFICATIONS_WHATSAPP_TOKEN') &&
      this.getEnv('NOTIFICATIONS_WHATSAPP_PHONE_NUMBER_ID')
    ) {
      return 'meta' as const;
    }

    return 'none' as const;
  }

  private toNumber(value: unknown) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : 0;
  }

  private formatAmount(amount: number) {
    return amount.toLocaleString('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  }

  private sanitizeLimit(limit?: number) {
    if (!Number.isFinite(limit)) return 50;
    return Math.min(Math.max(Math.trunc(limit as number), 1), 200);
  }

  private sanitizeOffset(offset?: number) {
    if (!Number.isFinite(offset)) return 0;
    return Math.max(Math.trunc(offset as number), 0);
  }

  private serialize(notification: {
    id: string;
    recipientUserId: string;
    recipientRole: GlobalRole | TenantRole;
    kind: NotificationKind;
    title: string;
    message: string;
    entityType: string | null;
    entityId: string | null;
    metadata: Prisma.JsonValue;
    isRead: boolean;
    readAt: Date | null;
    createdAt: Date;
    updatedAt: Date;
  }) {
    return {
      ...notification,
      metadata:
        notification.metadata && typeof notification.metadata === 'object'
          ? notification.metadata
          : null,
    };
  }

  private toMetadataObject(
    metadata: Prisma.InputJsonValue | Prisma.JsonValue | undefined,
  ) {
    if (!metadata || typeof metadata !== 'object' || Array.isArray(metadata)) {
      return null;
    }
    return metadata as Record<string, unknown>;
  }

  private escapeHtml(value: string) {
    return value
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#39;');
  }

  private normalizePhoneForWhatsApp(phone: string | null | undefined) {
    const raw = String(phone || '').trim();
    if (!raw) return null;

    const digits = raw.replace(/\D/g, '');
    if (!digits) return null;

    if (digits.startsWith('00')) {
      return digits.slice(2);
    }

    if (digits.length === 10) {
      const defaultCountryCode =
        this.getEnv('NOTIFICATIONS_WHATSAPP_DEFAULT_COUNTRY_CODE') || '91';
      const countryDigits = defaultCountryCode.replace(/\D/g, '');
      return countryDigits ? `${countryDigits}${digits}` : digits;
    }

    return digits;
  }

  private async postJson(
    url: string,
    payload: unknown,
    headers?: Record<string, string>,
  ) {
    const timeoutMs =
      Number(this.getEnv('NOTIFICATIONS_REQUEST_TIMEOUT_MS')) || 10000;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(headers || {}),
        },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });

      if (!response.ok) {
        const text = await response.text().catch(() => '');
        throw new Error(
          `HTTP ${response.status}${text ? `: ${text.slice(0, 250)}` : ''}`,
        );
      }
    } finally {
      clearTimeout(timeout);
    }
  }

  private async resolveRecipientsForBroadcast(salesId?: string | null) {
    const recipients = new Map<string, BroadcastRecipient>();

    const platformUsers = await this.prisma.user.findMany({
      where: {
        role: {
          in: [GlobalRole.SUPER_ADMIN, GlobalRole.SALES_EXECUTIVE],
        },
      },
      select: { id: true, role: true, email: true, phone: true },
    });
    for (const user of platformUsers) {
      recipients.set(user.id, {
        id: user.id,
        role: user.role,
        email: user.email || null,
        phone: user.phone || null,
      });
    }

    if (salesId) {
      const sales = await this.prisma.salesExecutive.findUnique({
        where: { id: salesId },
        select: {
          user: {
            select: { id: true, role: true, email: true, phone: true },
          },
        },
      });
      if (sales?.user?.id && this.isSupportedRecipientRole(sales.user.role)) {
        recipients.set(sales.user.id, {
          id: sales.user.id,
          role: sales.user.role,
          email: sales.user.email || null,
          phone: sales.user.phone || null,
        });
      }
    }

    return Array.from(recipients.values());
  }

  private async sendEmailUsingWebhook(
    recipient: BroadcastRecipient,
    payload: NotificationPayload,
    eventAt: string,
  ) {
    const webhookUrl = this.getEnv('NOTIFICATIONS_EMAIL_WEBHOOK_URL');
    if (!webhookUrl || !recipient.email) return;

    await this.postJson(webhookUrl, {
      channel: 'email',
      recipient: {
        userId: recipient.id,
        role: recipient.role,
        email: recipient.email,
      },
      notification: {
        kind: payload.kind,
        title: payload.title,
        message: payload.message,
        entityType: payload.entityType || null,
        entityId: payload.entityId || null,
        metadata: this.toMetadataObject(payload.metadata),
        createdAt: eventAt,
      },
    });
  }

  private async sendEmailUsingResend(
    recipient: BroadcastRecipient,
    payload: NotificationPayload,
  ) {
    const apiKey = this.getEnv('NOTIFICATIONS_RESEND_API_KEY');
    const from = this.getEnv('NOTIFICATIONS_EMAIL_FROM');
    if (!apiKey || !from || !recipient.email) return;

    const subjectPrefix =
      this.getEnv('NOTIFICATIONS_EMAIL_SUBJECT_PREFIX') || 'VMark';
    const subject = `[${subjectPrefix}] ${payload.title}`;
    const messageEscaped = this.escapeHtml(payload.message);
    const titleEscaped = this.escapeHtml(payload.title);
    const kindEscaped = this.escapeHtml(payload.kind);
    const entityEscaped = this.escapeHtml(payload.entityType || 'N/A');

    const text = `${payload.title}\n${payload.message}\nType: ${payload.kind}\nEntity: ${payload.entityType || 'N/A'}`;
    const html = `
      <div style="font-family:Arial,sans-serif;line-height:1.5;color:#111827">
        <h3 style="margin:0 0 12px">${titleEscaped}</h3>
        <p style="margin:0 0 12px">${messageEscaped}</p>
        <p style="margin:0;font-size:12px;color:#6B7280">
          Type: ${kindEscaped}<br />
          Entity: ${entityEscaped}
        </p>
      </div>
    `.trim();

    await this.postJson(
      'https://api.resend.com/emails',
      {
        from,
        to: [recipient.email],
        subject,
        text,
        html,
      },
      {
        Authorization: `Bearer ${apiKey}`,
      },
    );
  }

  private async sendEmailNotification(
    recipient: BroadcastRecipient,
    payload: NotificationPayload,
    eventAt: string,
  ) {
    const mode = this.resolveEmailMode();
    if (mode === 'none' || !recipient.email) return;

    if (mode === 'webhook') {
      await this.sendEmailUsingWebhook(recipient, payload, eventAt);
      return;
    }

    await this.sendEmailUsingResend(recipient, payload);
  }

  private async sendWhatsAppUsingWebhook(
    recipient: BroadcastRecipient,
    payload: NotificationPayload,
    eventAt: string,
  ) {
    const webhookUrl = this.getEnv('NOTIFICATIONS_WHATSAPP_WEBHOOK_URL');
    if (!webhookUrl) return;

    const normalizedPhone = this.normalizePhoneForWhatsApp(recipient.phone);
    if (!normalizedPhone) return;

    await this.postJson(webhookUrl, {
      channel: 'whatsapp',
      recipient: {
        userId: recipient.id,
        role: recipient.role,
        phone: normalizedPhone,
      },
      notification: {
        kind: payload.kind,
        title: payload.title,
        message: payload.message,
        entityType: payload.entityType || null,
        entityId: payload.entityId || null,
        metadata: this.toMetadataObject(payload.metadata),
        createdAt: eventAt,
      },
    });
  }

  private async sendWhatsAppUsingMeta(
    recipient: BroadcastRecipient,
    payload: NotificationPayload,
  ) {
    const token = this.getEnv('NOTIFICATIONS_WHATSAPP_TOKEN');
    const phoneNumberId = this.getEnv('NOTIFICATIONS_WHATSAPP_PHONE_NUMBER_ID');
    const apiVersion =
      this.getEnv('NOTIFICATIONS_WHATSAPP_META_API_VERSION') || 'v22.0';

    if (!token || !phoneNumberId) return;

    const normalizedPhone = this.normalizePhoneForWhatsApp(recipient.phone);
    if (!normalizedPhone) return;

    const textBody = `${payload.title}\n${payload.message}`.slice(0, 4096);
    await this.postJson(
      `https://graph.facebook.com/${apiVersion}/${phoneNumberId}/messages`,
      {
        messaging_product: 'whatsapp',
        to: normalizedPhone,
        type: 'text',
        text: {
          body: textBody,
          preview_url: false,
        },
      },
      {
        Authorization: `Bearer ${token}`,
      },
    );
  }

  private async sendWhatsAppNotification(
    recipient: BroadcastRecipient,
    payload: NotificationPayload,
    eventAt: string,
  ) {
    const mode = this.resolveWhatsAppMode();
    if (mode === 'none') return;

    if (mode === 'webhook') {
      await this.sendWhatsAppUsingWebhook(recipient, payload, eventAt);
      return;
    }

    await this.sendWhatsAppUsingMeta(recipient, payload);
  }

  private async dispatchExternalForRecipient(
    recipient: BroadcastRecipient,
    payload: NotificationPayload,
    eventAt: string,
  ) {
    try {
      await this.sendEmailNotification(recipient, payload, eventAt);
    } catch (error) {
      console.error(
        `Failed to dispatch email notification to user ${recipient.id}:`,
        error,
      );
    }

    try {
      await this.sendWhatsAppNotification(recipient, payload, eventAt);
    } catch (error) {
      console.error(
        `Failed to dispatch WhatsApp notification to user ${recipient.id}:`,
        error,
      );
    }
  }

  private async dispatchExternalForRecipients(
    recipients: BroadcastRecipient[],
    payload: NotificationPayload,
  ) {
    if (recipients.length === 0) return;
    const eventAt = new Date().toISOString();

    await Promise.allSettled(
      recipients.map((recipient) =>
        this.dispatchExternalForRecipient(recipient, payload, eventAt),
      ),
    );
  }

  private async createForRecipients(
    recipients: BroadcastRecipient[],
    payload: NotificationPayload,
  ) {
    if (recipients.length === 0) return;

    await this.prisma.appNotification.createMany({
      data: recipients.map((recipient) => ({
        recipientUserId: recipient.id,
        recipientRole: recipient.role,
        kind: payload.kind,
        title: payload.title,
        message: payload.message,
        entityType: payload.entityType,
        entityId: payload.entityId,
        metadata: payload.metadata,
      })),
    });

    // Outbound delivery is best-effort and should not slow the main API path.
    void this.dispatchExternalForRecipients(recipients, payload);
  }

  async notifyTenantCreated(data: {
    tenantId: string;
    tenantName: string;
    salesId?: string | null;
    createdByUserId?: string | null;
    onboardingChoice?: string | null;
    isTrial?: boolean;
  }) {
    const recipients = await this.resolveRecipientsForBroadcast(data.salesId);
    await this.createForRecipients(recipients, {
      kind: NotificationKind.TENANT_CREATED,
      title: 'New Tenant Created',
      message: `${data.tenantName} has been onboarded${data.isTrial ? ' on trial' : ''}.`,
      entityType: 'TENANT',
      entityId: data.tenantId,
      metadata: {
        tenantId: data.tenantId,
        tenantName: data.tenantName,
        salesId: data.salesId || null,
        createdByUserId: data.createdByUserId || null,
        onboardingChoice: data.onboardingChoice || null,
        isTrial: Boolean(data.isTrial),
      },
    });
  }

  async notifyPaymentPending(data: {
    paymentRequestId: string;
    quotationNumber: string;
    businessName: string;
    totalAmount: number;
    salesId?: string | null;
    contactEmail?: string | null;
    contactPhone?: string | null;
  }) {
    const recipients = await this.resolveRecipientsForBroadcast(data.salesId);
    await this.createForRecipients(recipients, {
      kind: NotificationKind.PAYMENT_PENDING,
      title: 'Payment Pending',
      message: `Payment is pending for ${data.businessName} (${data.quotationNumber}) - INR ${this.formatAmount(this.toNumber(data.totalAmount))}.`,
      entityType: 'PAYMENT_REQUEST',
      entityId: data.paymentRequestId,
      metadata: {
        paymentRequestId: data.paymentRequestId,
        quotationNumber: data.quotationNumber,
        businessName: data.businessName,
        totalAmount: this.toNumber(data.totalAmount),
        salesId: data.salesId || null,
        contactEmail: data.contactEmail || null,
        contactPhone: data.contactPhone || null,
      },
    });
  }

  async notifyPaymentReceived(data: {
    paymentRequestId: string;
    quotationNumber: string;
    businessName: string;
    totalAmount: number;
    paymentStatus: 'PAID' | 'VERIFIED';
    salesId?: string | null;
    contactEmail?: string | null;
    contactPhone?: string | null;
  }) {
    const recipients = await this.resolveRecipientsForBroadcast(data.salesId);
    const statusLabel =
      data.paymentStatus === 'VERIFIED' ? 'verified' : 'received';
    await this.createForRecipients(recipients, {
      kind: NotificationKind.PAYMENT_RECEIVED,
      title: 'Payment Received',
      message: `Payment ${statusLabel} for ${data.businessName} (${data.quotationNumber}) - INR ${this.formatAmount(this.toNumber(data.totalAmount))}.`,
      entityType: 'PAYMENT_REQUEST',
      entityId: data.paymentRequestId,
      metadata: {
        paymentRequestId: data.paymentRequestId,
        quotationNumber: data.quotationNumber,
        businessName: data.businessName,
        totalAmount: this.toNumber(data.totalAmount),
        paymentStatus: data.paymentStatus,
        salesId: data.salesId || null,
        contactEmail: data.contactEmail || null,
        contactPhone: data.contactPhone || null,
      },
    });
  }

  async getUnreadCountForUser(
    userId: string,
    role: GlobalRole | TenantRole | string,
  ) {
    if (!userId || !this.isSupportedRecipientRole(role)) {
      return { unreadCount: 0 };
    }

    const unreadCount = await this.prisma.appNotification.count({
      where: {
        recipientUserId: userId,
        isRead: false,
      },
    });

    return { unreadCount };
  }

  async listForUser(
    userId: string,
    role: GlobalRole | TenantRole | string,
    options?: {
      includeRead?: boolean;
      limit?: number;
      offset?: number;
    },
  ) {
    if (!userId || !this.isSupportedRecipientRole(role)) {
      return {
        items: [],
        unreadCount: 0,
        total: 0,
        limit: this.sanitizeLimit(options?.limit),
        offset: this.sanitizeOffset(options?.offset),
      };
    }

    const includeRead = Boolean(options?.includeRead);
    const limit = this.sanitizeLimit(options?.limit);
    const offset = this.sanitizeOffset(options?.offset);

    const where: Prisma.AppNotificationWhereInput = {
      recipientUserId: userId,
      ...(includeRead ? {} : { isRead: false }),
    };

    const [items, unreadCount, total] = await Promise.all([
      this.prisma.appNotification.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: limit,
        skip: offset,
      }),
      this.prisma.appNotification.count({
        where: {
          recipientUserId: userId,
          isRead: false,
        },
      }),
      this.prisma.appNotification.count({ where }),
    ]);

    return {
      items: items.map((item) => this.serialize(item as any)),
      unreadCount,
      total,
      limit,
      offset,
    };
  }

  async markAsReadForUser(
    notificationId: string,
    userId: string,
    role: GlobalRole | TenantRole | string,
  ) {
    if (!userId || !this.isSupportedRecipientRole(role)) {
      return { updated: false, unreadCount: 0 };
    }

    const result = await this.prisma.appNotification.updateMany({
      where: {
        id: notificationId,
        recipientUserId: userId,
        isRead: false,
      },
      data: {
        isRead: true,
        readAt: new Date(),
      },
    });

    const unreadCount = await this.prisma.appNotification.count({
      where: {
        recipientUserId: userId,
        isRead: false,
      },
    });

    return {
      updated: result.count > 0,
      unreadCount,
    };
  }

  async markAllAsReadForUser(
    userId: string,
    role: GlobalRole | TenantRole | string,
  ) {
    if (!userId || !this.isSupportedRecipientRole(role)) {
      return { updatedCount: 0, unreadCount: 0 };
    }

    const result = await this.prisma.appNotification.updateMany({
      where: {
        recipientUserId: userId,
        isRead: false,
      },
      data: {
        isRead: true,
        readAt: new Date(),
      },
    });

    return {
      updatedCount: result.count,
      unreadCount: 0,
    };
  }
}
