import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  DeliveryStatus,
  InventoryTxnType,
  MessagingChannel,
  NonGstBillingMode,
  Prisma,
  TaxMode,
} from '@prisma/client';
import { createHmac, timingSafeEqual } from 'crypto';
import { PrismaService } from '../../../core/prisma/prisma.service';
import { LedgerService } from '../ledger/ledger.service';
import { SubscriptionsService } from '../../../core/subscriptions/subscriptions.service';
import { TenantAccountsService } from '../../../core/tenant-accounts/tenant-accounts.service';
import { AccountingService } from '../accounting/accounting.service';
import { BranchInventoryService } from '../branch-inventory/branch-inventory.service';
import { AuditService } from '../../../core/audit/audit.service';
import { ShareInvoiceDto } from './dto/share-invoice.dto';
import {
  resolveTaxModeContext,
  sanitizeInvoicePayloadByTaxMode,
} from '../../../core/common/config/tax-mode.config';
import {
  resolvePaymentProfile,
  toLegacyBankDetails,
} from '../../../core/common/config/payment-profile.config';
import { StorageService } from '../../../core/storage/storage.service';
import { safeFetch } from '../../../core/common/utils/ssrf-safe-fetch.util';

type InventoryCostingMethod =
  'MOVING_AVERAGE' | 'STANDARD_COST' | 'FIFO' | 'FEFO' | 'BATCH_LOT';

type StockLayerSnapshot = {
  id: string;
  remainingQty: number;
  unitCost: number;
  receivedAt: Date;
  expiryDate: Date | null;
  batchNo: string | null;
  lotNo: string | null;
};

type LayerConsumption = {
  layerId: string;
  quantity: number;
};

type InventoryCostContext = {
  method: InventoryCostingMethod;
  itemCostById: Map<
    string,
    { averageCost: number | null; standardCost: number | null }
  >;
  latestCostByItemId: Map<string, number>;
  stockLayersByItem: Map<string, StockLayerSnapshot[]>;
};

type StockShortage = {
  itemId: string;
  itemName: string;
  unit: string | null;
  requiredQty: number;
  availableQty: number;
  shortageQty: number;
  projectedStock: number;
};

type InvoiceShareTokenPayload = {
  v: 1;
  tenantId: string;
  invoiceId: string;
  exp: number;
};

type InvoiceAttachmentMeta = {
  name: string;
  size: number;
  type?: string;
  lastModified?: number;
  url?: string;
  assetId?: string;
};

type InvoicePoReferenceMeta = {
  poNumber: string;
  attachments: InvoiceAttachmentMeta[];
};

type InvoiceComplianceStatus = 'NOT_GENERATED' | 'GENERATED' | 'CANCELLED';

type InvoiceComplianceMode = 'MANUAL' | 'API';

type InvoiceComplianceMeta = {
  mode: InvoiceComplianceMode | null;
  provider: string | null;
  irnStatus: InvoiceComplianceStatus | null;
  ackDate: string | null;
  ewayStatus: InvoiceComplianceStatus | null;
  ewayBillDate: string | null;
  ewayBillValidUpto: string | null;
  notes: string | null;
  updatedAt: string | null;
  updatedByUserId: string | null;
};

type GstStateLookup = {
  byCode: Map<string, string>;
  byName: Map<string, string>;
};

@Injectable()
export class InvoicesService {
  private readonly gstStateLookupTtlMs = 5 * 60 * 1000;
  private gstStateLookupCache: {
    expiresAt: number;
    lookup: GstStateLookup;
  } | null = null;

  constructor(
    private prisma: PrismaService,
    private ledgerService: LedgerService,
    private subscriptionsService: SubscriptionsService,
    private tenantAccountsService: TenantAccountsService,
    private accountingService: AccountingService,
    private branchInventoryService: BranchInventoryService,
    private storageService: StorageService,
    private auditService: AuditService,
  ) {}

  private getInvoiceShareSecret() {
    const shareSecret = String(process.env.INVOICE_SHARE_SECRET || '').trim();
    if (shareSecret) return shareSecret;

    const jwtSecret = String(process.env.JWT_SECRET || '').trim();
    if (jwtSecret) return jwtSecret;

    const isProduction =
      (process.env.NODE_ENV || '').toLowerCase() === 'production';
    if (isProduction) {
      // Hard fail — invoice share links must not be forged in production.
      throw new Error(
        'INVOICE_SHARE_SECRET or JWT_SECRET must be configured. Invoice share link signing is not safe without a secret.',
      );
    }

    // Development only — log a warning so devs know this needs to be set before prod.
    console.warn(
      '[InvoicesService] WARNING: Neither INVOICE_SHARE_SECRET nor JWT_SECRET is configured. ' +
        'Invoice share links are using a predictable fallback — set these env vars before production.',
    );
    return 'invoice-share-secret-dev-only-do-not-use-in-production';
  }

  private signInvoiceShareToken(payload: InvoiceShareTokenPayload) {
    const encodedPayload = Buffer.from(JSON.stringify(payload)).toString(
      'base64url',
    );
    const signature = createHmac('sha256', this.getInvoiceShareSecret())
      .update(encodedPayload)
      .digest('base64url');
    return `${encodedPayload}.${signature}`;
  }

  private verifyInvoiceShareToken(token: string): InvoiceShareTokenPayload {
    const [encodedPayload, signature] = String(token || '').split('.');
    if (!encodedPayload || !signature) {
      throw new BadRequestException('Invalid invoice share link');
    }

    const expectedSignature = createHmac('sha256', this.getInvoiceShareSecret())
      .update(encodedPayload)
      .digest();
    const receivedSignature = Buffer.from(signature, 'base64url');

    if (
      expectedSignature.length !== receivedSignature.length ||
      !timingSafeEqual(expectedSignature, receivedSignature)
    ) {
      throw new BadRequestException('Invalid invoice share link');
    }

    let payload: InvoiceShareTokenPayload;
    try {
      payload = JSON.parse(
        Buffer.from(encodedPayload, 'base64url').toString('utf8'),
      );
    } catch {
      throw new BadRequestException('Invalid invoice share link');
    }

    if (
      payload?.v !== 1 ||
      !payload?.tenantId ||
      !payload?.invoiceId ||
      !Number.isFinite(payload?.exp)
    ) {
      throw new BadRequestException('Invalid invoice share link');
    }

    const now = Math.floor(Date.now() / 1000);
    if (payload.exp <= now) {
      throw new BadRequestException('Invoice share link has expired');
    }

    return payload;
  }

  private formatMoney(amount: number) {
    return amount.toLocaleString('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  }

  private normalizePhoneForWhatsApp(
    phone: string | null | undefined,
    defaultCountryCode = '91',
  ) {
    const digits = String(phone || '').replace(/\D/g, '');
    if (!digits) return null;
    if (digits.startsWith('00')) return digits.slice(2);
    if (digits.length === 10) {
      const country = String(defaultCountryCode || '91').replace(/\D/g, '');
      return `${country || '91'}${digits}`;
    }
    return digits;
  }

  private normalizeStateCode(value: unknown) {
    const digits = String(value || '')
      .replace(/\D/g, '')
      .slice(0, 2);
    if (!digits) return '';
    return digits.padStart(2, '0');
  }

  private extractStateCodeFromGstin(value: unknown) {
    const gstin = String(value || '')
      .trim()
      .toUpperCase();
    if (gstin.length < 2) return '';
    return this.normalizeStateCode(gstin.slice(0, 2));
  }

  private normalizeStateLabel(value: unknown) {
    return String(value || '')
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '');
  }

  private async getGstStateLookup(): Promise<GstStateLookup> {
    const now = Date.now();
    if (this.gstStateLookupCache && this.gstStateLookupCache.expiresAt > now) {
      return this.gstStateLookupCache.lookup;
    }

    const states = await this.prisma.gstStateMaster.findMany({
      where: { isActive: true },
      select: {
        stateCode: true,
        stateName: true,
      },
      orderBy: { stateCode: 'asc' },
    });

    const byCode = new Map<string, string>();
    const byName = new Map<string, string>();

    states.forEach((row) => {
      const code = this.normalizeStateCode(row.stateCode);
      const name = String(row.stateName || '').trim();
      if (!code || !name) return;
      byCode.set(code, name);
      byName.set(this.normalizeStateLabel(name), code);
    });

    const lookup = { byCode, byName };
    this.gstStateLookupCache = {
      expiresAt: now + this.gstStateLookupTtlMs,
      lookup,
    };
    return lookup;
  }

  private async extractStateCodeFromPlaceOfSupply(
    value: unknown,
    lookup?: GstStateLookup | null,
  ) {
    const placeOfSupply = String(value || '').trim();
    if (!placeOfSupply) return '';

    const startMatch = placeOfSupply.match(/^(\d{2})\b/);
    if (startMatch?.[1]) return this.normalizeStateCode(startMatch[1]);

    const anyMatch = placeOfSupply.match(/\b(\d{2})\b/);
    if (anyMatch?.[1]) return this.normalizeStateCode(anyMatch[1]);

    const normalizedLabel = this.normalizeStateLabel(placeOfSupply);
    if (!normalizedLabel) return '';

    const resolvedLookup = lookup || (await this.getGstStateLookup());
    const exact = resolvedLookup.byName.get(normalizedLabel);
    if (exact) return exact;

    for (const [stateLabel, stateCode] of resolvedLookup.byName.entries()) {
      if (
        stateLabel === normalizedLabel ||
        stateLabel.includes(normalizedLabel) ||
        normalizedLabel.includes(stateLabel)
      ) {
        return stateCode;
      }
    }

    return '';
  }

  private async getStateLabelFromCode(
    stateCode: string,
    lookup?: GstStateLookup | null,
  ) {
    const normalized = this.normalizeStateCode(stateCode);
    if (!normalized) return '';

    const resolvedLookup = lookup || (await this.getGstStateLookup());
    const name = resolvedLookup.byCode.get(normalized);
    return name ? `${normalized} - ${name}` : normalized;
  }

  private resolveStateCodeFromStateMaster(
    stateCode: unknown,
    stateName: unknown,
    lookup: GstStateLookup,
  ) {
    const normalizedCode = this.normalizeStateCode(stateCode);
    if (normalizedCode) return normalizedCode;

    const normalizedName = this.normalizeStateLabel(stateName);
    if (!normalizedName) return '';

    const exact = lookup.byName.get(normalizedName);
    if (exact) return exact;

    for (const [stateLabel, code] of lookup.byName.entries()) {
      if (
        stateLabel === normalizedName ||
        stateLabel.includes(normalizedName) ||
        normalizedName.includes(stateLabel)
      ) {
        return code;
      }
    }

    return '';
  }

  private normalizeDiscountType(value: unknown): 'NONE' | 'PERCENT' | 'AMOUNT' {
    const normalized = String(value || '')
      .trim()
      .toUpperCase();
    if (normalized === 'PERCENT' || normalized === 'AMOUNT') return normalized;
    return 'NONE';
  }

  private resolveDiscountAmount(
    baseAmount: number,
    discountType: 'NONE' | 'PERCENT' | 'AMOUNT',
    discountValue: number,
  ) {
    if (!Number.isFinite(baseAmount) || baseAmount <= 0) return 0;
    if (!Number.isFinite(discountValue) || discountValue <= 0) return 0;
    if (discountType === 'PERCENT') {
      return Math.min(
        baseAmount,
        (baseAmount * Math.min(100, discountValue)) / 100,
      );
    }
    if (discountType === 'AMOUNT') {
      return Math.min(baseAmount, discountValue);
    }
    return 0;
  }

  private normalizeInvoiceNote(value: unknown): string | null {
    const normalized = String(value || '').trim();
    return normalized || null;
  }

  private normalizeInvoiceAttachments(value: unknown): InvoiceAttachmentMeta[] {
    if (!Array.isArray(value)) return [];
    const normalized = value
      .map((raw) => {
        if (!raw || typeof raw !== 'object') return null;
        const row = raw as Record<string, unknown>;
        const name = String(row.name || '').trim();
        const size = Number(row.size || 0);
        if (!name) return null;
        return {
          name,
          size: Number.isFinite(size) && size >= 0 ? size : 0,
          type: String(row.type || '').trim() || undefined,
          lastModified: Number.isFinite(Number(row.lastModified))
            ? Number(row.lastModified)
            : undefined,
          url: String(row.url || '').trim() || undefined,
          assetId: String(row.assetId || '').trim() || undefined,
        } as InvoiceAttachmentMeta;
      })
      .filter((row): row is InvoiceAttachmentMeta => Boolean(row));

    return normalized.slice(0, 10);
  }

  private normalizeInvoicePoReferences(
    value: unknown,
  ): InvoicePoReferenceMeta[] {
    if (!Array.isArray(value)) return [];
    const normalized = value
      .map((raw) => {
        if (!raw || typeof raw !== 'object') return null;
        const row = raw as Record<string, unknown>;
        const poNumber = String(row.poNumber || '').trim();
        if (!poNumber) return null;
        return {
          poNumber,
          attachments: this.normalizeInvoiceAttachments(row.attachments),
        };
      })
      .filter((row): row is InvoicePoReferenceMeta => Boolean(row));

    return normalized.slice(0, 10);
  }

  private flattenInvoicePoReferenceAttachments(
    references: InvoicePoReferenceMeta[],
  ) {
    return this.normalizeInvoiceAttachments(
      references.flatMap((reference) => reference.attachments || []),
    );
  }

  private resolveInvoicePoReferences(
    value: unknown,
    fallbackPoNumber?: unknown,
    fallbackAttachments: InvoiceAttachmentMeta[] = [],
  ) {
    const normalized = this.normalizeInvoicePoReferences(value);
    if (normalized.length > 0) return normalized;

    const poNumber = String(fallbackPoNumber || '').trim();
    if (!poNumber) return [];
    return [
      {
        poNumber,
        attachments: fallbackAttachments,
      },
    ];
  }

  private serializeInvoiceAttachmentPayload(
    existingPaymentTerms: unknown,
    attachments: InvoiceAttachmentMeta[],
    poReferences: InvoicePoReferenceMeta[] = [],
  ): string | null {
    const trimmedExisting = String(existingPaymentTerms || '').trim();

    if (attachments.length === 0 && poReferences.length === 0) {
      if (!trimmedExisting) return null;
      try {
        const parsed = JSON.parse(trimmedExisting);
        if (
          parsed &&
          typeof parsed === 'object' &&
          (Array.isArray(parsed.invoiceAttachments) ||
            Array.isArray(parsed.poReferences))
        ) {
          const nextPayload = { ...(parsed as Record<string, unknown>) };
          delete (nextPayload as any).invoiceAttachments;
          delete (nextPayload as any).poReferences;
          if (Object.keys(nextPayload).length === 0) return null;
          return JSON.stringify(nextPayload);
        }
        return trimmedExisting;
      } catch {
        return trimmedExisting;
      }
    }

    let payload: Record<string, unknown> = {};
    if (trimmedExisting) {
      try {
        const parsed = JSON.parse(trimmedExisting);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          payload = { ...(parsed as Record<string, unknown>) };
        } else {
          payload = { terms: trimmedExisting };
        }
      } catch {
        payload = { terms: trimmedExisting };
      }
    }

    if (attachments.length > 0) {
      payload.invoiceAttachments = attachments;
    } else {
      delete (payload as any).invoiceAttachments;
    }
    if (poReferences.length > 0) {
      payload.poReferences = poReferences;
    } else {
      delete (payload as any).poReferences;
    }
    if (Object.keys(payload).length === 0) return null;
    return JSON.stringify(payload);
  }

  private async syncInvoiceAttachments(
    tx: Prisma.TransactionClient,
    invoiceId: string,
    attachments: InvoiceAttachmentMeta[],
  ) {
    await tx.invoiceAttachment.deleteMany({ where: { invoiceId } });
    const attachmentsData: { invoiceId: string; assetId: string }[] = [];
    for (const attachment of attachments) {
      if (attachment.assetId) {
        attachmentsData.push({
          invoiceId,
          assetId: attachment.assetId,
        });
      }
    }
    if (attachmentsData.length > 0) {
      await tx.invoiceAttachment.createMany({ data: attachmentsData });
    }
  }

  private parseInvoiceWorkflowMetadata(existingPaymentTerms: unknown) {
    const trimmed =
      typeof existingPaymentTerms === 'string'
        ? existingPaymentTerms.trim()
        : '';
    if (!trimmed) {
      return {
        convertedFromDocumentType: null,
        convertedFromDocumentNumber: null,
        inventoryPostedByDocumentType: null,
      };
    }

    try {
      const parsed = JSON.parse(trimmed);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return {
          convertedFromDocumentType: null,
          convertedFromDocumentNumber: null,
          inventoryPostedByDocumentType: null,
        };
      }

      const payload = parsed as Record<string, unknown>;
      const convertedFromDocumentType =
        typeof payload.convertedFromDocumentType === 'string'
          ? payload.convertedFromDocumentType.trim().toUpperCase() || null
          : null;
      const convertedFromDocumentNumber =
        typeof payload.convertedFromDocumentNumber === 'string'
          ? payload.convertedFromDocumentNumber.trim() || null
          : null;
      const inventoryPostedByDocumentType =
        typeof payload.inventoryPostedByDocumentType === 'string'
          ? payload.inventoryPostedByDocumentType.trim().toUpperCase() || null
          : null;

      return {
        convertedFromDocumentType,
        convertedFromDocumentNumber,
        inventoryPostedByDocumentType,
      };
    } catch {
      return {
        convertedFromDocumentType: null,
        convertedFromDocumentNumber: null,
        inventoryPostedByDocumentType: null,
      };
    }
  }

  private mergeInvoiceWorkflowMetadata(
    existingPaymentTerms: unknown,
    workflowMeta: {
      convertedFromDocumentType?: string | null;
      convertedFromDocumentNumber?: string | null;
      inventoryPostedByDocumentType?: string | null;
    },
  ) {
    const trimmed =
      typeof existingPaymentTerms === 'string'
        ? existingPaymentTerms.trim()
        : '';

    let payload: Record<string, unknown> = {};
    if (trimmed) {
      try {
        const parsed = JSON.parse(trimmed);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          payload = { ...(parsed as Record<string, unknown>) };
        } else {
          payload = { terms: trimmed };
        }
      } catch {
        payload = { terms: trimmed };
      }
    }

    const normalizedConvertedType =
      typeof workflowMeta.convertedFromDocumentType === 'string'
        ? workflowMeta.convertedFromDocumentType.trim().toUpperCase()
        : '';
    const normalizedConvertedNumber =
      typeof workflowMeta.convertedFromDocumentNumber === 'string'
        ? workflowMeta.convertedFromDocumentNumber.trim()
        : '';
    const normalizedInventoryPostedType =
      typeof workflowMeta.inventoryPostedByDocumentType === 'string'
        ? workflowMeta.inventoryPostedByDocumentType.trim().toUpperCase()
        : '';

    if (normalizedConvertedType) {
      payload.convertedFromDocumentType = normalizedConvertedType;
    } else {
      delete payload.convertedFromDocumentType;
    }

    if (normalizedConvertedNumber) {
      payload.convertedFromDocumentNumber = normalizedConvertedNumber;
    } else {
      delete payload.convertedFromDocumentNumber;
    }

    if (normalizedInventoryPostedType) {
      payload.inventoryPostedByDocumentType = normalizedInventoryPostedType;
    } else {
      delete payload.inventoryPostedByDocumentType;
    }

    if (Object.keys(payload).length === 0) return null;
    return JSON.stringify(payload);
  }

  private getEmptyInvoiceComplianceMeta(): InvoiceComplianceMeta {
    return {
      mode: null,
      provider: null,
      irnStatus: null,
      ackDate: null,
      ewayStatus: null,
      ewayBillDate: null,
      ewayBillValidUpto: null,
      notes: null,
      updatedAt: null,
      updatedByUserId: null,
    };
  }

  private parseInvoiceComplianceMetadata(
    existingPaymentTerms: unknown,
  ): InvoiceComplianceMeta {
    const trimmed =
      typeof existingPaymentTerms === 'string'
        ? existingPaymentTerms.trim()
        : '';
    if (!trimmed) return this.getEmptyInvoiceComplianceMeta();

    try {
      const parsed = JSON.parse(trimmed);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return this.getEmptyInvoiceComplianceMeta();
      }

      const rawCompliance =
        parsed &&
        typeof parsed === 'object' &&
        !Array.isArray((parsed as Record<string, unknown>).compliance)
          ? (parsed as Record<string, unknown>).compliance
          : null;
      if (!rawCompliance || typeof rawCompliance !== 'object') {
        return this.getEmptyInvoiceComplianceMeta();
      }

      const payload = rawCompliance as Record<string, unknown>;
      const normalizeStatus = (
        value: unknown,
      ): InvoiceComplianceStatus | null => {
        const normalized = String(value || '')
          .trim()
          .toUpperCase();
        if (
          normalized === 'NOT_GENERATED' ||
          normalized === 'GENERATED' ||
          normalized === 'CANCELLED'
        ) {
          return normalized;
        }
        return null;
      };
      const normalizeMode = (value: unknown): InvoiceComplianceMode | null => {
        const normalized = String(value || '')
          .trim()
          .toUpperCase();
        if (normalized === 'MANUAL' || normalized === 'API') {
          return normalized;
        }
        return null;
      };
      const normalizeText = (value: unknown) => {
        const normalized = String(value || '').trim();
        return normalized || null;
      };
      const normalizeIsoDate = (value: unknown) => {
        const normalized = String(value || '').trim();
        if (!normalized) return null;
        const parsedDate = new Date(normalized);
        if (Number.isNaN(parsedDate.getTime())) return null;
        return parsedDate.toISOString();
      };

      return {
        mode: normalizeMode(payload.mode),
        provider: normalizeText(payload.provider),
        irnStatus: normalizeStatus(payload.irnStatus),
        ackDate: normalizeIsoDate(payload.ackDate),
        ewayStatus: normalizeStatus(payload.ewayStatus),
        ewayBillDate: normalizeIsoDate(payload.ewayBillDate),
        ewayBillValidUpto: normalizeIsoDate(payload.ewayBillValidUpto),
        notes: normalizeText(payload.notes),
        updatedAt: normalizeIsoDate(payload.updatedAt),
        updatedByUserId: normalizeText(payload.updatedByUserId),
      };
    } catch {
      return this.getEmptyInvoiceComplianceMeta();
    }
  }

  private mergeInvoiceComplianceMetadata(
    existingPaymentTerms: unknown,
    complianceMeta: Partial<InvoiceComplianceMeta> | null,
  ) {
    const trimmed =
      typeof existingPaymentTerms === 'string'
        ? existingPaymentTerms.trim()
        : '';

    let payload: Record<string, unknown> = {};
    if (trimmed) {
      try {
        const parsed = JSON.parse(trimmed);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          payload = { ...(parsed as Record<string, unknown>) };
        } else {
          payload = { terms: trimmed };
        }
      } catch {
        payload = { terms: trimmed };
      }
    }

    const nextCompliance = {
      ...this.getEmptyInvoiceComplianceMeta(),
      ...this.parseInvoiceComplianceMetadata(existingPaymentTerms),
      ...(complianceMeta || {}),
    };

    const normalizedCompliance = {
      mode:
        typeof nextCompliance.mode === 'string'
          ? nextCompliance.mode.trim().toUpperCase()
          : '',
      provider:
        typeof nextCompliance.provider === 'string'
          ? nextCompliance.provider.trim().toUpperCase()
          : '',
      irnStatus:
        typeof nextCompliance.irnStatus === 'string'
          ? nextCompliance.irnStatus.trim().toUpperCase()
          : '',
      ackDate:
        typeof nextCompliance.ackDate === 'string'
          ? nextCompliance.ackDate.trim()
          : '',
      ewayStatus:
        typeof nextCompliance.ewayStatus === 'string'
          ? nextCompliance.ewayStatus.trim().toUpperCase()
          : '',
      ewayBillDate:
        typeof nextCompliance.ewayBillDate === 'string'
          ? nextCompliance.ewayBillDate.trim()
          : '',
      ewayBillValidUpto:
        typeof nextCompliance.ewayBillValidUpto === 'string'
          ? nextCompliance.ewayBillValidUpto.trim()
          : '',
      notes:
        typeof nextCompliance.notes === 'string'
          ? nextCompliance.notes.trim()
          : '',
      updatedAt:
        typeof nextCompliance.updatedAt === 'string'
          ? nextCompliance.updatedAt.trim()
          : '',
      updatedByUserId:
        typeof nextCompliance.updatedByUserId === 'string'
          ? nextCompliance.updatedByUserId.trim()
          : '',
    };

    const shouldPersistCompliance =
      Object.values(normalizedCompliance).some(Boolean);
    if (shouldPersistCompliance) {
      payload.compliance = normalizedCompliance;
    } else {
      delete payload.compliance;
    }

    if (Object.keys(payload).length === 0) return null;
    return JSON.stringify(payload);
  }

  private normalizeInvoiceComplianceStatus(
    value: unknown,
    fallbackWhenReferenceExists = false,
  ): InvoiceComplianceStatus | null {
    const normalized = String(value || '')
      .trim()
      .toUpperCase();
    if (
      normalized === 'NOT_GENERATED' ||
      normalized === 'GENERATED' ||
      normalized === 'CANCELLED'
    ) {
      return normalized;
    }
    if (fallbackWhenReferenceExists) return 'GENERATED';
    return null;
  }

  private normalizeInvoiceComplianceProvider(value: unknown): string | null {
    const normalized = String(value || '')
      .trim()
      .toUpperCase();
    if (!normalized) return null;
    if (['NIC', 'GSP', 'CUSTOM'].includes(normalized)) return normalized;
    return normalized.slice(0, 40);
  }

  private normalizeInvoiceComplianceDate(value: unknown): string | null {
    const normalized = String(value || '').trim();
    if (!normalized) return null;
    const parsed = new Date(normalized);
    if (Number.isNaN(parsed.getTime())) {
      throw new BadRequestException('Invalid compliance date value.');
    }
    return parsed.toISOString();
  }

  private normalizeInvoiceComplianceText(
    value: unknown,
    limit = 255,
  ): string | null {
    const normalized = String(value || '').trim();
    if (!normalized) return null;
    return normalized.slice(0, limit);
  }

  private hasActiveInvoiceIrn(invoice: {
    irn?: unknown;
    ackNo?: unknown;
    paymentTerms?: unknown;
  }) {
    const complianceMeta = this.parseInvoiceComplianceMetadata(
      invoice?.paymentTerms,
    );
    if (complianceMeta.irnStatus === 'CANCELLED') return false;
    return Boolean(invoice?.irn || invoice?.ackNo);
  }

  private hasActiveInvoiceEwayBill(invoice: {
    ewayBillNo?: unknown;
    paymentTerms?: unknown;
  }) {
    const complianceMeta = this.parseInvoiceComplianceMetadata(
      invoice?.paymentTerms,
    );
    if (complianceMeta.ewayStatus === 'CANCELLED') return false;
    return Boolean(invoice?.ewayBillNo);
  }

  private parseStoredInvoiceAttachments(
    existingPaymentTerms: unknown,
  ): InvoiceAttachmentMeta[] {
    const trimmed = String(existingPaymentTerms || '').trim();
    if (!trimmed) return [];
    try {
      const parsed = JSON.parse(trimmed);
      if (
        parsed &&
        typeof parsed === 'object' &&
        Array.isArray((parsed as Record<string, unknown>).invoiceAttachments)
      ) {
        return this.normalizeInvoiceAttachments(
          (parsed as Record<string, unknown>).invoiceAttachments,
        );
      }
      return [];
    } catch {
      return [];
    }
  }

  private parseStoredInvoicePoReferences(
    existingPaymentTerms: unknown,
    fallbackPoNumber?: unknown,
    fallbackAttachments: InvoiceAttachmentMeta[] = [],
  ): InvoicePoReferenceMeta[] {
    const trimmed = String(existingPaymentTerms || '').trim();
    if (trimmed) {
      try {
        const parsed = JSON.parse(trimmed);
        if (
          parsed &&
          typeof parsed === 'object' &&
          Array.isArray((parsed as Record<string, unknown>).poReferences)
        ) {
          return this.normalizeInvoicePoReferences(
            (parsed as Record<string, unknown>).poReferences,
          );
        }
      } catch {
        // Legacy plain-text payment terms do not carry PO references.
      }
    }

    const poNumber = String(fallbackPoNumber || '').trim();
    if (!poNumber) return [];
    return [
      {
        poNumber,
        attachments: fallbackAttachments,
      },
    ];
  }

  private resolveGeneratedInvoiceName(
    invoiceNumber: string,
    originalname?: string,
  ) {
    const original = String(originalname || '').trim();
    if (original.toLowerCase().endsWith('.pdf')) return original;
    const safeNumber =
      String(invoiceNumber || '')
        .trim()
        .replace(/[^a-zA-Z0-9_-]+/g, '-') || 'invoice';
    return `${safeNumber}.pdf`;
  }

  async uploadInvoiceAttachments(
    tenantId: string,
    files: Array<{
      originalname?: string;
      size?: number;
      mimetype?: string;
      buffer?: Buffer;
    }>,
  ) {
    const safeTenantId =
      String(tenantId || '').replace(/[^a-zA-Z0-9_-]/g, '') || 'common';
    const uploadableFiles = (Array.isArray(files) ? files : []).filter((file) =>
      Boolean(file?.buffer?.length),
    );
    const { Readable } = require('stream');
    const normalizedFiles = await Promise.all(
      uploadableFiles.map(async (file) => {
        const uploadedAsset = await this.storageService.upload({
          tenantId: safeTenantId,
          product: 'VMBILLX',
          category: 'INVOICE_ATTACHMENT',
          stream: Readable.from(file.buffer as Buffer),
          originalFilename: file.originalname || 'attachment',
          mimeType: file.mimetype || 'application/octet-stream',
          sizeBytes: file.size,
        });
        const presignedUrl = await this.storageService.getPresignedUrl({
          tenantId: safeTenantId,
          product: 'VMBILLX',
          assetId: uploadedAsset.id,
          purpose: 'VIEW',
          expiresInSeconds: 3600,
        });
        return {
          name: String(file.originalname || '').trim() || 'attachment',
          size: Number(file.size || uploadedAsset.sizeBytes || 0),
          type: String(file.mimetype || '').trim() || undefined,
          url: presignedUrl,
          assetId: uploadedAsset.id,
          lastModified: Date.now(),
        };
      }),
    );

    return {
      files: normalizedFiles,
    };
  }

  async uploadGeneratedInvoiceFile(
    tenantId: string,
    invoiceId: string,
    file: {
      originalname?: string;
      size?: number;
      mimetype?: string;
      buffer?: Buffer;
    },
    actor?: { id?: string },
  ) {
    if (!file?.buffer?.length) {
      throw new BadRequestException('Generated invoice PDF is empty.');
    }

    const invoice = await this.prisma.invoice.findFirst({
      where: { id: invoiceId, tenantId },
      select: {
        id: true,
        number: true,
        paymentTerms: true,
      },
    });

    if (!invoice) {
      throw new NotFoundException('Invoice not found');
    }

    const { Readable } = require('stream');
    const safeTenantId =
      String(tenantId || '').replace(/[^a-zA-Z0-9_-]/g, '') || 'common';
    const uploadedAsset = await this.storageService.upload({
      tenantId: safeTenantId,
      product: 'VMBILLX',
      category: 'INVOICE_GENERATED',
      stream: Readable.from(file.buffer as Buffer),
      originalFilename: file.originalname || 'invoice.pdf',
      mimeType: file.mimetype || 'application/pdf',
      sizeBytes: file.size,
    });
    const presignedUrl = await this.storageService.getPresignedUrl({
      tenantId: safeTenantId,
      product: 'VMBILLX',
      assetId: uploadedAsset.id,
      purpose: 'VIEW',
      expiresInSeconds: 3600,
    });

    const generatedAttachment: InvoiceAttachmentMeta = {
      name: this.resolveGeneratedInvoiceName(invoice.number, file.originalname),
      size: Number(file.size || uploadedAsset.sizeBytes || 0),
      type: 'application/pdf',
      lastModified: Date.now(),
      url: presignedUrl,
      assetId: uploadedAsset.id,
    };
    const existingAttachments = this.parseStoredInvoiceAttachments(
      invoice.paymentTerms,
    );
    const existingPoReferences = this.parseStoredInvoicePoReferences(
      invoice.paymentTerms,
    );
    const nextAttachments = [generatedAttachment, ...existingAttachments].slice(
      0,
      10,
    );
    const paymentTerms = this.serializeInvoiceAttachmentPayload(
      invoice.paymentTerms,
      nextAttachments,
      existingPoReferences,
    );

    const updateResult = await this.prisma.invoice.updateMany({
      where: { id: invoice.id, tenantId },
      data: {
        paymentTerms,
      },
    });

    if (updateResult.count === 0) {
      throw new NotFoundException('Invoice not found or unauthorized');
    }

    return {
      invoiceId: invoice.id,
      file: generatedAttachment,
      actorUserId: actor?.id || null,
    };
  }

  async updateManualCompliance(
    tenantId: string,
    invoiceId: string,
    data: any,
    actor?: { id?: string },
  ) {
    const invoice = await this.prisma.invoice.findFirst({
      where: { id: invoiceId, tenantId },
      select: {
        id: true,
        number: true,
        documentType: true,
        status: true,
        irn: true,
        ackNo: true,
        ewayBillNo: true,
        paymentTerms: true,
      },
    });

    if (!invoice) {
      throw new NotFoundException('Invoice not found');
    }

    if (String(invoice.status || '').toUpperCase() === 'CANCELLED') {
      throw new BadRequestException(
        'Compliance references cannot be updated on cancelled documents.',
      );
    }

    const documentType = String(invoice.documentType || 'INV')
      .trim()
      .toUpperCase();
    const canManageIrn = documentType === 'INV';
    const canManageEwayBill = documentType === 'INV' || documentType === 'DN';

    if (!canManageIrn && !canManageEwayBill) {
      throw new BadRequestException(
        'Manual compliance capture is available only for invoices and delivery challans.',
      );
    }

    const existingComplianceMeta = this.parseInvoiceComplianceMetadata(
      invoice.paymentTerms,
    );
    const rawIrn = canManageIrn
      ? this.normalizeInvoiceComplianceText(data?.irn, 128)
      : null;
    const rawAckNo = canManageIrn
      ? this.normalizeInvoiceComplianceText(data?.ackNo, 128)
      : null;
    const rawEwayBillNo = canManageEwayBill
      ? this.normalizeInvoiceComplianceText(data?.ewayBillNo, 128)
      : null;

    const nextComplianceMeta: Partial<InvoiceComplianceMeta> = {
      mode: 'MANUAL',
      provider: this.normalizeInvoiceComplianceProvider(
        data?.provider ?? existingComplianceMeta.provider ?? 'NIC',
      ),
      irnStatus: canManageIrn
        ? this.normalizeInvoiceComplianceStatus(
            data?.irnStatus,
            Boolean(rawIrn || rawAckNo),
          )
        : null,
      ackDate: canManageIrn
        ? this.normalizeInvoiceComplianceDate(data?.ackDate)
        : null,
      ewayStatus: canManageEwayBill
        ? this.normalizeInvoiceComplianceStatus(
            data?.ewayStatus,
            Boolean(rawEwayBillNo),
          )
        : null,
      ewayBillDate: canManageEwayBill
        ? this.normalizeInvoiceComplianceDate(data?.ewayBillDate)
        : null,
      ewayBillValidUpto: canManageEwayBill
        ? this.normalizeInvoiceComplianceDate(data?.ewayBillValidUpto)
        : null,
      notes: this.normalizeInvoiceComplianceText(data?.notes, 1000),
      updatedAt: new Date().toISOString(),
      updatedByUserId: actor?.id || null,
    };

    if (
      canManageIrn &&
      nextComplianceMeta.irnStatus === 'GENERATED' &&
      !rawIrn
    ) {
      throw new BadRequestException(
        'IRN is required when IRN status is generated.',
      );
    }

    if (
      canManageEwayBill &&
      nextComplianceMeta.ewayStatus === 'GENERATED' &&
      !rawEwayBillNo
    ) {
      throw new BadRequestException(
        'E-Way Bill number is required when E-Way Bill status is generated.',
      );
    }

    const irn =
      nextComplianceMeta.irnStatus === 'GENERATED' ||
      nextComplianceMeta.irnStatus === 'CANCELLED'
        ? rawIrn
        : null;
    const ackNo =
      nextComplianceMeta.irnStatus === 'GENERATED' ||
      nextComplianceMeta.irnStatus === 'CANCELLED'
        ? rawAckNo
        : null;
    const ewayBillNo =
      nextComplianceMeta.ewayStatus === 'GENERATED' ||
      nextComplianceMeta.ewayStatus === 'CANCELLED'
        ? rawEwayBillNo
        : null;

    if (!canManageIrn) {
      nextComplianceMeta.irnStatus = null;
      nextComplianceMeta.ackDate = null;
    } else if (nextComplianceMeta.irnStatus === 'NOT_GENERATED') {
      nextComplianceMeta.ackDate = null;
    }
    if (!canManageEwayBill) {
      nextComplianceMeta.ewayStatus = null;
      nextComplianceMeta.ewayBillDate = null;
      nextComplianceMeta.ewayBillValidUpto = null;
    } else if (nextComplianceMeta.ewayStatus === 'NOT_GENERATED') {
      nextComplianceMeta.ewayBillDate = null;
      nextComplianceMeta.ewayBillValidUpto = null;
    }

    const compliancePayload = this.mergeInvoiceComplianceMetadata(
      invoice.paymentTerms,
      nextComplianceMeta,
    );
    const updateResult = await this.prisma.invoice.updateMany({
      where: { id: invoice.id, tenantId },
      data: {
        irn,
        ackNo,
        ewayBillNo,
        paymentTerms: compliancePayload,
      },
    });

    if (updateResult.count === 0) {
      throw new NotFoundException('Invoice not found or unauthorized');
    }

    const updated = (await this.prisma.invoice.findFirst({
      where: { id: invoice.id, tenantId },
      select: {
        id: true,
        number: true,
        documentType: true,
        irn: true,
        ackNo: true,
        ewayBillNo: true,
        paymentTerms: true,
      },
    }))!;

    await this.auditService.log({
      tenantId,
      userId: actor?.id,
      action: 'UPDATE',
      entity: 'Invoice',
      entityId: invoice.id,
      details: {
        scope: 'MANUAL_COMPLIANCE',
        invoiceNumber: invoice.number,
        documentType,
        previous: {
          irn: invoice.irn,
          ackNo: invoice.ackNo,
          ewayBillNo: invoice.ewayBillNo,
          compliance: existingComplianceMeta,
        },
        next: {
          irn: updated.irn,
          ackNo: updated.ackNo,
          ewayBillNo: updated.ewayBillNo,
          compliance: this.parseInvoiceComplianceMetadata(updated.paymentTerms),
        },
        updatedAt: new Date().toISOString(),
      },
    });

    return {
      ...updated,
      compliance: this.parseInvoiceComplianceMetadata(updated.paymentTerms),
    };
  }

  private isUuid(id: any) {
    return (
      typeof id === 'string' &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
        id,
      )
    );
  }

  private getLineTaxableAmount(line: {
    total: unknown;
    cgst: unknown;
    sgst: unknown;
    igst: unknown;
  }) {
    const round = (value: number) =>
      Math.round((value + Number.EPSILON) * 100) / 100;
    const lineTotal = Number(line.total || 0);
    const lineTax =
      Number(line.cgst || 0) + Number(line.sgst || 0) + Number(line.igst || 0);
    return round(Math.max(0, lineTotal - lineTax));
  }

  private normalizeInventoryCostingMethod(
    value: unknown,
  ): InventoryCostingMethod {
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

  private isLayerBasedCostingMethod(method: InventoryCostingMethod) {
    return method === 'FIFO' || method === 'FEFO' || method === 'BATCH_LOT';
  }

  private normalizeUnitCost(value: unknown): number | null {
    const parsed = Number(value);
    if (!Number.isFinite(parsed) || parsed < 0) return null;
    return parsed;
  }

  private roundMoney(value: number) {
    if (!Number.isFinite(value)) return 0;
    return Math.round((value + Number.EPSILON) * 100) / 100;
  }

  private getTenantBusinessConfig(raw: unknown) {
    return raw && typeof raw === 'object'
      ? (raw as Record<string, unknown>)
      : {};
  }

  private isNegativeStockAllowed(rawBusinessConfig: unknown) {
    const businessConfig = this.getTenantBusinessConfig(rawBusinessConfig);
    return Boolean(businessConfig.allowNegativeStock);
  }

  private isDecimalQuantityAllowed(rawBusinessConfig: unknown) {
    const businessConfig = this.getTenantBusinessConfig(rawBusinessConfig);
    if (businessConfig.allowDecimalQty === undefined) return true;
    return Boolean(businessConfig.allowDecimalQty);
  }

  private isFractionalQuantity(value: unknown) {
    const quantity = Number(value);
    if (!Number.isFinite(quantity)) return false;
    return Math.abs(quantity - Math.trunc(quantity)) > 0.00001;
  }

  private normalizeStockOverridePayload(raw: unknown) {
    const payload =
      raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
    return {
      allowNegative:
        Boolean(payload.allowNegative) ||
        Boolean(payload.enabled) ||
        Boolean(payload.allowNegativeStock),
      reason: typeof payload.reason === 'string' ? payload.reason.trim() : '',
    };
  }

  private isStockOverrideActorAllowed(role: unknown) {
    const normalizedRole = String(role || '')
      .trim()
      .toUpperCase();
    return normalizedRole === 'ADMIN' || normalizedRole === 'SUPER_ADMIN';
  }

  private buildStockRequirementMap(
    lines: Array<{ itemId: string | null; quantity: unknown }>,
  ) {
    const requirements = new Map<string, number>();

    for (const line of lines) {
      if (!line?.itemId) continue;
      const quantity = this.roundMoney(Math.max(0, Number(line.quantity || 0)));
      if (quantity <= 0) continue;

      const existing = requirements.get(line.itemId) || 0;
      requirements.set(line.itemId, this.roundMoney(existing + quantity));
    }

    return requirements;
  }

  private async validateStockBeforeDeduction(
    tx: any,
    params: {
      tenantId: string;
      requirements: Map<string, number>;
      allowNegativeStock: boolean;
      stockOverride: { allowNegative: boolean; reason: string };
      actor?: { id?: string; role?: string };
    },
  ): Promise<{
    useOverride: boolean;
    overrideReason: string | null;
    shortages: StockShortage[];
  }> {
    const { tenantId, requirements, allowNegativeStock, stockOverride, actor } =
      params;
    if (requirements.size === 0) {
      return {
        useOverride: false,
        overrideReason: null,
        shortages: [],
      };
    }

    const itemIds = Array.from(requirements.keys());
    const items = await tx.item.findMany({
      where: { tenantId, id: { in: itemIds } },
      select: {
        id: true,
        name: true,
        stock: true,
        unit: true,
      },
    });

    const itemMap = new Map<
      string,
      { name: string; unit: string | null; stock: number }
    >();
    items.forEach((item: any) => {
      itemMap.set(item.id, {
        name: String(item.name || ''),
        unit: item.unit ? String(item.unit) : null,
        stock: this.roundMoney(Number(item.stock || 0)),
      });
    });

    const missingItems = itemIds.filter((itemId) => !itemMap.has(itemId));
    if (missingItems.length > 0) {
      throw new BadRequestException({
        code: 'ITEM_NOT_FOUND',
        message: 'One or more products in this bill are no longer available',
        itemIds: missingItems,
      });
    }

    const shortages: StockShortage[] = [];
    for (const [itemId, requiredQty] of requirements.entries()) {
      const item = itemMap.get(itemId);
      if (!item) continue;
      const availableQty = this.roundMoney(item.stock);
      if (availableQty + 0.00001 >= requiredQty) continue;

      const shortageQty = this.roundMoney(requiredQty - availableQty);
      shortages.push({
        itemId,
        itemName: item.name,
        unit: item.unit || null,
        requiredQty: this.roundMoney(requiredQty),
        availableQty,
        shortageQty,
        projectedStock: this.roundMoney(availableQty - requiredQty),
      });
    }

    if (shortages.length === 0) {
      return {
        useOverride: false,
        overrideReason: null,
        shortages: [],
      };
    }

    const canActorOverride =
      allowNegativeStock && this.isStockOverrideActorAllowed(actor?.role);

    if (!allowNegativeStock) {
      throw new BadRequestException({
        code: 'INSUFFICIENT_STOCK',
        message:
          'Insufficient stock for one or more items. Negative stock is blocked in inventory settings.',
        shortages,
        canOverride: false,
      });
    }

    if (!canActorOverride) {
      throw new BadRequestException({
        code: 'INSUFFICIENT_STOCK',
        message:
          'Insufficient stock for one or more items. Only tenant admin can override negative stock.',
        shortages,
        canOverride: false,
        requiresAdmin: true,
      });
    }

    if (!stockOverride.allowNegative) {
      throw new BadRequestException({
        code: 'INSUFFICIENT_STOCK',
        message:
          'Insufficient stock for one or more items. Enable admin override to continue with negative stock.',
        shortages,
        canOverride: true,
        requiresReason: true,
      });
    }

    if (!stockOverride.reason) {
      throw new BadRequestException({
        code: 'STOCK_OVERRIDE_REASON_REQUIRED',
        message: 'Override reason is required when allowing negative stock.',
        shortages,
        canOverride: true,
        requiresReason: true,
      });
    }

    return {
      useOverride: true,
      overrideReason: stockOverride.reason,
      shortages,
    };
  }

  private async deductStockForRequirements(
    tx: any,
    tenantId: string,
    requirements: Map<string, number>,
    options?: { allowNegative?: boolean },
  ) {
    for (const [itemId, quantity] of requirements.entries()) {
      if (quantity <= 0) continue;

      const updated = await tx.item.updateMany({
        where: options?.allowNegative
          ? { id: itemId, tenantId }
          : {
              id: itemId,
              tenantId,
              stock: { gte: quantity },
            },
        data: {
          stock: {
            decrement: quantity,
          },
        },
      });

      if (updated.count === 0) {
        throw new BadRequestException({
          code: 'INSUFFICIENT_STOCK',
          message: 'Stock changed during save. Refresh and try again.',
          itemId,
        });
      }
    }
  }

  private async logNegativeStockOverride(
    tx: any,
    params: {
      tenantId: string;
      actor?: { id?: string; role?: string };
      invoiceId: string;
      invoiceNumber: string;
      reason: string;
      shortages: StockShortage[];
      source:
        | 'INVOICE_CREATE'
        | 'DELIVERY_CHALLAN_CREATE'
        | 'QUOTATION_CONVERT'
        | 'INVOICE_UPDATE';
    },
  ) {
    await tx.auditLog.create({
      data: {
        userId: params.actor?.id || null,
        action: 'NEGATIVE_STOCK_OVERRIDE',
        entity: 'Invoice',
        entityId: params.invoiceId,
        details: {
          tenantId: params.tenantId,
          invoiceNumber: params.invoiceNumber,
          source: params.source,
          reason: params.reason,
          actorRole: params.actor?.role || null,
          shortages: params.shortages,
          appliedAt: new Date().toISOString(),
        } as unknown as Prisma.InputJsonValue,
      },
    });
  }

  private async getLatestPurchaseUnitCostMap(
    tenantId: string,
    itemIds: string[],
    tx: any = this.prisma,
  ) {
    const uniqueItemIds = [...new Set(itemIds.filter(Boolean))];
    if (uniqueItemIds.length === 0) return new Map<string, number>();

    const purchaseItems = await tx.purchaseItem.findMany({
      where: {
        itemId: { in: uniqueItemIds },
        purchase: {
          tenantId,
          status: { not: 'DRAFT' },
        },
      },
      select: {
        itemId: true,
        unitPrice: true,
        purchase: { select: { date: true } },
      },
      orderBy: [{ purchase: { date: 'desc' } }],
    });

    const latestCostByItemId = new Map<string, number>();
    purchaseItems.forEach((row) => {
      if (!row.itemId || latestCostByItemId.has(row.itemId)) return;
      latestCostByItemId.set(row.itemId, Number(row.unitPrice || 0));
    });
    return latestCostByItemId;
  }

  private async getInventoryCostContext(
    tenantId: string,
    itemIds: string[],
    tx: any = this.prisma,
  ): Promise<InventoryCostContext> {
    const uniqueItemIds = [...new Set(itemIds.filter(Boolean))];
    const itemRows =
      uniqueItemIds.length > 0
        ? await tx.item.findMany({
            where: { tenantId, id: { in: uniqueItemIds } },
            select: {
              id: true,
              averageCost: true,
              standardCost: true,
            },
          })
        : [];
    const stockLayers =
      uniqueItemIds.length > 0
        ? await tx.stockLayer.findMany({
            where: {
              tenantId,
              itemId: { in: uniqueItemIds },
              remainingQty: { gt: 0 },
            },
            select: {
              id: true,
              itemId: true,
              remainingQty: true,
              unitCost: true,
              receivedAt: true,
              expiryDate: true,
              batchNo: true,
              lotNo: true,
            },
          })
        : [];
    const [tenant, latestCostByItemId] = await Promise.all([
      tx.tenant.findUnique({
        where: { id: tenantId },
        select: { businessConfig: true },
      }),
      this.getLatestPurchaseUnitCostMap(tenantId, uniqueItemIds, tx),
    ]);

    const businessConfig =
      tenant?.businessConfig && typeof tenant.businessConfig === 'object'
        ? (tenant.businessConfig as Record<string, unknown>)
        : {};
    const method = this.normalizeInventoryCostingMethod(
      businessConfig.inventoryCostingMethod,
    );
    const itemCostById = new Map<
      string,
      { averageCost: number | null; standardCost: number | null }
    >();
    itemRows.forEach((item) => {
      itemCostById.set(item.id, {
        averageCost: this.normalizeUnitCost(item.averageCost),
        standardCost: this.normalizeUnitCost(item.standardCost),
      });
    });
    const stockLayersByItem = new Map<string, StockLayerSnapshot[]>();
    stockLayers.forEach((layer) => {
      const normalizedLayer: StockLayerSnapshot = {
        id: layer.id,
        remainingQty: this.roundMoney(Number(layer.remainingQty || 0)),
        unitCost: this.roundMoney(Number(layer.unitCost || 0)),
        receivedAt: layer.receivedAt,
        expiryDate: layer.expiryDate,
        batchNo: layer.batchNo,
        lotNo: layer.lotNo,
      };
      const current = stockLayersByItem.get(layer.itemId) || [];
      current.push(normalizedLayer);
      stockLayersByItem.set(layer.itemId, current);
    });

    return {
      method,
      itemCostById,
      latestCostByItemId,
      stockLayersByItem,
    };
  }

  private resolveFallbackUnitCostForItem(
    itemId: string,
    context: InventoryCostContext,
    preferStandard = false,
  ): number | null {
    const itemCost = context.itemCostById.get(itemId);
    const averageCost = itemCost?.averageCost ?? null;
    const standardCost = itemCost?.standardCost ?? null;
    const latestCost = this.normalizeUnitCost(
      context.latestCostByItemId.get(itemId),
    );

    if (preferStandard) {
      if (standardCost !== null) return standardCost;
      if (averageCost !== null) return averageCost;
      if (latestCost !== null) return latestCost;
      return null;
    }

    if (averageCost !== null) return averageCost;
    if (standardCost !== null) return standardCost;
    if (latestCost !== null) return latestCost;
    return null;
  }

  private resolveUnitCostForItem(
    itemId: string,
    context: InventoryCostContext,
  ): { unitCost: number; hasResolvedCost: boolean } {
    if (context.method === 'STANDARD_COST') {
      const standardPreferred = this.resolveFallbackUnitCostForItem(
        itemId,
        context,
        true,
      );
      if (standardPreferred !== null) {
        return { unitCost: standardPreferred, hasResolvedCost: true };
      }
    }

    const movingPreferred = this.resolveFallbackUnitCostForItem(
      itemId,
      context,
    );
    if (movingPreferred !== null) {
      return { unitCost: movingPreferred, hasResolvedCost: true };
    }

    return { unitCost: 0, hasResolvedCost: false };
  }

  private resolveLayerBasedCostForItem(
    itemId: string,
    quantity: number,
    context: InventoryCostContext,
    options?: { batchNo?: string | null; lotNo?: string | null },
  ): {
    unitCost: number;
    costTotal: number;
    hasResolvedCost: boolean;
    layerConsumptions: LayerConsumption[];
  } {
    const safeQuantity = Number.isFinite(quantity) ? Math.max(0, quantity) : 0;
    if (safeQuantity <= 0) {
      return {
        unitCost: 0,
        costTotal: 0,
        hasResolvedCost: false,
        layerConsumptions: [],
      };
    }

    const layers = context.stockLayersByItem.get(itemId) || [];
    const preferredBatchNo = String(options?.batchNo || '')
      .trim()
      .toLowerCase();
    const preferredLotNo = String(options?.lotNo || '')
      .trim()
      .toLowerCase();
    const sortedLayers = [...layers].sort((a, b) => {
      if (context.method === 'FEFO') {
        const aExpiry = a.expiryDate
          ? a.expiryDate.getTime()
          : Number.MAX_SAFE_INTEGER;
        const bExpiry = b.expiryDate
          ? b.expiryDate.getTime()
          : Number.MAX_SAFE_INTEGER;
        if (aExpiry !== bExpiry) return aExpiry - bExpiry;
        return a.receivedAt.getTime() - b.receivedAt.getTime();
      }

      if (
        context.method === 'BATCH_LOT' &&
        (preferredBatchNo || preferredLotNo)
      ) {
        const aBatchMatch =
          preferredBatchNo &&
          String(a.batchNo || '')
            .trim()
            .toLowerCase() === preferredBatchNo;
        const bBatchMatch =
          preferredBatchNo &&
          String(b.batchNo || '')
            .trim()
            .toLowerCase() === preferredBatchNo;
        if (aBatchMatch !== bBatchMatch) return aBatchMatch ? -1 : 1;

        const aLotMatch =
          preferredLotNo &&
          String(a.lotNo || '')
            .trim()
            .toLowerCase() === preferredLotNo;
        const bLotMatch =
          preferredLotNo &&
          String(b.lotNo || '')
            .trim()
            .toLowerCase() === preferredLotNo;
        if (aLotMatch !== bLotMatch) return aLotMatch ? -1 : 1;
      }

      return a.receivedAt.getTime() - b.receivedAt.getTime();
    });

    let remainingQty = this.roundMoney(safeQuantity);
    let resolvedCost = 0;
    const layerConsumptions: LayerConsumption[] = [];

    for (const layer of sortedLayers) {
      if (remainingQty <= 0) break;
      const availableQty = this.roundMoney(
        Math.max(0, Number(layer.remainingQty || 0)),
      );
      if (availableQty <= 0) continue;

      const consumedQty = this.roundMoney(Math.min(availableQty, remainingQty));
      if (consumedQty <= 0) continue;

      layer.remainingQty = this.roundMoney(availableQty - consumedQty);
      remainingQty = this.roundMoney(remainingQty - consumedQty);
      resolvedCost +=
        consumedQty * this.roundMoney(Number(layer.unitCost || 0));
      layerConsumptions.push({
        layerId: layer.id,
        quantity: consumedQty,
      });
    }

    if (remainingQty > 0) {
      const fallbackUnitCost = this.resolveFallbackUnitCostForItem(
        itemId,
        context,
      );
      if (fallbackUnitCost !== null) {
        resolvedCost += remainingQty * fallbackUnitCost;
        remainingQty = 0;
      }
    }

    const costTotal = this.roundMoney(Math.max(0, resolvedCost));
    const hasResolvedCost = remainingQty <= 0;

    return {
      unitCost:
        safeQuantity > 0 ? this.roundMoney(costTotal / safeQuantity) : 0,
      costTotal,
      hasResolvedCost,
      layerConsumptions,
    };
  }

  private resolveLineCost(
    itemId: string,
    quantity: number,
    context: InventoryCostContext,
    options?: { batchNo?: string | null; lotNo?: string | null },
  ): {
    unitCost: number;
    costTotal: number;
    hasResolvedCost: boolean;
    layerConsumptions: LayerConsumption[];
  } {
    const safeQuantity = Number.isFinite(quantity) ? Math.max(0, quantity) : 0;

    if (this.isLayerBasedCostingMethod(context.method)) {
      return this.resolveLayerBasedCostForItem(
        itemId,
        safeQuantity,
        context,
        options,
      );
    }

    const resolvedUnitCost = this.resolveUnitCostForItem(itemId, context);
    const unitCost = resolvedUnitCost.hasResolvedCost
      ? this.roundMoney(resolvedUnitCost.unitCost)
      : 0;
    const costTotal =
      resolvedUnitCost.hasResolvedCost && safeQuantity > 0
        ? this.roundMoney(unitCost * safeQuantity)
        : 0;

    return {
      unitCost,
      costTotal,
      hasResolvedCost: resolvedUnitCost.hasResolvedCost,
      layerConsumptions: [],
    };
  }

  private buildProfitSnapshotFromLines(
    subtotal: number,
    lines: Array<{
      lineRevenue: number;
      lineCost: number;
      hasResolvedCost: boolean;
    }>,
  ) {
    const round = (value: number) =>
      Math.round((value + Number.EPSILON) * 100) / 100;
    const safeSubtotal = round(Math.max(0, Number(subtotal || 0)));
    const costTotal = round(
      lines.reduce(
        (sum, line) => sum + Math.max(0, Number(line.lineCost || 0)),
        0,
      ),
    );
    const knownCostRevenue = round(
      lines.reduce((sum, line) => {
        if (!line.hasResolvedCost) return sum;
        return sum + Math.max(0, Number(line.lineRevenue || 0));
      }, 0),
    );
    const profitAmount = round(safeSubtotal - costTotal);
    const profitMarginPercent =
      safeSubtotal > 0 ? round((profitAmount / safeSubtotal) * 100) : 0;
    const profitCostCoveragePercent =
      safeSubtotal > 0
        ? round(
            Math.min(100, Math.max(0, (knownCostRevenue / safeSubtotal) * 100)),
          )
        : 100;

    return {
      costTotal,
      profitAmount,
      profitMarginPercent,
      profitCostCoveragePercent,
      profitIsEstimated: profitCostCoveragePercent < 100,
    };
  }

  private resolveSupplierStateCode(
    tenant: {
      gstin?: string | null;
      stateCode?: string | null;
      state?: string | null;
    },
    lookup: GstStateLookup,
  ) {
    const gstinCode = this.extractStateCodeFromGstin(tenant.gstin);
    if (gstinCode) return gstinCode;
    return this.resolveStateCodeFromStateMaster(
      tenant.stateCode,
      tenant.state,
      lookup,
    );
  }

  private buildInvoiceShareText(
    invoice: {
      number: string;
      date: Date;
      grandTotal: any;
      balanceDue: any;
      paymentStatus: string;
    },
    tenantName: string,
    customMessage?: string,
  ) {
    const amount = Number(invoice.grandTotal || 0);
    const due = Number(invoice.balanceDue || 0);
    const parts = [
      customMessage?.trim() || '',
      `${tenantName}: Invoice ${invoice.number}`,
      `Date: ${new Date(invoice.date).toLocaleDateString('en-IN')}`,
      `Total: INR ${this.formatMoney(amount)}`,
      `Due: INR ${this.formatMoney(due)}`,
      `Status: ${invoice.paymentStatus || 'UNPAID'}`,
    ].filter(Boolean);
    return parts.join('\n');
  }

  private async postJson(
    url: string,
    payload: unknown,
    headers?: Record<string, string>,
  ) {
    const timeoutMs = Number(
      process.env.NOTIFICATIONS_REQUEST_TIMEOUT_MS || 10000,
    );
    try {
      const res = await safeFetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(headers || {}),
        },
        body: JSON.stringify(payload),
        timeout: timeoutMs,
      });
      if (!res.ok) {
        const text = await res.text().catch(() => '');
        throw new Error(
          `HTTP ${res.status}${text ? `: ${text.slice(0, 250)}` : ''}`,
        );
      }
    } catch (error) {
      throw new Error(`Request failed: ${(error as Error).message}`);
    }
  }

  private async sendInvoiceEmail(
    recipientEmail: string,
    config: {
      emailMode: string;
      emailFromName: string | null;
      emailFromAddress: string | null;
      emailReplyTo: string | null;
      emailSubjectPrefix: string | null;
      emailWebhookUrl: string | null;
      emailApiKey: string | null;
    },
    payload: {
      tenantId: string;
      tenantName: string;
      invoiceId: string;
      invoiceNumber: string;
      message: string;
    },
  ) {
    if (config.emailMode === 'WEBHOOK') {
      if (!config.emailWebhookUrl) {
        throw new BadRequestException(
          'Tenant email webhook URL is not configured',
        );
      }
      await this.postJson(config.emailWebhookUrl, {
        channel: 'email',
        recipient: { email: recipientEmail },
        invoice: payload,
      });
      return 'WEBHOOK';
    }

    if (config.emailMode === 'RESEND') {
      if (!config.emailApiKey) {
        throw new BadRequestException('Tenant email API key is not configured');
      }
      if (!config.emailFromAddress) {
        throw new BadRequestException(
          'Tenant email from address is not configured',
        );
      }
      const subjectPrefix = config.emailSubjectPrefix || payload.tenantName;
      const fromName = config.emailFromName || payload.tenantName;
      const from = `${fromName} <${config.emailFromAddress}>`;

      await this.postJson(
        'https://api.resend.com/emails',
        {
          from,
          to: [recipientEmail],
          subject: `[${subjectPrefix}] Invoice ${payload.invoiceNumber}`,
          text: payload.message,
          reply_to: config.emailReplyTo || undefined,
        },
        { Authorization: `Bearer ${config.emailApiKey}` },
      );
      return 'RESEND';
    }

    throw new BadRequestException('Tenant email mode is not configured');
  }

  private async sendInvoiceWhatsApp(
    recipientPhone: string,
    config: {
      whatsappMode: string;
      whatsappWebhookUrl: string | null;
      whatsappToken: string | null;
      whatsappPhoneNumberId: string | null;
      whatsappDefaultCountryCode: string | null;
    },
    payload: {
      tenantId: string;
      tenantName: string;
      invoiceId: string;
      invoiceNumber: string;
      message: string;
    },
  ) {
    const normalizedPhone = this.normalizePhoneForWhatsApp(
      recipientPhone,
      config.whatsappDefaultCountryCode || '91',
    );
    if (!normalizedPhone) {
      throw new BadRequestException('Customer phone number is not valid');
    }

    if (config.whatsappMode === 'WEBHOOK') {
      if (!config.whatsappWebhookUrl) {
        throw new BadRequestException(
          'Tenant WhatsApp webhook URL is not configured',
        );
      }
      await this.postJson(config.whatsappWebhookUrl, {
        channel: 'whatsapp',
        recipient: { phone: normalizedPhone },
        invoice: payload,
      });
      return { provider: 'WEBHOOK', recipient: normalizedPhone };
    }

    if (config.whatsappMode === 'META') {
      if (!config.whatsappToken) {
        throw new BadRequestException(
          'Tenant WhatsApp token is not configured',
        );
      }
      if (!config.whatsappPhoneNumberId) {
        throw new BadRequestException(
          'Tenant WhatsApp phone number ID is not configured',
        );
      }

      const apiVersion =
        String(
          process.env.NOTIFICATIONS_WHATSAPP_META_API_VERSION || '',
        ).trim() || 'v22.0';
      await this.postJson(
        `https://graph.facebook.com/${apiVersion}/${config.whatsappPhoneNumberId}/messages`,
        {
          messaging_product: 'whatsapp',
          to: normalizedPhone,
          type: 'text',
          text: {
            body: payload.message.slice(0, 4096),
            preview_url: false,
          },
        },
        { Authorization: `Bearer ${config.whatsappToken}` },
      );
      return { provider: 'META', recipient: normalizedPhone };
    }

    throw new BadRequestException('Tenant WhatsApp mode is not configured');
  }

  // Helper Method for Generating Sequential Invoice Number
  private async generateInvoiceNumber(
    tx: any,
    tenantId: string,
    branchId: string,
    type: 'INV' | 'QUO' | 'PROFORMA' | 'CN' | 'DN',
    date: Date,
  ): Promise<string> {
    const month = date.getMonth(); // 0-11
    const year = date.getFullYear();
    const startYear = month >= 3 ? year : year - 1;
    const fyShort = (startYear % 100).toString(); // e.g., '25'
    // Let's stick to '25-26' format stored in DB.
    const fyDb = `${startYear % 100}-${(startYear + 1) % 100}`; // '25-26'

    // Get Branch Code
    const branch = await tx.branch.findFirst({
      where: { id: branchId, tenantId },
    });
    if (!branch) throw new Error('Branch not found for invoice generation');
    const branchCode = branch.code;

    // Doc Type Code
    let docShort: string = type;
    if (type === 'INV') docShort = 'IV';
    if (type === 'QUO') docShort = 'QO';
    if (type === 'PROFORMA') docShort = 'PO';
    if (type === 'DN') docShort = 'DC';
    // CN remains same

    // Atomically upsert the series counter.
    // Using upsert avoids the TOCTOU race condition where two concurrent requests
    // for a brand-new series both hit the P2025 catch block and both try to create,
    // causing a unique constraint violation on the second writer.
    const desiredPrefix = `${branchCode}-${docShort}`;
    const series = await tx.invoiceSeries.upsert({
      where: {
        tenantId_branchId_documentType_financialYear: {
          tenantId,
          branchId,
          documentType: type,
          financialYear: fyDb,
        },
      },
      // On first-time creation, nextNumber starts at 2 because we are consuming #1 right now.
      create: {
        tenantId,
        branchId,
        documentType: type,
        financialYear: fyDb,
        prefix: desiredPrefix,
        nextNumber: 2,
      },
      // On subsequent calls, atomically increment and return the new value.
      update: {
        nextNumber: { increment: 1 },
      },
    });

    // After upsert:
    //   - CREATE path: nextNumber == 2, so current sequence number is 1
    //   - UPDATE path: nextNumber == N+1, so current sequence number is N
    const currentSeq = series.nextNumber - 1;
    const seqStr = currentSeq.toString().padStart(6, '0');

    // Normalise the prefix for document types that may have had a legacy prefix stored.
    let resolvedPrefix =
      String(series?.prefix || desiredPrefix).trim() || desiredPrefix;
    if (
      resolvedPrefix !== desiredPrefix &&
      ['QUO', 'PROFORMA', 'DN'].includes(type)
    ) {
      await tx.invoiceSeries.updateMany({
        where: { id: series.id, tenantId },
        data: { prefix: desiredPrefix },
      });
      resolvedPrefix = desiredPrefix;
    }
    return `${resolvedPrefix}-${fyShort}-${seqStr}`;
  }

  async create(
    tenantId: string,
    data: any,
    actor?: { id?: string; role?: string },
  ) {
    const round = (val: number) => {
      if (typeof val !== 'number') return 0;
      return Math.round((val + Number.EPSILON) * 100) / 100;
    };
    const normalizeName = (value?: string | null) =>
      (value || '')
        .trim()
        .toLowerCase()
        .replace(/\s+/g, ' ')
        .replace(/[^a-z0-9 ]/g, '');
    const normalizePhone = (value?: string | null) => {
      const digits = (value || '').replace(/\D/g, '');
      if (!digits) return '';
      return digits.length > 10 ? digits.slice(-10) : digits;
    };
    const isPotentialItemId = (id: any) => {
      if (typeof id !== 'string') return false;
      const normalized = id.trim();
      if (!normalized) return false;
      return !normalized.toLowerCase().startsWith('custom-');
    };

    try {
      if (
        !data.items ||
        !Array.isArray(data.items) ||
        data.items.length === 0
      ) {
        throw new BadRequestException('Invoice must have at least one item');
      }

      // 0. CHECK PERMISSIONS & STATUS
      const tenant = await this.prisma.tenant.findUnique({
        where: { id: tenantId },
        include: { subscription: true, branches: { where: { isMain: true } } },
      });

      if (!tenant) {
        throw new Error('Tenant not found');
      }

      // Check 1: Global Block
      if (!tenant.canCreateInvoice) {
        throw new Error(
          'Invoice creation blocked: Your account is restricted. Contact support.',
        );
      }

      // Check 2: Trial Expiry
      if (tenant.isTrial) {
        if (tenant.trialEndDate && new Date() > tenant.trialEndDate) {
          throw new Error(
            'Trial Period Expired. Please upgrade to a paid plan to continue creating invoices.',
          );
        }
      }
      // Check 3: Subscription Status (if not trial)
      else {
        if (!tenant.subscription) {
          throw new Error(
            'No active subscription found. Please subscribe to a plan.',
          );
        }

        const subStatus = tenant.subscription.status;
        if (
          ['EXPIRED', 'CANCELLED', 'PAST_DUE', 'INACTIVE'].includes(subStatus)
        ) {
          throw new Error(
            `Subscription is ${subStatus}. Please renew to create invoices.`,
          );
        }

        // Check 4: Invoice Limit
        const limit = await this.subscriptionsService.getLimit(
          tenantId,
          'invoice',
        );

        // Determine the billing cycle start date.
        // - Use subscription.startDate as the authoritative cycle anchor.
        // - If startDate is missing (legacy records), fall back to the current
        //   calendar month start so the count is at least somewhat bounded.
        // NOTE: updatedAt is intentionally NOT used — any metadata update to the
        //       subscription would have reset the count, which is exploitable.
        const rawStartDate = tenant.subscription.startDate;
        const cycleStart: Date = rawStartDate
          ? new Date(rawStartDate)
          : (() => {
              const now = new Date();
              return new Date(now.getFullYear(), now.getMonth(), 1);
            })();

        const invoicesCount = await this.prisma.invoice.count({
          where: {
            tenantId,
            // Only count billable documents (not quotations/drafts) against the limit.
            documentType: { notIn: ['QUO', 'PROFORMA'] },
            status: { not: 'CANCELLED' },
            createdAt: { gte: cycleStart },
          },
        });

        // limit <= 0 means unlimited (subscriptionsService uses 999999 for unlimited plans)
        if (limit > 0 && invoicesCount >= limit) {
          throw new Error(
            `Invoice limit reached (${limit} per cycle). Upgrade your plan to continue.`,
          );
        }
      }

      // Determine Branch
      // Priority: data.branchId -> User's Branch -> Main Branch
      if (!actor?.id) {
        throw new Error(
          'Missing authenticated user context for invoice creation',
        );
      }
      const legacyAddressParts = [tenant.street, tenant.city, tenant.state]
        .map((part) => part?.trim())
        .filter((part): part is string => Boolean(part));
      const branchAddress =
        tenant.address?.trim() || legacyAddressParts.join(', ') || undefined;
      const branchId = await this.tenantAccountsService.resolveBranchForBilling(
        tenantId,
        actor.id,
        data.branchId,
        {
          fallbackAddress: branchAddress,
        },
      );

      const branchTaxConfig = await this.prisma.branch.findFirst({
        where: { id: branchId, tenantId },
        select: {
          id: true,
          taxMode: true,
          nonGstBillingMode: true,
          gstin: true,
        },
      });
      if (!branchTaxConfig) {
        throw new BadRequestException('Billing branch not found');
      }

      const taxModeContext = resolveTaxModeContext({
        tenant: {
          defaultTaxMode: tenant.defaultTaxMode,
          businessConfig: tenant.businessConfig,
        },
        branch: branchTaxConfig,
      });
      const isGstMode = taxModeContext.effectiveTaxMode === TaxMode.GST;
      data = sanitizeInvoicePayloadByTaxMode(
        taxModeContext.effectiveTaxMode,
        data,
      );
      const allowCustomerSelection = !(
        taxModeContext.effectiveTaxMode === TaxMode.NON_GST &&
        taxModeContext.nonGstBillingMode === NonGstBillingMode.CUSTOMER_DISABLED
      );
      const normalizedInvoiceNote = this.normalizeInvoiceNote(
        data.invoiceNote ?? data.deliveryNote,
      );
      const inputInvoiceAttachments = this.normalizeInvoiceAttachments(
        data.invoiceAttachments,
      );
      const normalizedPoReferences = this.resolveInvoicePoReferences(
        data.poReferences,
        data.poNumber,
        inputInvoiceAttachments,
      );
      const normalizedInvoiceAttachments =
        normalizedPoReferences.length > 0
          ? this.flattenInvoicePoReferenceAttachments(normalizedPoReferences)
          : inputInvoiceAttachments;
      const serializedAttachmentPayload =
        this.serializeInvoiceAttachmentPayload(
          data.paymentTerms,
          normalizedInvoiceAttachments,
          normalizedPoReferences,
        );
      const primaryPoNumber = normalizedPoReferences[0]?.poNumber || null;

      // 1. Create Customer if needed
      let customerId = data.customerId;
      let customerGstin = data.customerGstin;
      let customerStateCode = this.normalizeStateCode(data.customerStateCode);
      let customerStateName = String(data.customerStateName || '').trim();

      if (!allowCustomerSelection) {
        customerId = null;
        customerGstin = null;
      } else if (!customerId && data.customerName) {
        const normalizedIncomingPhone = normalizePhone(data.customerPhone);
        const normalizedIncomingName = normalizeName(data.customerName);

        let existingCustomer: {
          id: string;
          gstin: string | null;
          stateCode: string | null;
          stateName: string | null;
        } | null = null;

        if (normalizedIncomingPhone) {
          const phoneCandidates = await this.prisma.customer.findMany({
            where: { tenantId, phone: { not: null } },
            select: {
              id: true,
              name: true,
              phone: true,
              gstin: true,
              stateCode: true,
              stateName: true,
              createdAt: true,
            },
          });
          existingCustomer =
            phoneCandidates
              .filter((c) => {
                const samePhone =
                  normalizePhone(c.phone) === normalizedIncomingPhone;
                const sameName =
                  !normalizedIncomingName ||
                  normalizeName(c.name) === normalizedIncomingName;
                return samePhone && sameName;
              })
              .sort(
                (a, b) => b.createdAt.getTime() - a.createdAt.getTime(),
              )[0] || null;
        }

        if (!existingCustomer && normalizedIncomingName) {
          const nameCandidates = await this.prisma.customer.findMany({
            where: { tenantId },
            select: {
              id: true,
              name: true,
              phone: true,
              gstin: true,
              stateCode: true,
              stateName: true,
              createdAt: true,
            },
          });
          const exactNameMatches = nameCandidates.filter(
            (c) => normalizeName(c.name) === normalizedIncomingName,
          );
          if (exactNameMatches.length === 1) {
            existingCustomer = exactNameMatches[0];
          }
        }

        if (existingCustomer) {
          customerId = existingCustomer.id;
          customerGstin = existingCustomer.gstin;
          customerStateCode = this.normalizeStateCode(
            existingCustomer.stateCode,
          );
          customerStateName = String(existingCustomer.stateName || '').trim();
        } else {
          // Note: Customer doesn't have BranchId in schema yet.
          const customer = await this.prisma.customer.create({
            data: {
              tenantId,
              name: data.customerName,
              phone: data.customerPhone,
              billing: data.customerAddress,
              delivery: data.customerAddress,
              gstin:
                data.customerGstin === 'undefined' || !data.customerGstin
                  ? null
                  : data.customerGstin,
              email: data.customerEmail,
            },
          });
          customerId = customer.id;
          customerGstin = customer.gstin;
        }
      } else if (customerId && this.isUuid(customerId)) {
        const customer = await this.prisma.customer.findFirst({
          where: { id: customerId, tenantId },
          select: {
            gstin: true,
            stateCode: true,
            stateName: true,
          },
        });
        if (!customer) {
          throw new NotFoundException('Customer not found');
        }
        if (!customerGstin || customerGstin === 'undefined') {
          customerGstin = customer.gstin;
          customerStateCode = this.normalizeStateCode(customer.stateCode);
          customerStateName = String(customer.stateName || '').trim();
        }
      }

      // Sanitize GSTIN strings
      const cleanCustomerGstin =
        customerGstin === 'undefined' || !customerGstin ? '' : customerGstin;

      let supplierStateCode = '';
      let buyerStateCode = '';
      let resolvedPlaceOfSupply = '';
      let resolvedSupplierPlaceOfSupply = '';
      let isInterState = false;

      if (isGstMode) {
        const gstStateLookup = await this.getGstStateLookup();
        supplierStateCode = this.resolveSupplierStateCode(
          {
            gstin: branchTaxConfig.gstin || tenant.gstin,
            stateCode: tenant.stateCode,
            state: tenant.state,
          },
          gstStateLookup,
        );
        resolvedSupplierPlaceOfSupply = await this.getStateLabelFromCode(
          supplierStateCode,
          gstStateLookup,
        );
        const buyerStateCodeFromGstin =
          this.extractStateCodeFromGstin(cleanCustomerGstin);
        const buyerStateCodeFromCustomerState =
          this.resolveStateCodeFromStateMaster(
            customerStateCode,
            customerStateName,
            gstStateLookup,
          );
        const buyerStateCodeFromPos =
          await this.extractStateCodeFromPlaceOfSupply(
            data.placeOfSupply,
            gstStateLookup,
          );
        buyerStateCode =
          buyerStateCodeFromGstin ||
          buyerStateCodeFromCustomerState ||
          buyerStateCodeFromPos ||
          supplierStateCode;

        resolvedPlaceOfSupply = await this.getStateLabelFromCode(
          buyerStateCode || supplierStateCode,
          gstStateLookup,
        );

        isInterState = Boolean(
          supplierStateCode &&
          buyerStateCode &&
          supplierStateCode !== buyerStateCode,
        );
      }

      // 2. Calculate Totals
      let subtotal = 0;
      let taxTotal = 0;
      let cgstTotal = 0;
      let sgstTotal = 0;
      let igstTotal = 0;
      let originalSubtotal = 0;
      let itemLevelDiscountAmount = 0;
      const rawInvoiceItemsData: any[] = [];

      if (!data.items || !Array.isArray(data.items)) {
        throw new Error('Invalid items data: Expected an array.');
      }

      const allowNegativeStock = this.isNegativeStockAllowed(
        tenant.businessConfig,
      );
      const allowDecimalQty = this.isDecimalQuantityAllowed(
        tenant.businessConfig,
      );
      const stockOverride = this.normalizeStockOverridePayload(
        data.stockOverride,
      );
      if (!allowDecimalQty) {
        const decimalLine = data.items.find((item: any) =>
          this.isFractionalQuantity(item?.quantity),
        );
        if (decimalLine) {
          throw new BadRequestException({
            code: 'DECIMAL_QUANTITY_DISABLED',
            message:
              'Decimal quantities are disabled in inventory settings. Use whole numbers only.',
            itemName: String(decimalLine?.name || 'Item'),
            quantity: Number(decimalLine?.quantity || 0),
          });
        }
      }

      const inventoryCostContext = await this.getInventoryCostContext(
        tenantId,
        data.items
          .map((item: any) =>
            isPotentialItemId(item?.id) ? String(item.id).trim() : null,
          )
          .filter((id: string | null): id is string => Boolean(id)),
      );
      const skuCandidates: string[] = Array.from(
        new Set(
          data.items
            .map((item: any) =>
              typeof item?.sku === 'string' ? item.sku.trim() : '',
            )
            .filter((sku: string) => Boolean(sku)),
        ),
      );
      const skuMap = new Map<string, string>();
      if (skuCandidates.length > 0) {
        const skuMatches = await this.prisma.item.findMany({
          where: {
            tenantId,
            sku: { in: skuCandidates },
          },
          select: {
            id: true,
            sku: true,
          },
        });
        const skuCounts = new Map<string, number>();
        skuMatches.forEach((row) => {
          const sku = String(row.sku || '').trim();
          if (!sku) return;
          skuCounts.set(sku, (skuCounts.get(sku) || 0) + 1);
        });
        skuMatches.forEach((row) => {
          const sku = String(row.sku || '').trim();
          if (!sku) return;
          if ((skuCounts.get(sku) || 0) !== 1) return;
          skuMap.set(sku, row.id);
        });
      }

      for (const item of data.items) {
        const price = Number(item.price) || 0;
        const quantity = Number(item.quantity) || 0;
        const taxRate = isGstMode ? Number(item.taxRate) || 0 : 0;
        const lineTotal = round(price * quantity);
        originalSubtotal += lineTotal;

        const itemDiscountType = this.normalizeDiscountType(
          item.discountType ?? item.itemDiscountType,
        );
        const requestedItemDiscountValue = Number(
          item.discountValue ?? item.itemDiscountValue ?? 0,
        );
        const lineDiscountAmount = round(
          this.resolveDiscountAmount(
            lineTotal,
            itemDiscountType,
            requestedItemDiscountValue,
          ),
        );
        const lineSubtotal = round(Math.max(0, lineTotal - lineDiscountAmount));
        const lineTax = round(lineSubtotal * (taxRate / 100));

        itemLevelDiscountAmount += lineDiscountAmount;
        subtotal += lineSubtotal;
        taxTotal += lineTax;

        let cgst = 0,
          sgst = 0,
          igst = 0;
        if (!isGstMode) {
          // Keep line taxes hard-zero for NON_GST invoices.
        } else if (isInterState) {
          igst = round(lineTax);
          igstTotal += igst;
        } else {
          cgst = round(lineTax / 2);
          sgst = round(lineTax / 2);
          cgstTotal += cgst;
          sgstTotal += sgst;
        }

        const directItemId = isPotentialItemId(item?.id)
          ? String(item.id).trim()
          : null;
        const resolvedItemId =
          directItemId || skuMap.get(String(item?.sku || '').trim()) || null;
        const isRealItem = Boolean(resolvedItemId);
        const resolvedCost = isRealItem
          ? this.resolveLineCost(
              resolvedItemId as string,
              quantity,
              inventoryCostContext,
              {
                batchNo: item.batchNo,
                lotNo: item.lotNo,
              },
            )
          : {
              unitCost: 0,
              costTotal: 0,
              hasResolvedCost: false,
              layerConsumptions: [],
            };
        const hasResolvedCost = resolvedCost.hasResolvedCost;
        const costUnitPrice = hasResolvedCost
          ? round(Number(resolvedCost.unitCost || 0))
          : 0;
        const costTotal = round(Number(resolvedCost.costTotal || 0));
        const lineDescription =
          String(item.description || item.name || '').trim() || 'Unknown Item';

        rawInvoiceItemsData.push({
          itemId: resolvedItemId,
          description: lineDescription,
          hsnCode: item.hsnCode,
          unit: item.unit,
          quantity: round(quantity),
          unitPrice: round(price),
          taxRate: round(taxRate),
          lineSubtotal: round(lineSubtotal),
          discountType: lineDiscountAmount > 0 ? itemDiscountType : 'NONE',
          discountValue:
            lineDiscountAmount > 0 ? round(requestedItemDiscountValue) : 0,
          discountAmount: round(lineDiscountAmount),
          cgst: round(cgst),
          sgst: round(sgst),
          igst: round(igst),
          costUnitPrice: round(costUnitPrice),
          costTotal: round(costTotal),
          hasResolvedCost,
          layerConsumptions: resolvedCost.layerConsumptions,
          total: round(lineSubtotal + lineTax),
        });
      }

      originalSubtotal = round(originalSubtotal);
      itemLevelDiscountAmount = round(itemLevelDiscountAmount);
      const subtotalAfterItemDiscount = round(subtotal);

      const requestedBillDiscountTypeInput =
        data.billDiscountType ??
        data.discountType ??
        (Number(data.billDiscountAmount) > 0 ? 'AMOUNT' : undefined) ??
        (Number(data.discountAmount) > 0 ? 'AMOUNT' : undefined) ??
        (Number(data.billDiscountValue) > 0 ? 'AMOUNT' : undefined) ??
        (Number(data.discountPercent) > 0 ? 'PERCENT' : undefined);
      const billDiscountType = this.normalizeDiscountType(
        requestedBillDiscountTypeInput,
      );
      const requestedBillDiscountValue = Number(
        data.billDiscountValue ??
          (billDiscountType === 'AMOUNT'
            ? (data.billDiscountAmount ?? data.discountAmount)
            : data.discountPercent),
      );
      const billDiscountAmount = round(
        this.resolveDiscountAmount(
          subtotalAfterItemDiscount,
          billDiscountType,
          requestedBillDiscountValue,
        ),
      );
      const billDiscountFactor =
        subtotalAfterItemDiscount > 0
          ? (subtotalAfterItemDiscount - billDiscountAmount) /
            subtotalAfterItemDiscount
          : 1;
      const invoiceItemsData = rawInvoiceItemsData.map((item) => {
        const discountedLineSubtotal = round(
          item.lineSubtotal * billDiscountFactor,
        );
        const quantity = Number(item.quantity) || 0;
        const discountedCgst = round(
          (Number(item.cgst) || 0) * billDiscountFactor,
        );
        const discountedSgst = round(
          (Number(item.sgst) || 0) * billDiscountFactor,
        );
        const discountedIgst = round(
          (Number(item.igst) || 0) * billDiscountFactor,
        );
        const discountedLineTax = round(
          discountedCgst + discountedSgst + discountedIgst,
        );
        const effectiveUnitPrice =
          quantity > 0
            ? round(discountedLineSubtotal / quantity)
            : round(Number(item.unitPrice) || 0);

        return {
          itemId: item.itemId,
          description: item.description,
          hsnCode: item.hsnCode,
          unit: item.unit,
          quantity: item.quantity,
          unitPrice: effectiveUnitPrice,
          taxRate: item.taxRate,
          discountType: item.discountType || 'NONE',
          discountValue: round(Number(item.discountValue) || 0),
          discountAmount: round(Number(item.discountAmount) || 0),
          costUnitPrice: round(Number(item.costUnitPrice) || 0),
          costTotal: round(Number(item.costTotal) || 0),
          profitAmount: round(
            discountedLineSubtotal - Number(item.costTotal || 0),
          ),
          cgst: discountedCgst,
          sgst: discountedSgst,
          igst: discountedIgst,
          _lineRevenue: round(discountedLineSubtotal),
          _hasResolvedCost: Boolean(item.hasResolvedCost),
          _layerConsumptions: Array.isArray(item.layerConsumptions)
            ? item.layerConsumptions
            : [],
          total: round(discountedLineSubtotal + discountedLineTax),
        };
      });

      subtotal = round(
        invoiceItemsData.reduce((sum, item) => {
          const lineTax =
            Number(item.cgst || 0) +
            Number(item.sgst || 0) +
            Number(item.igst || 0);
          return sum + Number(item.total || 0) - lineTax;
        }, 0),
      );
      cgstTotal = round(
        invoiceItemsData.reduce((sum, item) => sum + Number(item.cgst || 0), 0),
      );
      sgstTotal = round(
        invoiceItemsData.reduce((sum, item) => sum + Number(item.sgst || 0), 0),
      );
      igstTotal = round(
        invoiceItemsData.reduce((sum, item) => sum + Number(item.igst || 0), 0),
      );
      taxTotal = round(cgstTotal + sgstTotal + igstTotal);
      const discountAmount = round(
        itemLevelDiscountAmount + billDiscountAmount,
      );
      const discountPercent = round(
        originalSubtotal > 0 ? (discountAmount / originalSubtotal) * 100 : 0,
      );
      const profitSnapshot = this.buildProfitSnapshotFromLines(
        subtotal,
        invoiceItemsData.map((item) => ({
          lineRevenue: Number(item._lineRevenue || 0),
          lineCost: Number(item.costTotal || 0),
          hasResolvedCost: Boolean(item._hasResolvedCost),
        })),
      );
      const invoiceItemsDataForCreate = invoiceItemsData.map(
        ({ _lineRevenue, _hasResolvedCost, _layerConsumptions, ...rest }) =>
          rest,
      );
      // Apply round-off if enabled (frontend sends roundOff: true)
      // grandTotal is raw (subtotal + taxTotal), e.g. 100.01
      // effectiveGrandTotal is the amount the customer actually owes after rounding
      const isRoundOffEnabled = Boolean(
        data.roundOff ?? data.roundoff ?? data.roundOffEnabled,
      );
      const rawGrandTotal = round(subtotal + taxTotal);
      const effectiveGrandTotal = isRoundOffEnabled
        ? Math.round(rawGrandTotal) // e.g. 100.01 → 100, 99.50 → 100
        : rawGrandTotal;
      const roundOffAmount = round(effectiveGrandTotal - rawGrandTotal); // e.g. -0.01
      const grandTotal = effectiveGrandTotal;

      const cashPaid = Number(data.amountPaid) || 0;
      const creditsUsed = Number(data.creditsUsed) || 0;
      const amountPaid = round(cashPaid + creditsUsed);

      let resolvedPaymentMode = data.paymentMode || 'Cash';
      if (creditsUsed > 0) {
        if (cashPaid > 0) {
          resolvedPaymentMode = `CREDIT_BALANCE + ${resolvedPaymentMode}`;
        } else {
          resolvedPaymentMode = 'CREDIT_BALANCE';
        }
      }

      // Validation: Prisma Decimal will fail on NaN
      if (
        isNaN(subtotal) ||
        isNaN(taxTotal) ||
        isNaN(grandTotal) ||
        isNaN(amountPaid)
      ) {
        throw new Error('Mathematical Error: One or more totals are NaN.');
      }

      // Use a small tolerance (0.005) so floating-point dust doesn't mark a fully-paid invoice as partial
      const balanceDue = round(Math.max(0, grandTotal - amountPaid));
      const isPaid = balanceDue < 0.005;
      const adjustedBalanceDue = isPaid ? 0 : balanceDue;

      let status = data.status || 'PAID'; // Use passed status
      let paymentStatus = data.status === 'QUOTATION' ? 'QUOTATION' : 'PAID';
      const stockRequirements = this.buildStockRequirementMap(
        invoiceItemsData.map((line) => ({
          itemId: line.itemId,
          quantity: line.quantity,
        })),
      );
      const tenantBusinessConfig =
        tenant.businessConfig && typeof tenant.businessConfig === 'object'
          ? (tenant.businessConfig as Record<string, unknown>)
          : {};
      const preferredRoutingAction =
        String(
          tenantBusinessConfig.multiBranchRoutingMode ||
            tenantBusinessConfig.branchRoutingMode ||
            'PREFER_TRANSFER',
        )
          .trim()
          .toUpperCase() === 'PREFER_MULTI_INVOICE'
          ? 'MULTI_INVOICE'
          : 'TRANSFER';

      if (status !== 'QUOTATION' && !isPaid) {
        status = amountPaid > 0 ? 'PARTIAL' : 'UNPAID';
        paymentStatus = amountPaid > 0 ? 'PARTIALLY_PAID' : 'UNPAID';
      }

      // 3. Create Invoice

      return await this.prisma.$transaction(async (tx) => {
        let stockValidationResult: {
          useOverride: boolean;
          overrideReason: string | null;
          shortages: StockShortage[];
        } = {
          useOverride: false,
          overrideReason: null,
          shortages: [],
        };

        // Generate Number
        const normalizedDocumentType = String(data.documentType || '')
          .trim()
          .toUpperCase();
        const createStatus: 'INV' | 'QUO' | 'PROFORMA' | 'CN' | 'DN' =
          normalizedDocumentType === 'CN'
            ? 'CN'
            : normalizedDocumentType === 'DN'
              ? 'DN'
              : normalizedDocumentType === 'PROFORMA'
                ? 'PROFORMA'
                : normalizedDocumentType === 'QUO'
                  ? 'QUO'
                  : status === 'QUOTATION'
                    ? 'QUO'
                    : 'INV';
        const isDeliveryChallanDocument = createStatus === 'DN';
        const shouldPostInventory =
          status !== 'QUOTATION' || isDeliveryChallanDocument;
        const shouldPostFinancials = status !== 'QUOTATION';
        const persistedPaymentTerms = this.mergeInvoiceWorkflowMetadata(
          serializedAttachmentPayload,
          {
            inventoryPostedByDocumentType: isDeliveryChallanDocument
              ? 'DN'
              : null,
          },
        );
        const invoiceNumber = await this.generateInvoiceNumber(
          tx,
          tenantId,
          branchId,
          createStatus,
          new Date(),
        );

        // Calculate Financial Year string
        const date = new Date();
        const startYear =
          date.getMonth() >= 3 ? date.getFullYear() : date.getFullYear() - 1;
        const fyDb = `${startYear % 100}-${(startYear + 1) % 100}`;

        if (shouldPostInventory) {
          stockValidationResult = await this.validateStockBeforeDeduction(tx, {
            tenantId,
            requirements: stockRequirements,
            allowNegativeStock,
            stockOverride,
            actor,
          });

          const branchValidation =
            await this.branchInventoryService.validateBranchRequirements(tx, {
              tenantId,
              branchId,
              requirements: stockRequirements,
              allowNegative: stockValidationResult.useOverride,
            });
          if (
            branchValidation.shortages.length > 0 &&
            !stockValidationResult.useOverride
          ) {
            throw new BadRequestException({
              code: 'BRANCH_INSUFFICIENT_STOCK',
              message:
                'Insufficient stock in issuing branch. Choose stock transfer or multi-invoice.',
              branchId,
              recommendedAction: preferredRoutingAction,
              shortages: branchValidation.shortages,
            });
          }
        }

        const invoice = await tx.invoice.create({
          data: {
            tenantId,
            branchId,
            customerId: this.isUuid(customerId) ? customerId : null,
            taxMode: taxModeContext.effectiveTaxMode,
            number: invoiceNumber,
            documentType: normalizedDocumentType || createStatus,
            financialYear: fyDb,
            subtotal: round(subtotal),
            discountPercent: round(discountPercent),
            discountAmount: round(discountAmount),
            costTotal: round(profitSnapshot.costTotal),
            profitAmount: round(profitSnapshot.profitAmount),
            profitMarginPercent: round(profitSnapshot.profitMarginPercent),
            profitCostCoveragePercent: round(
              profitSnapshot.profitCostCoveragePercent,
            ),
            profitIsEstimated: Boolean(profitSnapshot.profitIsEstimated),
            cgstTotal: round(cgstTotal),
            sgstTotal: round(sgstTotal),
            igstTotal: round(igstTotal),
            taxTotal: round(taxTotal),
            grandTotal: round(grandTotal),
            paymentMode: resolvedPaymentMode,
            amountPaid: round(amountPaid),
            balanceDue: round(adjustedBalanceDue),
            status: status === 'QUOTATION' ? 'QUOTATION' : status,
            paymentStatus,
            poNumber: primaryPoNumber,
            deliveryNote: normalizedInvoiceNote,
            vehicleNumber: data.vehicleNumber,
            transportMode: data.transportMode,
            placeOfSupply:
              taxModeContext.effectiveTaxMode === TaxMode.NON_GST
                ? null
                : resolvedPlaceOfSupply ||
                  data.placeOfSupply ||
                  resolvedSupplierPlaceOfSupply ||
                  null,
            placeOfDelivery: data.placeOfDelivery,
            paymentTerms: persistedPaymentTerms,
            dueDate: data.dueDate ? new Date(data.dueDate) : null,
            paymentRef:
              data.paymentRef && data.paymentRef.trim()
                ? data.paymentRef.trim()
                : null,
            items: {
              create: invoiceItemsDataForCreate,
            },
          },
          include: {
            items: true,
            customer: true,
          },
        });

        await this.syncInvoiceAttachments(tx, invoice.id, normalizedInvoiceAttachments);

        // Handle Credit Consumption
        if (
          creditsUsed > 0 &&
          customerId &&
          this.isUuid(customerId) &&
          shouldPostFinancials
        ) {
          const credits = await tx.customerCredit.findMany({
            where: { tenantId, customerId, balanceAmount: { gt: 0 } },
            orderBy: { createdAt: 'asc' },
          });

          let remaining = creditsUsed;
          for (const credit of credits) {
            if (remaining <= 0) break;
            const consume = Number(
              Math.min(Number(credit.balanceAmount), remaining).toFixed(2),
            );

            await tx.customerCredit.updateMany({
              where: { id: credit.id, tenantId },
              data: { balanceAmount: { decrement: consume } },
            });

            await tx.creditAdjustment.create({
              data: {
                creditNoteId: credit.creditNoteId,
                invoiceId: invoice.id,
                amount: consume,
              },
            });

            remaining = round(remaining - consume);
          }

          // Create a Payment record for the Credit Usage
          await tx.payment.create({
            data: {
              tenantId,
              invoiceId: invoice.id,
              amount: creditsUsed,
              method: 'CREDIT_BALANCE',
              reference: 'Applied from customer credit balance',
              paidAt: new Date(),
            },
          });
        }

        // Create a Payment record for the Cash/Other payment
        if (cashPaid > 0 && shouldPostFinancials) {
          await tx.payment.create({
            data: {
              tenantId,
              invoiceId: invoice.id,
              amount: cashPaid,
              method: data.paymentMode || 'Cash',
              reference: data.paymentRef || null,
              paidAt: new Date(),
            },
          });
        }

        // Handle Overpayment: If total paid exceeds grand total, create a new Credit Note and CustomerCredit
        const overpaidAmount = round(amountPaid - grandTotal);
        if (
          overpaidAmount > 0 &&
          shouldPostFinancials &&
          customerId &&
          this.isUuid(customerId)
        ) {
          const overpaymentCN = await tx.creditNote.create({
            data: {
              tenantId,
              customerId,
              invoiceId: invoice.id,
              reason: 'Overpayment on Invoice #' + invoice.number,
              totalAmount: overpaidAmount,
              status: 'ISSUED',
            },
          });

          await tx.customerCredit.create({
            data: {
              tenantId,
              customerId,
              creditNoteId: overpaymentCN.id,
              balanceAmount: overpaidAmount,
            },
          });

          // Record overpayment in Ledger
          await this.ledgerService.addEntryUsingTransaction(tx, {
            tenantId,
            customerId,
            type: 'CREDIT',
            refType: 'CREDIT_NOTE',
            refId: overpaymentCN.id,
            amount: overpaidAmount,
            description: `Credit note ${overpaymentCN.id.slice(0, 8)} from overpayment on Invoice #${invoice.number}`,
            date: new Date(),
          });
        }

        if (shouldPostInventory) {
          const layerConsumptions = invoiceItemsData.flatMap((lineItem: any) =>
            Array.isArray(lineItem._layerConsumptions)
              ? lineItem._layerConsumptions
              : [],
          );

          if (
            this.isLayerBasedCostingMethod(inventoryCostContext.method) &&
            layerConsumptions.length > 0
          ) {
            for (const consumption of layerConsumptions) {
              const consumedQty = round(Number(consumption.quantity) || 0);
              if (consumedQty <= 0) continue;

              const updatedLayer = await tx.stockLayer.updateMany({
                where: {
                  id: consumption.layerId,
                  tenantId,
                  remainingQty: { gte: consumedQty },
                },
                data: {
                  remainingQty: { decrement: consumedQty },
                },
              });

              if (updatedLayer.count === 0) {
                throw new Error(
                  'Stock allocation changed during save. Please retry invoice save.',
                );
              }
            }
          }

          await this.deductStockForRequirements(
            tx,
            tenantId,
            stockRequirements,
            {
              allowNegative: stockValidationResult.useOverride,
            },
          );
          await this.branchInventoryService.applyRequirementMovement(tx, {
            tenantId,
            branchId,
            requirements: stockRequirements,
            direction: 'OUT',
            txnType: InventoryTxnType.SALE,
            referenceType: isDeliveryChallanDocument
              ? 'DELIVERY_CHALLAN'
              : 'INVOICE',
            referenceId: invoice.id,
            allowNegative: stockValidationResult.useOverride,
            metadata: {
              invoiceNumber: invoice.number,
              documentType: createStatus,
            },
          });

          if (
            stockValidationResult.useOverride &&
            stockValidationResult.overrideReason
          ) {
            await this.logNegativeStockOverride(tx, {
              tenantId,
              actor,
              invoiceId: invoice.id,
              invoiceNumber: invoice.number,
              reason: stockValidationResult.overrideReason,
              shortages: stockValidationResult.shortages,
              source: isDeliveryChallanDocument
                ? 'DELIVERY_CHALLAN_CREATE'
                : 'INVOICE_CREATE',
            });
          }
        }

        // 4. Record in Ledger if there is a customer AND NOT a quotation
        // NOTE: Errors are intentionally NOT caught here — a failure rolls back the
        // entire transaction so that stock is never deducted without a ledger entry.
        if (customerId && this.isUuid(customerId) && shouldPostFinancials) {
          await this.ledgerService.addEntryUsingTransaction(tx, {
            tenantId,
            customerId,
            type: 'DEBIT',
            refType: 'INVOICE',
            refId: invoice.id,
            amount: grandTotal,
            description: `Invoice ${invoice.number}`,
          });

          if (cashPaid > 0) {
            await this.ledgerService.addEntryUsingTransaction(tx, {
              tenantId,
              customerId,
              type: 'CREDIT',
              refType: 'PAYMENT',
              refId: invoice.id,
              amount: cashPaid,
              description: `Payment for ${invoice.number} (${data.paymentMode})`,
            });
          }
          // creditsUsed ledger entry is intentionally skipped — the DEBIT above covers it.
        }

        // NOTE: Accounting errors are intentionally NOT caught — a failure rolls back
        // the entire transaction so stock and ledger are never committed without journals.
        if (shouldPostFinancials) {
          await this.accountingService.postInvoiceJournal(
            tenantId,
            {
              id: invoice.id,
              number: invoice.number,
              date: invoice.date,
              grandTotal: invoice.grandTotal,
            },
            tx,
          );

          if (amountPaid > 0) {
            await this.accountingService.postInvoicePaymentJournal(
              tenantId,
              {
                invoiceId: invoice.id,
                invoiceNumber: invoice.number,
                paymentMode: data.paymentMode || 'Cash',
                amount: amountPaid,
                paidAt: invoice.date,
              },
              tx,
            );
          }
        }
        return invoice;
      });
    } catch (error) {
      // Log structured error context WITHOUT the full request body
      // to avoid leaking PII into log aggregators.
      // TODO: Replace console.error with Sentry.captureException(error, { extra: { tenantId, documentType } })
      // once SENTRY_DSN is configured.
      console.error(`[INVOICE_CREATE_FAILED]`, {
        message: error?.message,
        code: error?.code,
        tenantId,
        documentType: data?.documentType,
        // Intentionally omitting: customer name, amounts, items — use APM trace instead.
      });
      throw error; // Let NestJS global exception filter handle the response
    }
  }

  async convertQuotationToInvoice(
    tenantId: string,
    id: string,
    paymentData: {
      paymentMode: string;
      amountPaid: number;
      creditsUsed?: number;
      paymentRef?: string;
      stockOverride?: { allowNegative?: boolean; reason?: string };
    },
    actor?: { id?: string; role?: string },
  ) {
    const round = (val: number) =>
      Math.round((val + Number.EPSILON) * 100) / 100;

    return await this.prisma.$transaction(async (tx) => {
      const quotation = await tx.invoice.findFirst({
        where: { id, tenantId, status: 'QUOTATION' },
        include: { items: true },
      });

      if (!quotation)
        throw new Error('Sales document not found or already converted');

      const sourceDocumentType = String(
        quotation.documentType || 'QUO',
      ).toUpperCase();
      const shouldReuseDeliveredStock = sourceDocumentType === 'DN';
      const sourceDocumentLabel =
        sourceDocumentType === 'PROFORMA'
          ? 'Proforma Invoice'
          : sourceDocumentType === 'DN'
            ? 'Delivery Challan'
            : 'Quotation';

      // Find Branch ID from Quotation (if it has it) or default
      if (!actor?.id) {
        throw new Error(
          'Missing authenticated user context for quotation conversion',
        );
      }

      const tenant = await tx.tenant.findUnique({
        where: { id: tenantId },
      });
      const tenantBusinessConfig =
        tenant?.businessConfig && typeof tenant.businessConfig === 'object'
          ? (tenant.businessConfig as Record<string, unknown>)
          : {};
      const preferredRoutingAction =
        String(
          tenantBusinessConfig.multiBranchRoutingMode ||
            tenantBusinessConfig.branchRoutingMode ||
            'PREFER_TRANSFER',
        )
          .trim()
          .toUpperCase() === 'PREFER_MULTI_INVOICE'
          ? 'MULTI_INVOICE'
          : 'TRANSFER';
      const allowNegativeStock = this.isNegativeStockAllowed(
        tenant?.businessConfig,
      );
      const allowDecimalQty = this.isDecimalQuantityAllowed(
        tenant?.businessConfig,
      );
      const stockOverride = this.normalizeStockOverridePayload(
        paymentData?.stockOverride,
      );
      if (!allowDecimalQty) {
        const decimalLine = quotation.items.find((item) =>
          this.isFractionalQuantity(item.quantity),
        );
        if (decimalLine) {
          throw new BadRequestException({
            code: 'DECIMAL_QUANTITY_DISABLED',
            message:
              'Decimal quantities are disabled in inventory settings. Edit quotation lines to whole numbers before conversion.',
            itemName: String(decimalLine?.description || 'Item'),
            quantity: Number(decimalLine?.quantity || 0),
          });
        }
      }
      const legacyAddressParts = [tenant?.street, tenant?.city, tenant?.state]
        .map((part) => part?.trim())
        .filter((part): part is string => Boolean(part));
      const branchAddress =
        tenant?.address?.trim() || legacyAddressParts.join(', ') || undefined;

      const branchId =
        shouldReuseDeliveredStock && quotation.branchId
          ? quotation.branchId
          : await this.tenantAccountsService.resolveBranchForBilling(
              tenantId,
              actor.id,
              quotation.branchId || undefined,
              {
                tx,
                fallbackAddress: branchAddress,
              },
            );

      const grandTotal = Number(quotation.grandTotal);
      const cashPaid = Number(paymentData.amountPaid) || 0;
      const creditsUsed = Number(paymentData.creditsUsed) || 0;
      const amountPaid = round(cashPaid + creditsUsed);

      let resolvedPaymentMode = paymentData.paymentMode || 'Cash';
      if (creditsUsed > 0) {
        if (cashPaid > 0) {
          resolvedPaymentMode = `CREDIT_BALANCE + ${resolvedPaymentMode}`;
        } else {
          resolvedPaymentMode = 'CREDIT_BALANCE';
        }
      }

      const balanceDue = round(grandTotal - amountPaid);

      let status = 'PAID';
      let paymentStatus = 'PAID';

      if (balanceDue > 0) {
        status = amountPaid > 0 ? 'PARTIAL' : 'UNPAID';
        paymentStatus = amountPaid > 0 ? 'PARTIALLY_PAID' : 'UNPAID';
      }

      // Generate New Number
      const newNumber = await this.generateInvoiceNumber(
        tx,
        tenantId,
        branchId,
        'INV',
        new Date(),
      );

      // Calculate Financial Year
      const date = new Date();
      const startYear =
        date.getMonth() >= 3 ? date.getFullYear() : date.getFullYear() - 1;
      const fyDb = `${startYear % 100}-${(startYear + 1) % 100}`;

      const stockRequirements = this.buildStockRequirementMap(
        quotation.items.map((item) => ({
          itemId: item.itemId,
          quantity: item.quantity,
        })),
      );
      let stockValidationResult: {
        useOverride: boolean;
        overrideReason: string | null;
        shortages: StockShortage[];
      } = {
        useOverride: false,
        overrideReason: null,
        shortages: [],
      };
      let inventoryCostContext: any = null;

      type LineProfitSnapshot = {
        id: string;
        costUnitPrice: number;
        costTotal: number;
        profitAmount: number;
        lineRevenue: number;
        hasResolvedCost: boolean;
        layerConsumptions: Array<{ layerId: string; quantity: number }>;
      };

      let lineProfitSnapshots: LineProfitSnapshot[] = [];

      if (shouldReuseDeliveredStock) {
        lineProfitSnapshots = quotation.items.map((item) => {
          const lineRevenue = this.getLineTaxableAmount(item);
          const costUnitPrice = round(Number(item.costUnitPrice || 0));
          const costTotal = round(Number(item.costTotal || 0));
          const hasResolvedCost = costUnitPrice > 0 || costTotal > 0;

          return {
            id: item.id,
            costUnitPrice,
            costTotal,
            profitAmount: round(lineRevenue - costTotal),
            lineRevenue,
            hasResolvedCost,
            layerConsumptions: [],
          };
        });
      } else {
        inventoryCostContext = await this.getInventoryCostContext(
          tenantId,
          quotation.items
            .map((item) => item.itemId)
            .filter((itemId): itemId is string => Boolean(itemId)),
          tx,
        );

        stockValidationResult = await this.validateStockBeforeDeduction(tx, {
          tenantId,
          requirements: stockRequirements,
          allowNegativeStock,
          stockOverride,
          actor,
        });
        const branchValidation =
          await this.branchInventoryService.validateBranchRequirements(tx, {
            tenantId,
            branchId,
            requirements: stockRequirements,
            allowNegative: stockValidationResult.useOverride,
          });
        if (
          branchValidation.shortages.length > 0 &&
          !stockValidationResult.useOverride
        ) {
          throw new BadRequestException({
            code: 'BRANCH_INSUFFICIENT_STOCK',
            message:
              'Insufficient stock in issuing branch. Choose stock transfer or multi-invoice.',
            branchId,
            recommendedAction: preferredRoutingAction,
            shortages: branchValidation.shortages,
          });
        }

        lineProfitSnapshots = quotation.items.map((item) => {
          const lineRevenue = this.getLineTaxableAmount(item);
          const resolvedCost =
            item.itemId !== null
              ? this.resolveLineCost(
                  item.itemId,
                  Number(item.quantity || 0),
                  inventoryCostContext,
                )
              : {
                  unitCost: 0,
                  costTotal: 0,
                  hasResolvedCost: false,
                  layerConsumptions: [],
                };
          const hasResolvedCost = resolvedCost.hasResolvedCost;
          const costUnitPrice = hasResolvedCost
            ? round(Number(resolvedCost.unitCost || 0))
            : 0;
          const costTotal = round(Number(resolvedCost.costTotal || 0));
          const profitAmount = round(lineRevenue - costTotal);

          return {
            id: item.id,
            costUnitPrice,
            costTotal,
            profitAmount,
            lineRevenue,
            hasResolvedCost,
            layerConsumptions: resolvedCost.layerConsumptions,
          };
        });

        await Promise.all(
          lineProfitSnapshots.map((line) =>
            tx.invoiceItem.update({
              where: { id: line.id },
              data: {
                costUnitPrice: line.costUnitPrice,
                costTotal: line.costTotal,
                profitAmount: line.profitAmount,
              },
            }),
          ),
        );
      }

      const profitSnapshot = this.buildProfitSnapshotFromLines(
        Number(quotation.subtotal || 0),
        lineProfitSnapshots.map((line) => ({
          lineRevenue: line.lineRevenue,
          lineCost: line.costTotal,
          hasResolvedCost: line.hasResolvedCost,
        })),
      );
      const nextPaymentTerms = this.mergeInvoiceWorkflowMetadata(
        quotation.paymentTerms,
        {
          convertedFromDocumentType: sourceDocumentType,
          convertedFromDocumentNumber: quotation.number,
          inventoryPostedByDocumentType: shouldReuseDeliveredStock
            ? 'DN'
            : null,
        },
      );

      // 1. Update Invoice status and number
      const updateResult = await tx.invoice.updateMany({
        where: { id, tenantId },
        data: {
          branchId,
          status,
          paymentStatus,
          paymentMode: resolvedPaymentMode,
          paymentRef:
            paymentData.paymentRef && paymentData.paymentRef.trim()
              ? paymentData.paymentRef.trim()
              : null,
          amountPaid: round(amountPaid),
          balanceDue: round(balanceDue),
          number: newNumber,
          documentType: 'INV',
          financialYear: fyDb,
          paymentTerms: nextPaymentTerms,
          costTotal: round(profitSnapshot.costTotal),
          profitAmount: round(profitSnapshot.profitAmount),
          profitMarginPercent: round(profitSnapshot.profitMarginPercent),
          profitCostCoveragePercent: round(
            profitSnapshot.profitCostCoveragePercent,
          ),
          profitIsEstimated: Boolean(profitSnapshot.profitIsEstimated),
        },
      });

      if (updateResult.count === 0) {
        throw new NotFoundException('Quotation not found or unauthorized');
      }

      const invoice = (await tx.invoice.findFirst({
        where: { id, tenantId },
        include: { items: true, customer: true },
      }))!;

      if (
        !shouldReuseDeliveredStock &&
        inventoryCostContext &&
        this.isLayerBasedCostingMethod(inventoryCostContext.method)
      ) {
        const layerConsumptions = lineProfitSnapshots.flatMap((line) =>
          Array.isArray(line.layerConsumptions) ? line.layerConsumptions : [],
        );
        for (const consumption of layerConsumptions) {
          const consumedQty = round(Number(consumption.quantity) || 0);
          if (consumedQty <= 0) continue;

          const updatedLayer = await tx.stockLayer.updateMany({
            where: {
              id: consumption.layerId,
              tenantId,
              remainingQty: { gte: consumedQty },
            },
            data: {
              remainingQty: { decrement: consumedQty },
            },
          });
          if (updatedLayer.count === 0) {
            throw new Error(
              'Stock allocation changed during quotation conversion. Please retry.',
            );
          }
        }
      }

      // 2. Deduct Stock
      if (!shouldReuseDeliveredStock) {
        await this.deductStockForRequirements(tx, tenantId, stockRequirements, {
          allowNegative: stockValidationResult.useOverride,
        });
        await this.branchInventoryService.applyRequirementMovement(tx, {
          tenantId,
          branchId,
          requirements: stockRequirements,
          direction: 'OUT',
          txnType: InventoryTxnType.SALE,
          referenceType: 'INVOICE',
          referenceId: invoice.id,
          allowNegative: stockValidationResult.useOverride,
          metadata: {
            invoiceNumber: invoice.number,
            convertedFromQuotation: quotation.number,
            convertedFromDocumentType: sourceDocumentType,
          },
        });

        if (
          stockValidationResult.useOverride &&
          stockValidationResult.overrideReason
        ) {
          await this.logNegativeStockOverride(tx, {
            tenantId,
            actor,
            invoiceId: invoice.id,
            invoiceNumber: invoice.number,
            reason: stockValidationResult.overrideReason,
            shortages: stockValidationResult.shortages,
            source: 'QUOTATION_CONVERT',
          });
        }
      }

      // 3. Record in Ledger
      if (quotation.customerId && this.isUuid(quotation.customerId)) {
        const customerId = quotation.customerId;
        await this.ledgerService.addEntryUsingTransaction(tx, {
          tenantId,
          customerId,
          type: 'DEBIT',
          refType: 'INVOICE',
          refId: invoice.id,
          amount: grandTotal,
          description: `Converted from ${sourceDocumentLabel} ${quotation.number}`,
        });

        // Handle Credit Consumption for Quotations
        if (creditsUsed > 0) {
          const credits = await tx.customerCredit.findMany({
            where: { tenantId, customerId, balanceAmount: { gt: 0 } },
            orderBy: { createdAt: 'asc' },
          });

          let remaining = creditsUsed;
          for (const credit of credits) {
            if (remaining <= 0) break;
            const consume = Number(
              Math.min(Number(credit.balanceAmount), remaining).toFixed(2),
            );

            await tx.customerCredit.updateMany({
              where: { id: credit.id, tenantId },
              data: { balanceAmount: { decrement: consume } },
            });

            await tx.creditAdjustment.create({
              data: {
                creditNoteId: credit.creditNoteId,
                invoiceId: invoice.id,
                amount: consume,
              },
            });

            remaining = round(remaining - consume);
          }

          // Create a Payment record for the Credit Usage
          await tx.payment.create({
            data: {
              tenantId,
              invoiceId: invoice.id,
              amount: creditsUsed,
              method: 'CREDIT_BALANCE',
              reference: `Applied from customer credit balance during ${sourceDocumentLabel.toLowerCase()} conversion`,
              paidAt: new Date(),
            },
          });

          if (creditsUsed > 0) {
            // NO-OP: The DEBIT for the invoice already consumes the credit in the ledger.
            console.log(
              `[QuotationConvert] Skipping redundant ledger entry for used credits: ${creditsUsed}`,
            );
          }
        }

        if (cashPaid > 0) {
          // Create a Payment record for the Cash/Other payment
          await tx.payment.create({
            data: {
              tenantId,
              invoiceId: invoice.id,
              amount: cashPaid,
              method: paymentData.paymentMode || 'Cash',
              reference: paymentData.paymentRef || null,
              paidAt: new Date(),
            },
          });

          await this.ledgerService.addEntryUsingTransaction(tx, {
            tenantId,
            customerId: customerId,
            type: 'CREDIT',
            refType: 'PAYMENT',
            refId: invoice.id,
            amount: cashPaid,
            description: `Payment for ${invoice.number} (${paymentData.paymentMode})`,
          });
        }
      }

      try {
        await this.accountingService.postInvoiceJournal(
          tenantId,
          {
            id: invoice.id,
            number: invoice.number,
            date: invoice.date,
            grandTotal: invoice.grandTotal,
          },
          tx,
        );

        if (amountPaid > 0) {
          await this.accountingService.postInvoicePaymentJournal(
            tenantId,
            {
              invoiceId: invoice.id,
              invoiceNumber: invoice.number,
              paymentMode: resolvedPaymentMode,
              amount: amountPaid,
              paidAt: invoice.date,
            },
            tx,
          );
        }
      } catch (accountingError) {
        console.error(
          '[SalesDocumentConvert] Accounting posting failed:',
          accountingError?.message || accountingError,
        );
      }

      return invoice;
    });
  }

  async createProforma(tenantId: string, data: any, actor?: { id?: string }) {
    return this.create(
      tenantId,
      {
        ...data,
        status: 'QUOTATION',
        documentType: 'PROFORMA',
      },
      actor,
    );
  }

  async createDeliveryChallan(
    tenantId: string,
    data: any,
    actor?: { id?: string },
  ) {
    return this.create(
      tenantId,
      {
        ...data,
        status: 'QUOTATION',
        documentType: 'DN',
      },
      actor,
    );
  }

  async recordInvoicePayment(
    tenantId: string,
    id: string,
    data: {
      amount: number;
      method?: string;
      reference?: string;
      paidAt?: string;
    },
  ) {
    const round = (val: number) =>
      Math.round((val + Number.EPSILON) * 100) / 100;
    const paymentAmount = round(Number(data?.amount) || 0);
    if (paymentAmount <= 0) {
      throw new BadRequestException('Payment amount must be greater than zero');
    }

    return this.prisma.$transaction(async (tx) => {
      const invoice = await tx.invoice.findFirst({
        where: { id, tenantId },
        include: { customer: true, payments: true },
      });

      if (!invoice) {
        throw new NotFoundException('Invoice not found');
      }

      if (
        ['QUOTATION', 'DRAFT', 'CANCELLED', 'CREDIT_NOTE'].includes(
          invoice.status,
        )
      ) {
        throw new BadRequestException(
          `Cannot record payment for ${invoice.status.toLowerCase()} document`,
        );
      }

      const balanceDue = round(Number(invoice.balanceDue || 0));
      if (balanceDue <= 0) {
        throw new BadRequestException('Invoice is already fully paid');
      }
      if (paymentAmount > balanceDue + 0.009) {
        throw new BadRequestException('Payment exceeds pending balance due');
      }

      const paymentMode = String(data?.method || invoice.paymentMode || 'Cash');
      const paidAt = data?.paidAt ? new Date(data.paidAt) : new Date();
      if (Number.isNaN(paidAt.getTime())) {
        throw new BadRequestException('Invalid payment date');
      }

      const payment = await tx.payment.create({
        data: {
          tenantId,
          invoiceId: invoice.id,
          amount: paymentAmount,
          method: paymentMode,
          reference:
            data?.reference !== undefined
              ? String(data.reference || '').trim() || null
              : null,
          paidAt,
        },
      });

      const newAmountPaid = round(
        Number(invoice.amountPaid || 0) + paymentAmount,
      );
      const newBalanceDue = round(
        Math.max(0, Number(invoice.grandTotal || 0) - newAmountPaid),
      );
      const isFullyPaid = newBalanceDue <= 0.009;

      const updateResult = await tx.invoice.updateMany({
        where: { id: invoice.id, tenantId },
        data: {
          amountPaid: newAmountPaid,
          balanceDue: newBalanceDue,
          paymentMode: paymentMode,
          paymentStatus: isFullyPaid ? 'PAID' : 'PARTIALLY_PAID',
          status: isFullyPaid ? 'PAID' : 'PARTIAL',
        },
      });

      if (updateResult.count === 0) {
        throw new NotFoundException('Invoice not found or unauthorized');
      }

      const updatedInvoice = (await tx.invoice.findFirst({
        where: { id: invoice.id, tenantId },
        include: {
          customer: true,
          items: true,
          payments: true,
        },
      }))!;

      if (invoice.customerId) {
        await this.ledgerService.addEntryUsingTransaction(tx, {
          tenantId,
          customerId: invoice.customerId,
          type: 'CREDIT',
          refType: 'PAYMENT',
          refId: invoice.id,
          amount: paymentAmount,
          description: `Payment for ${invoice.number} (${paymentMode})`,
          date: paidAt,
        });
      }

      await this.accountingService.postInvoicePaymentJournal(
        tenantId,
        {
          invoiceId: invoice.id,
          invoiceNumber: invoice.number,
          paymentMode,
          amount: paymentAmount,
          paidAt,
        },
        tx,
      );

      return {
        invoice: updatedInvoice,
        payment,
      };
    });
  }

  async getCancelSettlementCheck(tenantId: string, id: string) {
    const invoice = await this.prisma.invoice.findFirst({
      where: { id, tenantId },
      select: {
        id: true,
        number: true,
        status: true,
        amountPaid: true,
        balanceDue: true,
        grandTotal: true,
        paymentStatus: true,
        irn: true,
        ackNo: true,
        ewayBillNo: true,
        paymentTerms: true,
      },
    });

    if (!invoice) {
      throw new NotFoundException('Invoice not found');
    }

    const status = String(invoice.status || '').toUpperCase();
    const nonCancelableStatuses = [
      'DRAFT',
      'QUOTATION',
      'CANCELLED',
      'CREDIT_NOTE',
    ];
    const hasIrn = this.hasActiveInvoiceIrn(invoice);
    const hasActiveEwayBill = this.hasActiveInvoiceEwayBill(invoice);

    const gstr1ColumnExistsRows = await this.prisma.$queryRaw<
      Array<{ exists: boolean }>
    >(Prisma.sql`
      SELECT EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_schema = 'public'
          AND table_name = 'Invoice'
          AND column_name = 'gstr1Filed'
      ) AS "exists"
    `);
    const gstr1ColumnExists = Boolean(gstr1ColumnExistsRows?.[0]?.exists);

    let gstr1Filed: boolean | null = null;
    if (gstr1ColumnExists) {
      const gstr1Rows = await this.prisma.$queryRaw<
        Array<{ gstr1Filed: boolean | null }>
      >(
        Prisma.sql`
          SELECT "gstr1Filed"
          FROM "Invoice"
          WHERE "id" = ${id}
            AND "tenantId" = ${tenantId}
          LIMIT 1
        `,
      );
      if (gstr1Rows.length > 0) {
        gstr1Filed = Boolean(gstr1Rows[0]?.gstr1Filed);
      }
    }

    const directCancelBlockedByGstr1 = gstr1Filed === true;
    const canDirectCancel =
      !nonCancelableStatuses.includes(status) &&
      !hasIrn &&
      !hasActiveEwayBill &&
      !directCancelBlockedByGstr1;

    let directCancelBlockReason: string | null = null;
    if (nonCancelableStatuses.includes(status)) {
      directCancelBlockReason = `Invoice is in ${status} status`;
    } else if (hasIrn) {
      directCancelBlockReason = 'E-invoice/IRN already generated';
    } else if (hasActiveEwayBill) {
      directCancelBlockReason =
        'Active e-way bill exists. Cancel it on the portal and clear/update the reference first.';
    } else if (directCancelBlockedByGstr1) {
      directCancelBlockReason = 'Invoice already included in GSTR-1';
    }

    return {
      invoiceId: invoice.id,
      invoiceNumber: invoice.number,
      status,
      paymentStatus: String(invoice.paymentStatus || '').toUpperCase(),
      amountPaid: Number(invoice.amountPaid || 0),
      balanceDue: Number(invoice.balanceDue || 0),
      grandTotal: Number(invoice.grandTotal || 0),
      ewayBillNo: invoice.ewayBillNo || null,
      gstr1ColumnExists,
      gstr1Filed,
      gstr1Status:
        gstr1Filed === true
          ? 'FILED'
          : gstr1Filed === false
            ? 'NOT_FILED'
            : 'UNKNOWN',
      canDirectCancel,
      mustUseCreditNote: !canDirectCancel,
      directCancelBlockReason,
    };
  }

  async setInvoiceGstr1Status(
    tenantId: string,
    id: string,
    data: {
      gstr1Filed?: boolean;
      gstr1_filed?: boolean;
      gstr1FiledAt?: string | null;
      gstr1_filed_at?: string | null;
    },
  ) {
    const invoice = await this.prisma.invoice.findFirst({
      where: { id, tenantId },
      select: {
        id: true,
        number: true,
      },
    });

    if (!invoice) {
      throw new NotFoundException('Invoice not found');
    }

    const gstr1ColumnExistsRows = await this.prisma.$queryRaw<
      Array<{ exists: boolean }>
    >(Prisma.sql`
      SELECT EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_schema = 'public'
          AND table_name = 'Invoice'
          AND column_name = 'gstr1Filed'
      ) AS "exists"
    `);
    const gstr1ColumnExists = Boolean(gstr1ColumnExistsRows?.[0]?.exists);
    if (!gstr1ColumnExists) {
      throw new BadRequestException(
        'gstr1Filed column is not available in current DB. Apply the latest invoice schema migration first.',
      );
    }

    const requestedStatus = data?.gstr1Filed ?? data?.gstr1_filed ?? false;
    const gstr1Filed = Boolean(requestedStatus);
    const filedAtRaw = data?.gstr1FiledAt ?? data?.gstr1_filed_at;

    let gstr1FiledAt: Date | null = null;
    if (gstr1Filed) {
      if (filedAtRaw === null) {
        gstr1FiledAt = new Date();
      } else if (filedAtRaw !== undefined) {
        const parsed = new Date(String(filedAtRaw));
        if (Number.isNaN(parsed.getTime())) {
          throw new BadRequestException('Invalid gstr1 filed date');
        }
        gstr1FiledAt = parsed;
      } else {
        gstr1FiledAt = new Date();
      }
    }

    await this.prisma.$executeRaw(
      Prisma.sql`
        UPDATE "Invoice"
        SET
          "gstr1Filed" = ${gstr1Filed},
          "gstr1FiledAt" = ${gstr1FiledAt}
        WHERE "id" = ${id}
          AND "tenantId" = ${tenantId}
      `,
    );

    return {
      invoiceId: invoice.id,
      invoiceNumber: invoice.number,
      gstr1Filed,
      gstr1FiledAt,
    };
  }

  async update(
    tenantId: string,
    id: string,
    data: any,
    actor?: { id?: string; role?: string },
  ) {
    const round = (val: number) => {
      if (typeof val !== 'number') return 0;
      return Math.round((val + Number.EPSILON) * 100) / 100;
    };
    const normalizeName = (value?: string | null) =>
      (value || '')
        .trim()
        .toLowerCase()
        .replace(/\s+/g, ' ')
        .replace(/[^a-z0-9 ]/g, '');
    const normalizePhone = (value?: string | null) => {
      const digits = (value || '').replace(/\D/g, '');
      if (!digits) return '';
      return digits.length > 10 ? digits.slice(-10) : digits;
    };
    const isPotentialItemId = (id: any) => {
      if (typeof id !== 'string') return false;
      const normalized = id.trim();
      if (!normalized) return false;
      return !normalized.toLowerCase().startsWith('custom-');
    };

    // 1. Fetch existing invoice
    const existingInvoice = await this.prisma.invoice.findFirst({
      where: { id, tenantId },
      include: { items: true },
    });

    if (!existingInvoice) {
      throw new NotFoundException('Invoice not found');
    }

    // 2. Security Check (Not GSTR1 Filed, Not Cancelled)
    if (existingInvoice.gstr1Filed) {
      throw new BadRequestException(
        'Cannot edit invoice after GSTR-1 is filed.',
      );
    }
    if (existingInvoice.status === 'CANCELLED') {
      throw new BadRequestException('Cannot edit a cancelled invoice.');
    }

    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      include: { branches: { where: { isMain: true } } },
    });
    if (!tenant) throw new Error('Tenant not found');

    // Determine Branch (Existing or new from data)
    const branchId =
      data.branchId || existingInvoice.branchId || tenant.branches[0]?.id;
    const branchTaxConfig = await this.prisma.branch.findFirst({
      where: { id: branchId, tenantId },
      select: {
        id: true,
        taxMode: true,
        nonGstBillingMode: true,
        gstin: true,
      },
    });
    if (!branchTaxConfig)
      throw new BadRequestException('Billing branch not found');

    const taxModeContext = resolveTaxModeContext({
      tenant: {
        defaultTaxMode: tenant.defaultTaxMode,
        businessConfig: tenant.businessConfig,
      },
      branch: branchTaxConfig,
    });
    const isGstMode = taxModeContext.effectiveTaxMode === TaxMode.GST;
    data = sanitizeInvoicePayloadByTaxMode(
      taxModeContext.effectiveTaxMode,
      data,
    );
    const allowNegativeStock = this.isNegativeStockAllowed(
      tenant.businessConfig,
    );
    const stockOverride = this.normalizeStockOverridePayload(
      data?.stockOverride,
    );
    const normalizedInvoiceNote = this.normalizeInvoiceNote(
      data.invoiceNote ?? data.deliveryNote ?? existingInvoice.deliveryNote,
    );
    const existingStoredAttachments = this.parseStoredInvoiceAttachments(
      existingInvoice.paymentTerms,
    );
    const inputInvoiceAttachments =
      data.invoiceAttachments !== undefined
        ? this.normalizeInvoiceAttachments(data.invoiceAttachments)
        : existingStoredAttachments;
    const inputPoReferences =
      data.poReferences !== undefined
        ? data.poReferences
        : this.parseStoredInvoicePoReferences(
            existingInvoice.paymentTerms,
            existingInvoice.poNumber,
            existingStoredAttachments,
          );
    const normalizedPoReferences = this.resolveInvoicePoReferences(
      inputPoReferences,
      data.poNumber ?? existingInvoice.poNumber,
      inputInvoiceAttachments,
    );
    const normalizedInvoiceAttachments =
      normalizedPoReferences.length > 0
        ? this.flattenInvoicePoReferenceAttachments(normalizedPoReferences)
        : inputInvoiceAttachments;
    const serializedAttachmentPayload = this.serializeInvoiceAttachmentPayload(
      data.paymentTerms ?? existingInvoice.paymentTerms,
      normalizedInvoiceAttachments,
      normalizedPoReferences,
    );
    const workflowMeta = this.parseInvoiceWorkflowMetadata(
      existingInvoice.paymentTerms,
    );
    const primaryPoNumber =
      normalizedPoReferences[0]?.poNumber ||
      String(data.poNumber || existingInvoice.poNumber || '').trim() ||
      null;

    if (workflowMeta.convertedFromDocumentType === 'DN') {
      throw new BadRequestException(
        'Invoices converted from delivery challans cannot be edited directly. Update the delivery challan flow or use debit/credit note adjustments instead.',
      );
    }

    // 3. Customer Handling
    let customerId = data.customerId || existingInvoice.customerId;
    let customerStateCode = this.normalizeStateCode(data.customerStateCode);
    let customerStateName = String(data.customerStateName || '').trim();
    if (
      data.customerName &&
      (!customerId || data.customerName !== existingInvoice.customerId)
    ) {
      // Similar lookup/creation as in create()
      // For brevity and to ensure correctness, let's keep it simple for now or mirror create() logic.
      // The user request emphasizes editing details.
      if (customerId) {
        // Update existing customer if details provided
        await this.prisma.customer.updateMany({
          where: { id: customerId, tenantId },
          data: {
            name: data.customerName,
            phone: data.customerPhone,
            billing: data.customerAddress,
            email: data.customerEmail,
            gstin:
              data.customerGstin === 'undefined' ? null : data.customerGstin,
          },
        });
      }
    }

    let customerGstin = data.customerGstin;
    if (customerId) {
      const customer = await this.prisma.customer.findFirst({
        where: { id: customerId, tenantId },
        select: {
          gstin: true,
          stateCode: true,
          stateName: true,
        },
      });

      if (!customer) {
        throw new NotFoundException('Customer not found');
      }

      if (!customerGstin || customerGstin === 'undefined') {
        customerGstin = customer.gstin;
        customerStateCode = this.normalizeStateCode(customer.stateCode);
        customerStateName = String(customer.stateName || '').trim();
      }
    }
    const cleanCustomerGstin =
      customerGstin === 'undefined' || !customerGstin ? '' : customerGstin;

    let supplierStateCode = '';
    let buyerStateCode = '';
    let resolvedPlaceOfSupply = '';
    let isInterState = false;

    if (isGstMode) {
      const gstStateLookup = await this.getGstStateLookup();
      supplierStateCode = this.resolveSupplierStateCode(
        {
          gstin: branchTaxConfig.gstin || tenant.gstin,
          stateCode: tenant.stateCode,
          state: tenant.state,
        },
        gstStateLookup,
      );
      const buyerStateCodeFromGstin =
        this.extractStateCodeFromGstin(cleanCustomerGstin);
      const buyerStateCodeFromCustomerState =
        this.resolveStateCodeFromStateMaster(
          customerStateCode,
          customerStateName,
          gstStateLookup,
        );
      const buyerStateCodeFromPos =
        await this.extractStateCodeFromPlaceOfSupply(
          data.placeOfSupply,
          gstStateLookup,
        );
      buyerStateCode =
        buyerStateCodeFromGstin ||
        buyerStateCodeFromCustomerState ||
        buyerStateCodeFromPos ||
        supplierStateCode;
      resolvedPlaceOfSupply = await this.getStateLabelFromCode(
        buyerStateCode || supplierStateCode,
        gstStateLookup,
      );
      isInterState = Boolean(
        supplierStateCode &&
        buyerStateCode &&
        supplierStateCode !== buyerStateCode,
      );
    }

    // 4. Calculate NEW Totals
    let subtotal = 0;
    let taxTotal = 0;
    let cgstTotal = 0;
    let sgstTotal = 0;
    let igstTotal = 0;
    let originalSubtotal = 0;
    let itemLevelDiscountAmount = 0;
    const rawInvoiceItemsData: any[] = [];

    const inventoryCostContext = await this.getInventoryCostContext(
      tenantId,
      data.items.map((item: any) => item.itemId).filter(Boolean),
    );

    for (const item of data.items) {
      const price = Number(item.price) || 0;
      const quantity = Number(item.quantity) || 0;
      const taxRate = isGstMode ? Number(item.taxRate) || 0 : 0;
      const lineTotal = round(price * quantity);
      originalSubtotal += lineTotal;

      const itemDiscountType = this.normalizeDiscountType(
        item.discountType ?? item.itemDiscountType,
      );
      const requestedItemDiscountValue = Number(
        item.discountValue ?? item.itemDiscountValue ?? 0,
      );
      const lineDiscountAmount = round(
        this.resolveDiscountAmount(
          lineTotal,
          itemDiscountType,
          requestedItemDiscountValue,
        ),
      );
      const lineSubtotal = round(Math.max(0, lineTotal - lineDiscountAmount));
      const lineTax = round(lineSubtotal * (taxRate / 100));

      itemLevelDiscountAmount += lineDiscountAmount;
      subtotal += lineSubtotal;
      taxTotal += lineTax;

      let cgst = 0,
        sgst = 0,
        igst = 0;
      if (isGstMode) {
        if (isInterState) {
          igst = round(lineTax);
          igstTotal += igst;
        } else {
          cgst = round(lineTax / 2);
          sgst = round(lineTax / 2);
          cgstTotal += cgst;
          sgstTotal += sgst;
        }
      }

      const verifiedItemId =
        item.itemId && inventoryCostContext.itemCostById.has(item.itemId)
          ? item.itemId
          : null;
      const lineDescription =
        String(item.description || item.name || '').trim() || 'Unknown Item';

      rawInvoiceItemsData.push({
        itemId: verifiedItemId,
        description: lineDescription,
        hsnCode: item.hsnCode,
        unit: item.unit,
        quantity: round(quantity),
        unitPrice: round(price),
        taxRate: round(taxRate),
        lineSubtotal: round(lineSubtotal),
        discountType: lineDiscountAmount > 0 ? itemDiscountType : 'NONE',
        discountValue:
          lineDiscountAmount > 0 ? round(requestedItemDiscountValue) : 0,
        discountAmount: round(lineDiscountAmount),
        cgst: round(cgst),
        sgst: round(sgst),
        igst: round(igst),
        total: round(lineSubtotal + lineTax),
      });
    }

    // Handle Bill Level Discount
    const billDiscountType = this.normalizeDiscountType(
      data.billDiscountType ?? data.discountType,
    );
    const requestedBillDiscountValue = Number(
      data.billDiscountValue ??
        (billDiscountType === 'AMOUNT'
          ? data.billDiscountAmount
          : data.discountPercent),
    );
    const billDiscountAmount = round(
      this.resolveDiscountAmount(
        subtotal,
        billDiscountType,
        requestedBillDiscountValue,
      ),
    );
    const billDiscountFactor =
      subtotal > 0 ? (subtotal - billDiscountAmount) / subtotal : 1;

    const finalItems = rawInvoiceItemsData.map((item) => ({
      ...item,
      cgst: round(item.cgst * billDiscountFactor),
      sgst: round(item.sgst * billDiscountFactor),
      igst: round(item.igst * billDiscountFactor),
      total: round(
        item.lineSubtotal * billDiscountFactor +
          (item.cgst * billDiscountFactor +
            item.sgst * billDiscountFactor +
            item.igst * billDiscountFactor),
      ),
    }));

    const finalSubtotal = round(subtotal - billDiscountAmount);
    const finalTaxTotal = round(
      cgstTotal * billDiscountFactor +
        sgstTotal * billDiscountFactor +
        igstTotal * billDiscountFactor,
    );
    const isRoundOffEnabled = Boolean(data.roundOff ?? data.roundoff);
    const rawGrandTotal = round(finalSubtotal + finalTaxTotal);
    const grandTotal = isRoundOffEnabled
      ? Math.round(rawGrandTotal)
      : rawGrandTotal;

    // Payment Logic
    const amountPaid = Number(existingInvoice.amountPaid || 0);
    const balanceDue = round(Math.max(0, grandTotal - amountPaid));
    const isPaid = balanceDue < 0.005;
    const adjustedBalanceDue = isPaid ? 0 : balanceDue;

    let status = existingInvoice.status;
    let paymentStatus = existingInvoice.paymentStatus;
    if (status !== 'QUOTATION') {
      status =
        adjustedBalanceDue <= 0
          ? 'PAID'
          : amountPaid > 0
            ? 'PARTIAL'
            : 'UNPAID';
      paymentStatus =
        adjustedBalanceDue <= 0
          ? 'PAID'
          : amountPaid > 0
            ? 'PARTIALLY_PAID'
            : 'UNPAID';
    }

    const stockRequirements = this.buildStockRequirementMap(
      finalItems.map((item) => ({
        itemId: item.itemId,
        quantity: item.quantity,
      })),
    );

    return await this.prisma.$transaction(async (tx) => {
      const oldStockRequirements = this.buildStockRequirementMap(
        existingInvoice.items.map((item) => ({
          itemId: item.itemId,
          quantity: item.quantity,
        })),
      );
      const oldBranchId = existingInvoice.branchId || branchId;

      if (existingInvoice.status !== 'QUOTATION') {
        // 5. Reverse OLD Stock
        for (const [itemId, qty] of oldStockRequirements.entries()) {
          await tx.item.updateMany({
            where: { id: itemId, tenantId },
            data: { stock: { increment: qty } },
          });
        }

        if (oldBranchId) {
          await this.branchInventoryService.applyRequirementMovement(tx, {
            tenantId,
            branchId: oldBranchId,
            requirements: oldStockRequirements,
            direction: 'IN',
            txnType: InventoryTxnType.INVOICE_CANCELLATION,
            referenceType: 'INVOICE_UPDATE',
            referenceId: id,
            metadata: {
              reason: 'Reversal before invoice edit',
              invoiceNumber: existingInvoice.number,
            },
          });
        }
      }

      let stockValidationResult: {
        useOverride: boolean;
        overrideReason: string | null;
        shortages: StockShortage[];
      } = {
        useOverride: false,
        overrideReason: null,
        shortages: [],
      };

      if (status !== 'QUOTATION') {
        stockValidationResult = await this.validateStockBeforeDeduction(tx, {
          tenantId,
          requirements: stockRequirements,
          allowNegativeStock,
          stockOverride,
          actor,
        });

        const branchValidation =
          await this.branchInventoryService.validateBranchRequirements(tx, {
            tenantId,
            branchId,
            requirements: stockRequirements,
            allowNegative: stockValidationResult.useOverride,
          });
        if (
          branchValidation.shortages.length > 0 &&
          !stockValidationResult.useOverride
        ) {
          throw new BadRequestException({
            code: 'BRANCH_INSUFFICIENT_STOCK',
            message:
              'Insufficient stock in issuing branch. Choose stock transfer or multi-invoice.',
            branchId,
            shortages: branchValidation.shortages,
          });
        }

        await this.deductStockForRequirements(tx, tenantId, stockRequirements, {
          allowNegative: stockValidationResult.useOverride,
        });
        await this.branchInventoryService.applyRequirementMovement(tx, {
          tenantId,
          branchId,
          requirements: stockRequirements,
          direction: 'OUT',
          txnType: InventoryTxnType.SALE,
          referenceType: 'INVOICE_UPDATE',
          referenceId: id,
          allowNegative: stockValidationResult.useOverride,
          metadata: {
            reason: 'Deduction after invoice edit',
            previousBranchId: oldBranchId,
          },
        });

        if (
          stockValidationResult.useOverride &&
          stockValidationResult.overrideReason
        ) {
          await this.logNegativeStockOverride(tx, {
            tenantId,
            actor,
            invoiceId: id,
            invoiceNumber: existingInvoice.number,
            reason: stockValidationResult.overrideReason,
            shortages: stockValidationResult.shortages,
            source: 'INVOICE_UPDATE',
          });
        }
      }

      // 7. Adjust Ledger
      if (existingInvoice.customerId) {
        await this.ledgerService.addEntryUsingTransaction(tx, {
          tenantId,
          customerId: existingInvoice.customerId,
          type: 'CREDIT',
          refType: 'ADJUSTMENT',
          refId: id,
          amount: Number(existingInvoice.grandTotal),
          description: `Reversal for updated Invoice #${existingInvoice.number}`,
        });
      }

      const updateResult = await tx.invoice.updateMany({
        where: { id, tenantId },
        data: {
          branchId,
          customerId,
          subtotal: round(finalSubtotal),
          taxTotal: round(finalTaxTotal),
          grandTotal: round(grandTotal),
          cgstTotal: round(cgstTotal * billDiscountFactor),
          sgstTotal: round(sgstTotal * billDiscountFactor),
          igstTotal: round(igstTotal * billDiscountFactor),
          discountPercent: round(
            originalSubtotal > 0
              ? ((itemLevelDiscountAmount + billDiscountAmount) /
                  originalSubtotal) *
                  100
              : 0,
          ),
          discountAmount: round(itemLevelDiscountAmount + billDiscountAmount),
          balanceDue: round(adjustedBalanceDue),
          status,
          paymentStatus,
          poNumber: primaryPoNumber,
          deliveryNote: normalizedInvoiceNote,
          vehicleNumber: data.vehicleNumber,
          transportMode: data.transportMode,
          placeOfSupply:
            taxModeContext.effectiveTaxMode === TaxMode.NON_GST
              ? null
              : resolvedPlaceOfSupply ||
                data.placeOfSupply ||
                existingInvoice.placeOfSupply,
          placeOfDelivery: data.placeOfDelivery,
          paymentTerms: serializedAttachmentPayload,
        },
      });

      if (updateResult.count === 0) {
        throw new NotFoundException('Invoice not found or unauthorized');
      }

      await this.syncInvoiceAttachments(tx, id, normalizedInvoiceAttachments);

      await tx.invoiceItem.deleteMany({ where: { invoiceId: id } });
      if (finalItems.length > 0) {
        await tx.invoiceItem.createMany({
          data: finalItems.map(({ total, itemId, lineSubtotal, ...rest }) => ({
            ...rest,
            invoiceId: id,
            total: round(total),
            itemId:
              itemId && inventoryCostContext.itemCostById.has(itemId)
                ? itemId
                : null,
          })),
        });
      }

      const updated = (await tx.invoice.findFirst({
        where: { id, tenantId },
        include: { items: true, customer: true },
      }))!;

      if (updated.customerId) {
        await this.ledgerService.addEntryUsingTransaction(tx, {
          tenantId,
          customerId: updated.customerId,
          type: 'DEBIT',
          refType: 'INVOICE',
          refId: id,
          amount: Number(updated.grandTotal),
          description: `Updated Invoice #${updated.number}`,
        });
      }

      return updated;
    });
  }

  async cancelInvoice(
    tenantId: string,
    id: string,
    data: { reason?: string },
    actor?: { id?: string },
  ) {
    const round = (val: number) =>
      Math.round((val + Number.EPSILON) * 100) / 100;

    return this.prisma.$transaction(async (tx) => {
      const invoice = await tx.invoice.findFirst({
        where: { id, tenantId },
        include: { items: true, payments: true },
      });

      if (!invoice) {
        throw new NotFoundException('Invoice not found');
      }

      if (invoice.status === 'CANCELLED') {
        throw new BadRequestException('Invoice is already cancelled');
      }

      if (invoice.gstr1Filed) {
        throw new BadRequestException(
          'Invoice already included in GSTR-1. Use credit note flow instead of direct cancellation.',
        );
      }

      if (this.hasActiveInvoiceIrn(invoice)) {
        throw new BadRequestException(
          'Invoice cancellation is allowed only before e-invoice/IRN generation',
        );
      }

      if (this.hasActiveInvoiceEwayBill(invoice)) {
        throw new BadRequestException(
          'Cancel the active e-way bill on the portal and clear/update it before cancelling this document.',
        );
      }

      const workflowMeta = this.parseInvoiceWorkflowMetadata(
        invoice.paymentTerms,
      );
      const documentType = String(invoice.documentType || 'INV')
        .trim()
        .toUpperCase();
      const isOpenDeliveryChallan =
        documentType === 'DN' &&
        String(invoice.status || '').toUpperCase() === 'QUOTATION';

      if (invoice.status === 'QUOTATION' || invoice.status === 'DRAFT') {
        if (!isOpenDeliveryChallan) {
          throw new BadRequestException(
            `Use ${invoice.status.toLowerCase()} delete/discard instead of cancellation`,
          );
        }
      }

      if (workflowMeta.convertedFromDocumentType === 'DN') {
        throw new BadRequestException(
          'Invoices converted from delivery challans cannot be cancelled directly because stock was already issued at challan time. Use credit note / return flow instead.',
        );
      }

      const stockRequirements = this.buildStockRequirementMap(
        invoice.items.map((line) => ({
          itemId: line.itemId,
          quantity: line.quantity,
        })),
      );

      if (isOpenDeliveryChallan) {
        const inventoryPostedByDocumentType =
          workflowMeta.inventoryPostedByDocumentType || documentType;

        for (const lineItem of invoice.items) {
          if (!lineItem.itemId) continue;
          const quantity = round(Number(lineItem.quantity) || 0);
          if (quantity <= 0) continue;
          await tx.item.updateMany({
            where: { id: lineItem.itemId, tenantId },
            data: {
              stock: { increment: quantity },
            },
          });
        }

        if (invoice.branchId) {
          await this.branchInventoryService.applyRequirementMovement(tx, {
            tenantId,
            branchId: invoice.branchId,
            requirements: stockRequirements,
            direction: 'IN',
            txnType: InventoryTxnType.INVOICE_CANCELLATION,
            referenceType: 'DELIVERY_CHALLAN',
            referenceId: invoice.id,
            metadata: {
              challanNumber: invoice.number,
              inventoryPostedByDocumentType,
              reason: 'Delivery challan cancelled',
            },
          });
        }

        const updateResult = await tx.invoice.updateMany({
          where: { id: invoice.id, tenantId },
          data: {
            status: 'CANCELLED',
            paymentStatus: 'CANCELLED',
            balanceDue: 0,
            cancelledAt: new Date(),
            cancelReason:
              data?.reason !== undefined
                ? String(data.reason || '').trim() || null
                : null,
            cancelledById: actor?.id || null,
          },
        });

        if (updateResult.count === 0) {
          throw new NotFoundException(
            'Delivery challan not found or unauthorized',
          );
        }

        const updatedDeliveryChallan = (await tx.invoice.findFirst({
          where: { id: invoice.id, tenantId },
          include: {
            customer: true,
            items: true,
            payments: true,
          },
        }))!;

        return updatedDeliveryChallan;
      }

      for (const lineItem of invoice.items) {
        if (!lineItem.itemId) continue;
        const quantity = round(Number(lineItem.quantity) || 0);
        if (quantity <= 0) continue;
        await tx.item.updateMany({
          where: { id: lineItem.itemId, tenantId },
          data: {
            stock: { increment: quantity },
          },
        });
      }

      if (invoice.branchId) {
        await this.branchInventoryService.applyRequirementMovement(tx, {
          tenantId,
          branchId: invoice.branchId,
          requirements: stockRequirements,
          direction: 'IN',
          txnType: InventoryTxnType.INVOICE_CANCELLATION,
          referenceType: 'INVOICE',
          referenceId: invoice.id,
          metadata: {
            invoiceNumber: invoice.number,
            reason: 'Invoice cancelled',
          },
        });
      }

      if (invoice.customerId && Number(invoice.grandTotal || 0) > 0) {
        await this.ledgerService.addEntryUsingTransaction(tx, {
          tenantId,
          customerId: invoice.customerId,
          type: 'CREDIT',
          refType: 'ADJUSTMENT',
          refId: invoice.id,
          amount: Number(invoice.grandTotal || 0),
          description: `Cancellation of ${invoice.number}`,
        });
      }

      await this.accountingService.postInvoiceCancellationJournal(
        tenantId,
        {
          invoiceId: invoice.id,
          invoiceNumber: invoice.number,
          amount: Number(invoice.grandTotal || 0),
        },
        tx,
      );

      // Void all existing payment records so that payment reports accurately
      // reflect that no money was ultimately collected for this invoice.
      // We soft-void by appending a CANCELLED flag to the reference field
      // rather than hard-deleting, to preserve the audit trail.
      const existingPayments = invoice.payments as Array<{
        id: string;
        reference: string | null;
      }>;
      for (const payment of existingPayments) {
        await tx.payment.updateMany({
          where: { id: payment.id, tenantId },
          data: {
            reference: `[CANCELLED] ${payment.reference || ''}`.trim(),
          },
        });
      }

      const updateResult = await tx.invoice.updateMany({
        where: { id: invoice.id, tenantId },
        data: {
          status: 'CANCELLED',
          paymentStatus: 'CANCELLED',
          // Zero out financial fields so reporting queries are consistent.
          amountPaid: 0,
          balanceDue: 0,
          cancelledAt: new Date(),
          cancelReason:
            data?.reason !== undefined
              ? String(data.reason || '').trim() || null
              : null,
          cancelledById: actor?.id || null,
        },
      });

      if (updateResult.count === 0) {
        throw new NotFoundException('Invoice not found or unauthorized');
      }

      const updated = (await tx.invoice.findFirst({
        where: { id: invoice.id, tenantId },
        include: {
          customer: true,
          items: true,
          payments: true,
        },
      }))!;

      return updated;
    });
  }

  async setCancelledInvoicePaidToCredit(
    tenantId: string,
    id: string,
    data: { amountPaid: number; paymentMode?: string },
  ) {
    const round = (val: number) =>
      Math.round((val + Number.EPSILON) * 100) / 100;

    return this.prisma.$transaction(async (tx) => {
      const invoice = await tx.invoice.findFirst({
        where: { id, tenantId },
      });

      if (!invoice) {
        throw new NotFoundException('Invoice not found');
      }

      if (String(invoice.status || '').toUpperCase() !== 'CANCELLED') {
        throw new BadRequestException(
          'Paid-to-credit can be updated only for cancelled invoices',
        );
      }

      const invoiceTotal = round(Number(invoice.grandTotal || 0));
      const nextAmountPaid = round(Number(data?.amountPaid ?? 0));

      if (!Number.isFinite(nextAmountPaid) || nextAmountPaid < 0) {
        throw new BadRequestException(
          'Paid-to-credit amount must be zero or greater',
        );
      }

      if (nextAmountPaid > invoiceTotal + 0.009) {
        throw new BadRequestException(
          'Paid-to-credit amount cannot exceed invoice total',
        );
      }

      if (invoice.customerId && nextAmountPaid > 0) {
        const existingAdjustment = await tx.customerLedger.findFirst({
          where: {
            tenantId,
            customerId: invoice.customerId,
            type: 'CREDIT',
            refType: 'ADJUSTMENT',
            refId: invoice.id,
          },
          select: { id: true },
        });

        if (!existingAdjustment) {
          await this.ledgerService.addEntryUsingTransaction(tx, {
            tenantId,
            customerId: invoice.customerId,
            type: 'CREDIT',
            refType: 'ADJUSTMENT',
            refId: invoice.id,
            amount: invoiceTotal,
            description: `Cancellation of ${invoice.number}`,
            date: new Date(),
          });
        }
      }

      const updateResult = await tx.invoice.updateMany({
        where: { id: invoice.id, tenantId },
        data: {
          amountPaid: nextAmountPaid,
          ...(data?.paymentMode !== undefined
            ? {
                paymentMode:
                  String(data.paymentMode || '').trim() || invoice.paymentMode,
              }
            : {}),
          paymentStatus: 'CANCELLED',
        },
      });

      if (updateResult.count === 0) {
        throw new NotFoundException('Invoice not found or unauthorized');
      }

      return (await tx.invoice.findFirst({
        where: { id: invoice.id, tenantId },
        include: {
          customer: true,
          items: true,
          payments: true,
        },
      }))!;
    });
  }

  private async resolveInventoryItemIdsFromPayload(
    tenantId: string,
    rawItems: any[],
  ) {
    if (!Array.isArray(rawItems) || rawItems.length === 0) {
      return {
        itemIds: [] as string[],
        unresolved: [] as Array<{ label: string }>,
      };
    }

    const directItemIds = Array.from(
      new Set(
        rawItems
          .map((row) => String(row?.itemId || row?.id || '').trim())
          .filter((value) => this.isUuid(value)),
      ),
    );
    const skuCandidates = Array.from(
      new Set(
        rawItems.map((row) => String(row?.sku || '').trim()).filter(Boolean),
      ),
    );

    const [directItems, skuItems] = await Promise.all([
      directItemIds.length > 0
        ? this.prisma.item.findMany({
            where: {
              tenantId,
              id: { in: directItemIds },
            },
            select: { id: true },
          })
        : Promise.resolve<Array<{ id: string }>>([]),
      skuCandidates.length > 0
        ? this.prisma.item.findMany({
            where: {
              tenantId,
              sku: { in: skuCandidates },
            },
            select: { id: true, sku: true },
          })
        : Promise.resolve<Array<{ id: string; sku: string | null }>>([]),
    ]);

    const validDirectIds = new Set(directItems.map((row) => row.id));
    const skuMap = new Map(
      skuItems
        .filter((row) => Boolean(row.sku))
        .map((row) => [String(row.sku), row.id]),
    );

    const resolved = new Set<string>();
    const unresolved: Array<{ label: string }> = [];

    for (const row of rawItems) {
      const directId = String(row?.itemId || row?.id || '').trim();
      if (directId && validDirectIds.has(directId)) {
        resolved.add(directId);
        continue;
      }

      const sku = String(row?.sku || '').trim();
      if (sku && skuMap.has(sku)) {
        resolved.add(String(skuMap.get(sku)));
        continue;
      }

      unresolved.push({
        label: String(row?.name || row?.description || row?.sku || 'Unknown'),
      });
    }

    return {
      itemIds: Array.from(resolved),
      unresolved,
    };
  }

  async getBranchStockAvailability(tenantId: string, body: any) {
    const fromRequest: string[] = Array.isArray(body?.itemIds)
      ? body.itemIds
          .map((id: unknown) => String(id || '').trim())
          .filter(Boolean)
      : [];

    let itemIds = Array.from(new Set(fromRequest));
    let unresolved: Array<{ label: string }> = [];
    if (itemIds.length === 0 && Array.isArray(body?.items)) {
      const resolved = await this.resolveInventoryItemIdsFromPayload(
        tenantId,
        body.items,
      );
      itemIds = resolved.itemIds;
      unresolved = resolved.unresolved;
    }

    const availability =
      await this.branchInventoryService.getStockAvailabilityAcrossBranches(
        tenantId,
        itemIds,
      );

    return {
      ...availability,
      unresolved,
    };
  }

  async getInvoiceRoutingDecision(
    tenantId: string,
    body: any,
    actor?: { id?: string; role?: string },
  ) {
    if (!actor?.id) {
      throw new BadRequestException(
        'Authenticated user context is required for routing',
      );
    }

    const items = Array.isArray(body?.items) ? body.items : [];
    const stockRequirements = this.buildStockRequirementMap(
      items.map((item) => ({
        itemId: this.isUuid(String(item?.itemId || item?.id || '').trim())
          ? String(item?.itemId || item?.id || '').trim()
          : null,
        quantity: item?.quantity,
      })),
    );

    if (stockRequirements.size === 0) {
      throw new BadRequestException('Provide at least one inventory item');
    }

    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { address: true, street: true, city: true, state: true },
    });
    const legacyAddressParts = [tenant?.street, tenant?.city, tenant?.state]
      .map((part) => part?.trim())
      .filter((part): part is string => Boolean(part));
    const branchAddress =
      tenant?.address?.trim() || legacyAddressParts.join(', ') || undefined;

    const issuingBranchId =
      await this.tenantAccountsService.resolveBranchForBilling(
        tenantId,
        actor.id,
        body?.branchId,
        { fallbackAddress: branchAddress },
      );

    return this.branchInventoryService.getRoutingDecision(
      tenantId,
      issuingBranchId,
      stockRequirements,
    );
  }

  async createWithRouting(
    tenantId: string,
    data: any,
    actor?: { id?: string; role?: string },
  ) {
    const routing =
      data?.routing && typeof data.routing === 'object' ? data.routing : {};
    const action = String(routing.action || routing.mode || '')
      .trim()
      .toUpperCase();

    if (!action || action === 'SINGLE_INVOICE') {
      return this.create(tenantId, data, actor);
    }

    if (action === 'TRANSFER') {
      const transferPayload =
        routing.transfer && typeof routing.transfer === 'object'
          ? routing.transfer
          : {};
      const transferItems = Array.isArray(transferPayload.items)
        ? transferPayload.items
        : [];
      if (transferItems.length === 0) {
        throw new BadRequestException(
          'routing.transfer.items is required for transfer routing',
        );
      }

      const transfer = await this.branchInventoryService.createStockTransfer(
        tenantId,
        {
          fromBranchId: transferPayload.fromBranchId,
          toBranchId: data?.branchId || transferPayload.toBranchId,
          reason:
            String(transferPayload.reason || '').trim() ||
            'Auto transfer for invoice fulfillment',
          autoReceive:
            transferPayload.autoReceive === undefined
              ? true
              : Boolean(transferPayload.autoReceive),
          items: transferItems,
        },
        actor,
      );

      const invoice = await this.create(tenantId, data, actor);
      return {
        mode: 'TRANSFER',
        transfer,
        invoice,
      };
    }

    if (action === 'MULTI_INVOICE') {
      const items = Array.isArray(data?.items) ? data.items : [];
      if (items.length === 0) {
        throw new BadRequestException('At least one item is required');
      }

      const grouped = new Map<string, any[]>();
      for (const row of items) {
        const branchId = String(
          row?.fulfillmentBranchId || row?.branchId || data?.branchId || '',
        ).trim();
        if (!branchId) {
          throw new BadRequestException(
            'Each line item requires fulfillmentBranchId for multi invoice mode',
          );
        }
        const branchLines = grouped.get(branchId) || [];
        const {
          fulfillmentBranchId,
          branchId: lineBranchId,
          ...invoiceLine
        } = row || {};
        void fulfillmentBranchId;
        void lineBranchId;
        branchLines.push(invoiceLine);
        grouped.set(branchId, branchLines);
      }

      if (grouped.size < 2) {
        throw new BadRequestException(
          'Multi invoice mode requires at least two fulfillment branches',
        );
      }

      const createdInvoices: any[] = [];
      for (const [branchId, branchItems] of grouped.entries()) {
        const created = await this.create(
          tenantId,
          {
            ...data,
            branchId,
            items: branchItems,
            amountPaid: 0,
            creditsUsed: 0,
            routing: undefined,
          },
          actor,
        );
        createdInvoices.push(created);
      }

      return {
        mode: 'MULTI_INVOICE',
        invoiceCount: createdInvoices.length,
        invoices: createdInvoices,
      };
    }

    throw new BadRequestException('Invalid routing action');
  }

  async createStockTransfer(
    tenantId: string,
    data: any,
    actor?: { id?: string },
  ) {
    return this.branchInventoryService.createStockTransfer(
      tenantId,
      data,
      actor,
    );
  }

  async receiveStockTransfer(
    tenantId: string,
    transferId: string,
    actor?: { id?: string },
  ) {
    return this.branchInventoryService.receiveStockTransfer(
      tenantId,
      transferId,
      actor,
    );
  }

  async listStockTransfers(tenantId: string, query: any) {
    return this.branchInventoryService.listStockTransfers(tenantId, query);
  }

  async findAll(tenantId: string, search?: string) {
    const where: any = { tenantId };
    if (search) {
      where.OR = [
        { number: { contains: search, mode: 'insensitive' } },
        { customer: { name: { contains: search, mode: 'insensitive' } } },
      ];
    }
    return this.prisma.invoice.findMany({
      where,
      include: { customer: true, items: true, payments: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(tenantId: string, id: string) {
    const invoice = await this.prisma.invoice.findFirst({
      where: { id, tenantId },
      include: { customer: true, items: true, payments: true },
    });
    if (!invoice) return null;

    const invoiceAttachments = this.parseStoredInvoiceAttachments(
      invoice.paymentTerms,
    );
    const poReferences = this.parseStoredInvoicePoReferences(
      invoice.paymentTerms,
      invoice.poNumber,
      invoiceAttachments,
    );
    const compliance = this.parseInvoiceComplianceMetadata(
      invoice.paymentTerms,
    );

    return {
      ...invoice,
      invoiceAttachments,
      poReferences,
      compliance,
    };
  }

  async shareInvoice(
    tenantId: string,
    invoiceId: string,
    data: ShareInvoiceDto,
    actor?: { id?: string },
  ) {
    if (!tenantId) {
      throw new BadRequestException('Tenant context is required');
    }

    const invoice = await this.prisma.invoice.findFirst({
      where: { id: invoiceId, tenantId },
      include: {
        customer: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
          },
        },
        tenant: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    if (!invoice) {
      throw new NotFoundException('Invoice not found');
    }

    const config =
      await this.tenantAccountsService.getMessagingDeliveryConfig(tenantId);
    if (!config) {
      throw new BadRequestException(
        'Tenant messaging is not configured. Configure email/WhatsApp in settings first.',
      );
    }

    const channels: Array<'EMAIL' | 'WHATSAPP'> =
      data.channels && data.channels.length > 0
        ? data.channels
        : ['EMAIL', 'WHATSAPP'];

    const emailTarget = data.customerEmail || invoice.customer?.email || null;
    const phoneTarget = data.customerPhone || invoice.customer?.phone || null;
    const message = this.buildInvoiceShareText(
      invoice,
      invoice.tenant.name,
      data.message,
    );

    const results: Array<{
      channel: 'EMAIL' | 'WHATSAPP';
      status: 'SUCCESS' | 'FAILED' | 'SKIPPED';
      provider: string;
      recipient: string | null;
      error?: string;
    }> = [];

    const logs: Prisma.InvoiceShareLogCreateManyInput[] = [];

    for (const channel of channels) {
      if (channel === 'EMAIL') {
        if (!emailTarget) {
          results.push({
            channel,
            status: 'SKIPPED',
            provider: config.emailMode,
            recipient: null,
            error: 'Customer email is missing',
          });
          continue;
        }

        if (!config.emailEnabled || config.emailMode === 'NONE') {
          results.push({
            channel,
            status: 'SKIPPED',
            provider: config.emailMode,
            recipient: emailTarget,
            error: 'Tenant email channel is disabled',
          });
          continue;
        }

        try {
          const provider = await this.sendInvoiceEmail(
            emailTarget,
            {
              emailMode: config.emailMode,
              emailFromName: config.emailFromName,
              emailFromAddress: config.emailFromAddress,
              emailReplyTo: config.emailReplyTo,
              emailSubjectPrefix: config.emailSubjectPrefix,
              emailWebhookUrl: config.emailWebhookUrl,
              emailApiKey: config.emailApiKey,
            },
            {
              tenantId,
              tenantName: invoice.tenant.name,
              invoiceId: invoice.id,
              invoiceNumber: invoice.number,
              message,
            },
          );

          results.push({
            channel,
            status: 'SUCCESS',
            provider,
            recipient: emailTarget,
          });
          logs.push({
            tenantId,
            invoiceId: invoice.id,
            channel: MessagingChannel.EMAIL,
            provider,
            recipient: emailTarget,
            status: DeliveryStatus.SUCCESS,
            metadata: {
              actorUserId: actor?.id || null,
            },
          });
        } catch (error: any) {
          const errMsg =
            error instanceof Error ? error.message : 'Email send failed';
          results.push({
            channel,
            status: 'FAILED',
            provider: config.emailMode,
            recipient: emailTarget,
            error: errMsg,
          });
          logs.push({
            tenantId,
            invoiceId: invoice.id,
            channel: MessagingChannel.EMAIL,
            provider: config.emailMode,
            recipient: emailTarget,
            status: DeliveryStatus.FAILED,
            errorMessage: errMsg,
            metadata: {
              actorUserId: actor?.id || null,
            },
          });
        }
      }

      if (channel === 'WHATSAPP') {
        if (!phoneTarget) {
          results.push({
            channel,
            status: 'SKIPPED',
            provider: config.whatsappMode,
            recipient: null,
            error: 'Customer phone is missing',
          });
          continue;
        }

        if (!config.whatsappEnabled || config.whatsappMode === 'NONE') {
          results.push({
            channel,
            status: 'SKIPPED',
            provider: config.whatsappMode,
            recipient: phoneTarget,
            error: 'Tenant WhatsApp channel is disabled',
          });
          continue;
        }

        try {
          const sent = await this.sendInvoiceWhatsApp(
            phoneTarget,
            {
              whatsappMode: config.whatsappMode,
              whatsappWebhookUrl: config.whatsappWebhookUrl,
              whatsappToken: config.whatsappToken,
              whatsappPhoneNumberId: config.whatsappPhoneNumberId,
              whatsappDefaultCountryCode: config.whatsappDefaultCountryCode,
            },
            {
              tenantId,
              tenantName: invoice.tenant.name,
              invoiceId: invoice.id,
              invoiceNumber: invoice.number,
              message,
            },
          );

          results.push({
            channel,
            status: 'SUCCESS',
            provider: sent.provider,
            recipient: sent.recipient,
          });
          logs.push({
            tenantId,
            invoiceId: invoice.id,
            channel: MessagingChannel.WHATSAPP,
            provider: sent.provider,
            recipient: sent.recipient,
            status: DeliveryStatus.SUCCESS,
            metadata: {
              actorUserId: actor?.id || null,
            },
          });
        } catch (error: any) {
          const errMsg =
            error instanceof Error ? error.message : 'WhatsApp send failed';
          const normalizedRecipient =
            this.normalizePhoneForWhatsApp(
              phoneTarget,
              config.whatsappDefaultCountryCode || '91',
            ) || phoneTarget;
          results.push({
            channel,
            status: 'FAILED',
            provider: config.whatsappMode,
            recipient: normalizedRecipient,
            error: errMsg,
          });
          logs.push({
            tenantId,
            invoiceId: invoice.id,
            channel: MessagingChannel.WHATSAPP,
            provider: config.whatsappMode,
            recipient: normalizedRecipient,
            status: DeliveryStatus.FAILED,
            errorMessage: errMsg,
            metadata: {
              actorUserId: actor?.id || null,
            },
          });
        }
      }
    }

    if (logs.length > 0) {
      await this.prisma.invoiceShareLog.createMany({ data: logs });
    }

    const successCount = results.filter(
      (row) => row.status === 'SUCCESS',
    ).length;
    const failureCount = results.filter(
      (row) => row.status === 'FAILED',
    ).length;
    const skippedCount = results.filter(
      (row) => row.status === 'SKIPPED',
    ).length;

    return {
      invoiceId: invoice.id,
      invoiceNumber: invoice.number,
      tenantId,
      customerId: invoice.customer?.id || null,
      results,
      successCount,
      failureCount,
      skippedCount,
    };
  }

  async createInvoiceShareLink(tenantId: string, invoiceId: string) {
    if (!tenantId) {
      throw new BadRequestException('Tenant context is required');
    }

    const invoice = await this.prisma.invoice.findFirst({
      where: { id: invoiceId, tenantId },
      select: { id: true, number: true, status: true },
    });

    if (!invoice) {
      throw new NotFoundException('Invoice not found');
    }

    const ttlSeconds = Math.max(
      300,
      Number(process.env.INVOICE_SHARE_LINK_TTL_SECONDS || 7 * 24 * 60 * 60),
    );
    const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
    const token = this.signInvoiceShareToken({
      v: 1,
      tenantId,
      invoiceId: invoice.id,
      exp,
    });

    const webBase =
      String(process.env.WEB_PUBLIC_URL || '').trim() ||
      String(process.env.FRONTEND_URL || '').trim() ||
      String(process.env.APP_WEB_URL || '').trim();
    const publicPath = `/invoice/shared/${token}`;

    return {
      invoiceId: invoice.id,
      invoiceNumber: invoice.number,
      status: invoice.status,
      token,
      publicPath,
      publicUrl: webBase ? `${webBase.replace(/\/+$/, '')}${publicPath}` : null,
      expiresAt: new Date(exp * 1000).toISOString(),
    };
  }

  async getPublicInvoiceByShareToken(token: string) {
    const payload = this.verifyInvoiceShareToken(token);

    const invoice = await this.prisma.invoice.findFirst({
      where: { id: payload.invoiceId, tenantId: payload.tenantId },
      include: {
        customer: true,
        items: true,
        tenant: {
          select: {
            name: true,
            address: true,
            street: true,
            city: true,
            state: true,
            stateCode: true,
            gstin: true,
            profileImageUrl: true,
            businessConfig: true,
          },
        },
        branch: {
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
        },
      },
    });

    if (!invoice) {
      throw new NotFoundException('Invoice not found');
    }

    const resolvedPaymentProfile = resolvePaymentProfile({
      tenantBusinessConfig: invoice.tenant.businessConfig,
      branch: invoice.branch,
      fallbackPayeeName: invoice.tenant.name,
    });

    const sellerAddress =
      invoice.tenant.address?.trim() ||
      [invoice.tenant.street, invoice.tenant.city, invoice.tenant.state]
        .map((part) => String(part || '').trim())
        .filter(Boolean)
        .join(', ');

    return {
      invoice: {
        ...invoice,
      },
      shopDetails: {
        name: invoice.tenant.name || '',
        address: sellerAddress || '',
        gstin: invoice.tenant.gstin || '',
        stateCode: invoice.tenant.stateCode || '',
        profileImageUrl: invoice.tenant.profileImageUrl || '',
        paymentProfile: resolvedPaymentProfile,
        bankDetails: toLegacyBankDetails(resolvedPaymentProfile.bankDetails),
      },
      expiresAt: new Date(payload.exp * 1000).toISOString(),
    };
  }
}
