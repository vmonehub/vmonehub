import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as XLSX from 'xlsx';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { inflateRawSync, inflateSync } from 'node:zlib';
import { InventoryTxnType, Prisma } from '@prisma/client';
import { BranchInventoryService } from '../branch-inventory/branch-inventory.service';
import { PrismaService } from '../../../core/prisma/prisma.service';
import { StorageService } from '../../../core/storage/storage.service';

type ExtractedPurchaseItemDraft = {
  name: string;
  hsnCode: string;
  qty: number;
  unitPrice: number;
  taxRate: number;
  taxAmount: number;
  total: number;
  matchedItemId?: string | null;
  matchedItemName?: string | null;
  matchReason?: string | null;
  matchScore?: number;
};

type OcrItemAliasEntry = {
  alias: string;
  normalized: string;
  itemId: string;
  hsnCode?: string;
  hits?: number;
  updatedAt?: string;
};

type OcrUnknownItemLabelEntry = {
  text: string;
  normalized: string;
  hsnCode?: string;
  supplierName?: string;
  seenCount: number;
  firstSeenAt?: string;
  lastSeenAt?: string;
};

type OcrPipelineResult = {
  text: string;
  confidence: number;
  enginesTried: string[];
  enginesUsed: string[];
  warnings: string[];
  bestEngine: string | null;
  // New structured Antigravity OCR Kit outputs
  docType?: string;
  supplier?: { name?: string; gstin?: string; address?: string };
  recipient?: { name?: string; gstin?: string; address?: string };
  invoice?: { number?: string; date?: string; placeOfSupply?: string };
  items?: Array<{
    description?: string;
    hsn?: string;
    qty?: number;
    unit?: string;
    rate?: number;
    taxable?: number;
    cgst?: number;
    sgst?: number;
    igst?: number;
    total?: number;
  }>;
  summary?: {
    taxable?: number;
    cgst?: number;
    sgst?: number;
    igst?: number;
    total?: number;
    grandTotal?: number;
  };
  rawTables?: string[][][];
};

type ExtractionQualityResult = {
  passed: boolean;
  score: number;
  reasons: string[];
};

type ItemExtractionMode = 'TABLE' | 'HEURISTIC' | 'NONE';
type ExtractionQualityStatus = 'PASS' | 'REVIEW_REQUIRED';

@Injectable()
export class PurchasesService {
  constructor(
    private prisma: PrismaService,
    private branchInventoryService: BranchInventoryService,
    private storageService: StorageService,
  ) {}

  private roundMoney(value: number) {
    if (!Number.isFinite(value)) return 0;
    return Math.round((value + Number.EPSILON) * 100) / 100;
  }

  private roundQty(value: number) {
    if (!Number.isFinite(value)) return 0;
    return Math.round((value + Number.EPSILON) * 1000) / 1000;
  }

  private normalizePurchaseStatus(
    value: unknown,
  ): 'DRAFT' | 'PENDING' | 'PAID' | 'PARTIAL' | 'UNPAID' | 'OVERDUE' | null {
    const normalized = String(value || '')
      .trim()
      .toUpperCase();
    if (
      normalized === 'DRAFT' ||
      normalized === 'PENDING' ||
      normalized === 'PAID' ||
      normalized === 'PARTIAL' ||
      normalized === 'UNPAID' ||
      normalized === 'OVERDUE'
    ) {
      return normalized;
    }
    return null;
  }

  private resolvePurchasePaymentSnapshot(params: {
    totalAmount: number;
    fallbackPaidAmount: number;
    fallbackStatus?: string;
    explicitPaidAmount?: unknown;
    incrementalPaidAmount?: unknown;
    explicitStatus?: unknown;
  }): {
    paidAmount: number;
    balanceDue: number;
    status: 'PAID' | 'PARTIAL' | 'UNPAID' | 'DRAFT';
  } {
    const totalAmountRaw = Number(params.totalAmount);
    const totalAmount = Number.isFinite(totalAmountRaw)
      ? Math.max(0, totalAmountRaw)
      : 0;

    const explicitPaidRaw = Number(params.explicitPaidAmount);
    const hasExplicitPaid = Number.isFinite(explicitPaidRaw);
    const incrementalPaidRaw = Number(params.incrementalPaidAmount);
    const hasIncrementalPaid = Number.isFinite(incrementalPaidRaw);
    const fallbackPaidRaw = Number(params.fallbackPaidAmount);
    const fallbackPaidAmount = Number.isFinite(fallbackPaidRaw)
      ? Math.max(0, fallbackPaidRaw)
      : 0;

    let paidAmount = fallbackPaidAmount;
    if (hasExplicitPaid) {
      paidAmount = Math.max(0, explicitPaidRaw);
    } else if (hasIncrementalPaid) {
      paidAmount = Math.max(0, fallbackPaidAmount + incrementalPaidRaw);
    }

    // Determine target status.
    // If explicitStatus is provided, use it.
    // Otherwise, if current (fallback) status was DRAFT, stick to DRAFT.
    const normalizedExplicit = this.normalizePurchaseStatus(
      params.explicitStatus,
    );
    const currentStatus = this.normalizePurchaseStatus(params.fallbackStatus);

    const targetStatus = normalizedExplicit || currentStatus;

    if (targetStatus === 'DRAFT') {
      const draftBalance = this.roundMoney(
        Math.max(0, totalAmount - Number(paidAmount || 0)),
      );
      return {
        paidAmount: Number(paidAmount || 0),
        balanceDue: draftBalance,
        status: 'DRAFT',
      };
    }

    if (normalizedExplicit === 'PAID') {
      paidAmount = totalAmount;
    } else if (normalizedExplicit === 'UNPAID') {
      paidAmount = 0;
    }

    if (totalAmount > 0) {
      paidAmount = Math.min(paidAmount, totalAmount);
    }
    paidAmount = this.roundMoney(paidAmount);

    const balanceDue = this.roundMoney(Math.max(0, totalAmount - paidAmount));

    let status: 'PAID' | 'PARTIAL' | 'UNPAID' | 'DRAFT' = 'UNPAID';
    if (paidAmount <= 0) {
      status = 'UNPAID';
    } else if (totalAmount <= 0 || balanceDue <= 0.01) {
      status = 'PAID';
    } else {
      status = 'PARTIAL';
    }

    return {
      paidAmount,
      balanceDue,
      status,
    };
  }

  private calculateMovingAverageCost(
    currentQty: number,
    currentUnitCost: number,
    incomingQty: number,
    incomingUnitCost: number,
  ): number | null {
    const safeCurrentQty = Number.isFinite(currentQty)
      ? Math.max(0, currentQty)
      : 0;
    const safeIncomingQty = Number.isFinite(incomingQty)
      ? Math.max(0, incomingQty)
      : 0;
    const safeCurrentUnitCost = Number.isFinite(currentUnitCost)
      ? Math.max(0, currentUnitCost)
      : 0;
    const safeIncomingUnitCost = Number.isFinite(incomingUnitCost)
      ? Math.max(0, incomingUnitCost)
      : 0;

    const totalQty = safeCurrentQty + safeIncomingQty;
    if (totalQty <= 0) return null;

    const weightedCost =
      (safeCurrentQty * safeCurrentUnitCost +
        safeIncomingQty * safeIncomingUnitCost) /
      totalQty;
    return this.roundMoney(weightedCost);
  }

  private normalizeOptionalText(value: unknown): string | null {
    const normalized = String(value || '').trim();
    return normalized.length > 0 ? normalized : null;
  }

  private normalizeOptionalDate(value: unknown): Date | null {
    if (!value) return null;
    const parsed = new Date(value as any);
    if (Number.isNaN(parsed.getTime())) return null;
    return parsed;
  }

  private normalizeCellText(value: unknown): string {
    return String(value ?? '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  private normalizeLookup(value: unknown): string {
    return String(value ?? '')
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '');
  }

  private parseBusinessConfigObject(value: unknown): Record<string, any> {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
    return { ...(value as Record<string, any>) };
  }

  private parseOcrAliases(value: unknown): OcrItemAliasEntry[] {
    if (!Array.isArray(value)) return [];
    const aliases: OcrItemAliasEntry[] = [];
    for (const raw of value) {
      if (!raw || typeof raw !== 'object') continue;
      const alias = this.normalizeCellText(raw.alias || raw.text);
      const normalized = this.normalizeLookup(raw.normalized || alias);
      const itemId = this.normalizeCellText(raw.itemId);
      if (!alias || !normalized || !itemId) continue;
      aliases.push({
        alias,
        normalized,
        itemId,
        hsnCode: this.normalizeCellText(raw.hsnCode || ''),
        hits: Number(raw.hits || 0),
        updatedAt: this.normalizeCellText(raw.updatedAt || ''),
      });
    }
    return aliases;
  }

  private parseUnknownOcrLabels(value: unknown): OcrUnknownItemLabelEntry[] {
    if (!Array.isArray(value)) return [];
    const labels: OcrUnknownItemLabelEntry[] = [];
    for (const raw of value) {
      if (!raw || typeof raw !== 'object') continue;
      const text = this.normalizeCellText(raw.text || raw.alias);
      const normalized = this.normalizeLookup(raw.normalized || text);
      if (!text || !normalized) continue;
      labels.push({
        text,
        normalized,
        hsnCode: this.normalizeCellText(raw.hsnCode || ''),
        supplierName: this.normalizeCellText(raw.supplierName || ''),
        seenCount: Math.max(1, Number(raw.seenCount || 1)),
        firstSeenAt: this.normalizeCellText(raw.firstSeenAt || ''),
        lastSeenAt: this.normalizeCellText(raw.lastSeenAt || ''),
      });
    }
    return labels;
  }

  private nameSimilarityScore(a: string, b: string): number {
    const aNorm = this.normalizeLookup(a);
    const bNorm = this.normalizeLookup(b);
    if (!aNorm || !bNorm) return 0;
    if (aNorm === bNorm) return 1;
    if (aNorm.includes(bNorm) || bNorm.includes(aNorm)) return 0.9;

    const toTokens = (value: string) =>
      new Set(
        String(value || '')
          .toLowerCase()
          .split(/[^a-z0-9]+/g)
          .map((token) => token.trim())
          .filter((token) => token.length >= 3),
      );

    const tokensA = toTokens(a);
    const tokensB = toTokens(b);
    if (tokensA.size === 0 || tokensB.size === 0) return 0;
    let intersection = 0;
    for (const token of tokensA) {
      if (tokensB.has(token)) intersection += 1;
    }
    const union = new Set([...Array.from(tokensA), ...Array.from(tokensB)])
      .size;
    return union > 0 ? intersection / union : 0;
  }

  private enrichItemsWithInventoryMatches(
    items: ExtractedPurchaseItemDraft[],
    inventoryItems: Array<{ id: string; name: string; hsnCode: string | null }>,
    aliases: OcrItemAliasEntry[],
  ): { items: ExtractedPurchaseItemDraft[]; unmatchedNames: string[] } {
    const byId = new Map(inventoryItems.map((item) => [item.id, item]));
    const byName = new Map<
      string,
      Array<{ id: string; name: string; hsnCode: string | null }>
    >();
    const byHsn = new Map<
      string,
      Array<{ id: string; name: string; hsnCode: string | null }>
    >();
    const aliasByNormalized = new Map<string, OcrItemAliasEntry>();

    for (const alias of aliases) {
      if (!alias.normalized || !alias.itemId) continue;
      aliasByNormalized.set(alias.normalized, alias);
    }

    for (const item of inventoryItems) {
      const nameKey = this.normalizeLookup(item.name);
      if (nameKey) {
        const prev = byName.get(nameKey) || [];
        prev.push(item);
        byName.set(nameKey, prev);
      }
      const hsnKey = this.normalizeLookup(item.hsnCode || '');
      if (hsnKey) {
        const prev = byHsn.get(hsnKey) || [];
        prev.push(item);
        byHsn.set(hsnKey, prev);
      }
    }

    const unmatchedNames: string[] = [];
    const enriched = items.map((item) => {
      const normalizedName = this.normalizeLookup(item.name);
      const normalizedHsn = this.normalizeLookup(item.hsnCode || '');

      let matchedItem: {
        id: string;
        name: string;
        hsnCode: string | null;
      } | null = null;
      let matchReason: string | null = null;
      let matchScore = 0;

      const aliasMatch = normalizedName
        ? aliasByNormalized.get(normalizedName)
        : null;
      if (aliasMatch) {
        const aliasItem = byId.get(aliasMatch.itemId);
        if (aliasItem) {
          matchedItem = aliasItem;
          matchReason = 'alias';
          matchScore = 1;
        }
      }

      if (!matchedItem && normalizedName) {
        const exactByName = byName.get(normalizedName) || [];
        if (exactByName.length === 1) {
          matchedItem = exactByName[0];
          matchReason = 'name_exact';
          matchScore = 0.99;
        }
      }

      if (!matchedItem && normalizedHsn) {
        const exactByHsn = byHsn.get(normalizedHsn) || [];
        if (exactByHsn.length === 1) {
          matchedItem = exactByHsn[0];
          matchReason = 'hsn_exact';
          matchScore = 0.95;
        }
      }

      if (!matchedItem && item.name) {
        let best: { id: string; name: string; hsnCode: string | null } | null =
          null;
        let bestScore = 0;
        for (const candidate of inventoryItems) {
          let score = this.nameSimilarityScore(item.name, candidate.name);
          if (score <= 0) continue;
          const candidateHsn = this.normalizeLookup(candidate.hsnCode || '');
          if (normalizedHsn && candidateHsn && normalizedHsn === candidateHsn) {
            score += 0.08;
          }
          if (score > bestScore) {
            bestScore = score;
            best = candidate;
          }
        }
        if (best && bestScore >= 0.72) {
          matchedItem = best;
          matchReason = 'name_fuzzy';
          matchScore = this.roundMoney(Math.min(0.99, bestScore));
        }
      }

      if (!matchedItem && item.name) {
        const candidateName = this.normalizeCellText(item.name);
        if (candidateName && !unmatchedNames.includes(candidateName)) {
          unmatchedNames.push(candidateName);
        }
      }

      return {
        ...item,
        matchedItemId: matchedItem?.id || null,
        matchedItemName: matchedItem?.name || null,
        matchReason,
        matchScore: matchedItem ? matchScore : 0,
      };
    });

    return { items: enriched, unmatchedNames };
  }

  private async applyOcrItemLearning(
    tx: any,
    tenantId: string,
    rows: Array<{
      name: string;
      hsnCode?: string;
      itemId: string | null;
      supplierName?: string | null;
    }>,
  ) {
    if (!rows || rows.length === 0) return;

    const tenant = await tx.tenant.findUnique({
      where: { id: tenantId },
      select: { businessConfig: true },
    });
    if (!tenant) return;

    const now = new Date().toISOString();
    const config = this.parseBusinessConfigObject(tenant.businessConfig);
    const aliases = this.parseOcrAliases(config.ocrItemAliases);
    const unknowns = this.parseUnknownOcrLabels(config.ocrUnknownItemLabels);

    for (const row of rows) {
      const rawName = this.normalizeCellText(row.name);
      const normalized = this.normalizeLookup(rawName);
      if (!rawName || !normalized) continue;

      if (row.itemId) {
        const existingAlias = aliases.find(
          (entry) => entry.normalized === normalized,
        );
        if (existingAlias) {
          existingAlias.itemId = row.itemId;
          existingAlias.alias = rawName;
          existingAlias.hsnCode = this.normalizeCellText(
            row.hsnCode || existingAlias.hsnCode || '',
          );
          existingAlias.hits = Math.max(1, Number(existingAlias.hits || 0) + 1);
          existingAlias.updatedAt = now;
        } else {
          aliases.push({
            alias: rawName,
            normalized,
            itemId: row.itemId,
            hsnCode: this.normalizeCellText(row.hsnCode || ''),
            hits: 1,
            updatedAt: now,
          });
        }
        for (let i = unknowns.length - 1; i >= 0; i--) {
          if (unknowns[i].normalized === normalized) unknowns.splice(i, 1);
        }
      } else {
        const existingUnknown = unknowns.find(
          (entry) => entry.normalized === normalized,
        );
        if (existingUnknown) {
          existingUnknown.seenCount = Math.max(
            1,
            Number(existingUnknown.seenCount || 1) + 1,
          );
          existingUnknown.lastSeenAt = now;
          if (!existingUnknown.hsnCode && row.hsnCode) {
            existingUnknown.hsnCode = this.normalizeCellText(row.hsnCode);
          }
          if (!existingUnknown.supplierName && row.supplierName) {
            existingUnknown.supplierName = this.normalizeCellText(
              row.supplierName,
            );
          }
        } else {
          unknowns.push({
            text: rawName,
            normalized,
            hsnCode: this.normalizeCellText(row.hsnCode || ''),
            supplierName: this.normalizeCellText(row.supplierName || ''),
            seenCount: 1,
            firstSeenAt: now,
            lastSeenAt: now,
          });
        }
      }
    }

    const dedupAliasByNormalized = new Map<string, OcrItemAliasEntry>();
    for (const alias of aliases) {
      if (!alias.normalized || !alias.itemId) continue;
      const existing = dedupAliasByNormalized.get(alias.normalized);
      if (!existing || Number(alias.hits || 0) >= Number(existing.hits || 0)) {
        dedupAliasByNormalized.set(alias.normalized, alias);
      }
    }

    const dedupUnknownByNormalized = new Map<
      string,
      OcrUnknownItemLabelEntry
    >();
    for (const unknown of unknowns) {
      if (!unknown.normalized) continue;
      const existing = dedupUnknownByNormalized.get(unknown.normalized);
      if (
        !existing ||
        Number(unknown.seenCount || 0) >= Number(existing.seenCount || 0)
      ) {
        dedupUnknownByNormalized.set(unknown.normalized, unknown);
      }
    }

    config.ocrItemAliases = Array.from(dedupAliasByNormalized.values())
      .sort((a, b) => Number(b.hits || 0) - Number(a.hits || 0))
      .slice(0, 500);
    config.ocrUnknownItemLabels = Array.from(dedupUnknownByNormalized.values())
      .sort((a, b) => Number(b.seenCount || 0) - Number(a.seenCount || 0))
      .slice(0, 500);

    await tx.tenant.update({
      where: { id: tenantId },
      data: { businessConfig: config },
    });
  }

  private toAmount(value: unknown): number {
    if (typeof value === 'number' && Number.isFinite(value)) {
      return this.isReasonableAmount(value) ? value : 0;
    }
    const normalized = String(value ?? '')
      .trim()
      .replace(/,/g, '')
      .replace(/[^\d.-]/g, '');
    if (!normalized || ['-', '.', '-.', '.-', '--'].includes(normalized)) {
      return 0;
    }

    // Long pure integers are usually OCR artifacts (GSTIN/phone/order refs), not money.
    const digitsOnly = normalized.replace(/[^\d]/g, '');
    if (!normalized.includes('.') && digitsOnly.length >= 11) {
      return 0;
    }

    let parsed = Number(normalized);
    if (!Number.isFinite(parsed)) {
      const matches = normalized.match(/-?\d+(?:\.\d+)?/g) || [];
      const candidates = matches
        .map((token) => Number(token))
        .filter((num) => Number.isFinite(num));
      if (candidates.length === 0) return 0;
      parsed = candidates.reduce(
        (best, current) =>
          Math.abs(current) > Math.abs(best) ? current : best,
        candidates[0],
      );
    }

    return this.isReasonableAmount(parsed) ? parsed : 0;
  }

  private isReasonableAmount(value: number): boolean {
    return Number.isFinite(value) && Math.abs(value) <= 1_000_000_000;
  }

  private isReasonableQty(value: number): boolean {
    return Number.isFinite(value) && value > 0 && value <= 1_000_000;
  }

  private toIsoDate(value: unknown): string | null {
    const parsed = this.parsePossibleDate(value);
    if (!parsed) return null;
    return parsed.toISOString().split('T')[0];
  }

  private parsePossibleDate(value: unknown): Date | null {
    if (!value && value !== 0) return null;

    if (value instanceof Date && !Number.isNaN(value.getTime())) {
      return value;
    }

    if (typeof value === 'number' && Number.isFinite(value)) {
      const excelDate = XLSX.SSF.parse_date_code(value);
      if (excelDate) {
        return new Date(
          Date.UTC(excelDate.y, excelDate.m - 1, excelDate.d || 1),
        );
      }
    }

    const raw = this.normalizeCellText(value);
    if (!raw) return null;

    const direct = new Date(raw);
    if (!Number.isNaN(direct.getTime())) {
      return direct;
    }

    const compact = raw.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})$/);
    if (!compact) return null;

    const day = Number(compact[1]);
    const month = Number(compact[2]);
    const yearRaw = Number(compact[3]);
    const year = yearRaw < 100 ? 2000 + yearRaw : yearRaw;

    if (day <= 0 || month <= 0 || month > 12 || day > 31) return null;
    return new Date(Date.UTC(year, month - 1, day));
  }

  private addDaysToIsoDate(baseDate: unknown, days: number): string | null {
    const parsed = this.parsePossibleDate(baseDate);
    if (!parsed) return null;
    const safeDays = Math.trunc(Number(days));
    if (!Number.isFinite(safeDays) || safeDays <= 0 || safeDays > 180)
      return null;
    const result = new Date(parsed.getTime());
    result.setUTCDate(result.getUTCDate() + safeDays);
    return result.toISOString().split('T')[0];
  }

  private extractPaymentTermDaysFromText(
    value: unknown,
    options?: { requireKeyword?: boolean },
  ): number | null {
    const text = this.normalizeCellText(value);
    if (!text) return null;
    const lowered = text.toLowerCase();

    const toValidDays = (raw: string | undefined): number | null => {
      const parsed = Number(raw || 0);
      if (!Number.isFinite(parsed)) return null;
      const days = Math.trunc(parsed);
      if (days <= 0 || days > 180) return null;
      return days;
    };

    const hasKeyword =
      /(payment\s*terms?|terms?\s*of\s*payment|credit\s*period|credit\s*days?|due\s*in|net\s*\d{1,3}|mode\/terms\s*of\s*payment)/i.test(
        lowered,
      );

    const contextualPatterns = [
      /(?:payment\s*terms?|terms?\s*of\s*payment|credit\s*period|credit\s*days?|due\s*in|mode\/terms\s*of\s*payment)\s*[:\-]?\s*(\d{1,3})\s*(?:days?|d)\b/i,
      /(?:payment\s*terms?|terms?\s*of\s*payment|credit\s*period|credit\s*days?|due\s*in|mode\/terms\s*of\s*payment)[^0-9]{0,20}(\d{1,3})\b/i,
      /\bnet\s*[- ]?(\d{1,3})\b/i,
    ];

    for (const pattern of contextualPatterns) {
      const match = lowered.match(pattern);
      const parsed = toValidDays(match?.[1]);
      if (parsed) return parsed;
    }

    if (options?.requireKeyword && !hasKeyword) return null;
    const fallback = lowered.match(/\b(\d{1,3})\s*(?:days?|d)\b/i);
    return toValidDays(fallback?.[1]);
  }

  private inferDueDateFromPaymentTerms(params: {
    invoiceDate: string | null;
    rows: unknown[][];
    fullText: string;
    supplierText?: string | null;
  }): { dueDate: string | null; paymentTermDays: number | null } {
    const invoiceDate =
      this.toIsoDate(params.invoiceDate || '') || params.invoiceDate;
    if (!invoiceDate) return { dueDate: null, paymentTermDays: null };

    const tryDays = (days: number | null) => {
      if (!days) return null;
      const dueDate = this.addDaysToIsoDate(invoiceDate, days);
      if (!dueDate) return null;
      return { dueDate, paymentTermDays: days };
    };

    const rowWindow = params.rows.slice(0, 120);
    for (const row of rowWindow) {
      const rowText = row
        .map((cell) => this.normalizeCellText(cell))
        .filter(Boolean)
        .join(' ');
      if (!rowText) continue;

      const contextualDays = this.extractPaymentTermDaysFromText(rowText, {
        requireKeyword: true,
      });
      const contextualResult = tryDays(contextualDays);
      if (contextualResult) return contextualResult;
    }

    const supplierDays = this.extractPaymentTermDaysFromText(
      params.supplierText || '',
    );
    const supplierResult = tryDays(supplierDays);
    if (supplierResult) return supplierResult;

    const fullContextDays = this.extractPaymentTermDaysFromText(
      params.fullText,
      {
        requireKeyword: true,
      },
    );
    const fullContextResult = tryDays(fullContextDays);
    if (fullContextResult) return fullContextResult;

    return { dueDate: null, paymentTermDays: null };
  }

  private extractGstin(value: unknown): string | null {
    const match = String(value ?? '')
      .toUpperCase()
      .match(/\b\d{2}[A-Z]{5}\d{4}[A-Z]\d[Z][A-Z0-9]\b/);
    return match?.[0] || null;
  }

  private findValueByHeader(headers: string[], candidates: string[]): number {
    return headers.findIndex((header) =>
      candidates.some((candidate) => header.includes(candidate)),
    );
  }

  private isTotalsLikeRow(text: string): boolean {
    const t = text.trim().toLowerCase();
    return (
      t.startsWith('total ') ||
      t.includes('subtotal') ||
      t.includes('grand total') ||
      t.includes('total amount') ||
      t.includes('net amount') ||
      t.includes('tax total') ||
      t.includes('total env amt') ||
      t.includes('total invoice')
    );
  }

  private extractMetadata(rows: unknown[][]) {
    let invoiceNo: string | null = null;
    let date: string | null = null;
    let dueDate: string | null = null;
    let supplierName: string | null = null;
    let supplierGstin: string | null = null;

    const scanRows = rows.slice(0, 40);
    for (const row of scanRows) {
      const cells = row.map((cell) => this.normalizeCellText(cell));
      if (cells.every((cell) => !cell)) continue;

      if (!supplierGstin) {
        for (const cell of cells) {
          const gstin = this.extractGstin(cell);
          if (gstin) {
            supplierGstin = gstin;
            break;
          }
        }
      }

      for (let i = 0; i < cells.length; i++) {
        const label = cells[i].toLowerCase();
        const next = this.normalizeCellText(cells[i + 1] || '');
        const sameCellValue = cells[i].split(':').slice(1).join(':').trim();
        const value = next || sameCellValue;
        if (!value) continue;

        if (!invoiceNo) {
          const isInvoiceLabel =
            (label.includes('invoice') || label.includes('bill')) &&
            (label.includes('no') ||
              label.includes('number') ||
              label.includes('#'));
          if (isInvoiceLabel) {
            invoiceNo = value;
          }
        }

        if (!supplierName) {
          const isSupplierLabel =
            label.includes('supplier') ||
            label.includes('vendor') ||
            label.includes('seller') ||
            label.includes('party');
          if (isSupplierLabel) {
            supplierName = value;
          }
        }

        if (!date) {
          const isDateLabel =
            label.includes('invoice date') ||
            label.includes('bill date') ||
            (label === 'date' && i <= 2);
          if (isDateLabel) {
            date = this.toIsoDate(value);
          }
        }

        if (!dueDate) {
          const isDueDateLabel =
            label.includes('due date') || label.includes('payment due');
          if (isDueDateLabel) {
            dueDate = this.toIsoDate(value);
          }
        }
      }

      if (!invoiceNo) {
        const joined = cells.join(' ');
        const invoiceNoMatch = joined.match(
          /(invoice|bill)\s*(no|number|#)?\s*[:\-]?\s*([A-Z0-9\-\/]+)/i,
        );
        if (invoiceNoMatch?.[3]) {
          invoiceNo = invoiceNoMatch[3].trim();
        }
      }
    }

    if (!this.isValidInvoiceNo(invoiceNo)) invoiceNo = null;
    return { invoiceNo, date, dueDate, supplierName, supplierGstin };
  }

  private extractItemRows(
    rows: unknown[][],
    warnings: string[],
  ): ExtractedPurchaseItemDraft[] {
    // --- Step 1: Try to find the header row that contains item-table columns ---
    const headerRowIndex = rows.findIndex((row, index) => {
      if (index > 120) return false;
      const cells = row.map((cell) =>
        this.normalizeCellText(cell).toLowerCase(),
      );
      if (cells.length < 2) return false;

      const joined = cells.join(' ');
      // Must contain at least a description-like and a numeric-like header
      const hasDesc = cells.some((c) =>
        [
          'description',
          'particular',
          'item',
          'product',
          'material',
          'goods',
          'service',
        ].some((k) => c.includes(k)),
      );
      const hasQtyOrHsn = cells.some((c) =>
        ['qty', 'quantity', 'hsn', 'sac'].some((k) => c.includes(k)),
      );
      const hasPriceOrTotal = cells.some((c) =>
        ['rate', 'price', 'unit', 'amount', 'total', 'value'].some((k) =>
          c.includes(k),
        ),
      );
      if (hasDesc && (hasQtyOrHsn || hasPriceOrTotal)) return true;

      // Also detect pipe-delimited table rows from opencv-table OCR engine
      if (joined.includes('|') && (hasQtyOrHsn || hasPriceOrTotal)) return true;

      return false;
    });

    if (headerRowIndex < 0) {
      // Try detecting pipe-delimited rows from EasyOCR/opencv-table output
      const pipeItems = this.extractFromPipeDelimitedRows(rows, warnings);
      if (pipeItems.length > 0) return pipeItems;
      warnings.push(
        'Could not auto-detect line-item columns from PDF extraction.',
      );
      return [];
    }

    const headerCells = rows[headerRowIndex].map((cell) =>
      this.normalizeCellText(cell).toLowerCase(),
    );

    // --- Step 2: Map columns with GST invoice awareness ---
    // GST invoice typically: SINo | Item Description | HSN Code | Quantity | Unit | Unit Price(Rs) | Discount | Taxable Amount | Tax Rate | Other Charges | Total
    const siNoIdx = this.findValueByHeader(headerCells, [
      'sl',
      'si',
      'sr',
      'sno',
      's.no',
      '#',
    ]);
    const nameIdx = this.findValueByHeader(headerCells, [
      'item description',
      'description',
      'particular',
      'item',
      'product',
      'material',
      'name',
      'goods',
      'service',
    ]);
    const hsnIdx = this.findValueByHeader(headerCells, ['hsn', 'sac']);
    const qtyIdx = this.findValueByHeader(headerCells, ['quantity', 'qty']);
    const unitIdx = this.findValueByHeader(headerCells, ['unit', 'uom']);
    const unitPriceIdx = this.findValueByHeader(headerCells, [
      'unit price',
      'unit price(rs)',
      'rate',
      'price',
    ]);
    // GST invoices have "Taxable Amount" which is qty * unitPrice (before tax)
    const taxableAmountIdx = this.findValueByHeader(headerCells, [
      'taxable amount',
      'taxable',
      'base amount',
      'assessable',
    ]);
    const gstIdx = this.findValueByHeader(headerCells, [
      'tax rate',
      'gst',
      'tax %',
      'gst rate',
      'igst',
      'rate (gst',
    ]);
    const taxAmountIdx = this.findValueByHeader(headerCells, [
      'tax amount',
      'cgst',
      'sgst',
      'igst amount',
    ]);
    const totalIdx = this.findValueByHeader(headerCells, [
      'total',
      'line total',
      'amount',
      'value',
    ]);

    if (nameIdx < 0) {
      const pipeItems = this.extractFromPipeDelimitedRows(rows, warnings);
      if (pipeItems.length > 0) return pipeItems;
      warnings.push(
        'Extracted invoice table is missing required columns (item name).',
      );
      return [];
    }

    const items: ExtractedPurchaseItemDraft[] = [];
    for (let i = headerRowIndex + 1; i < rows.length; i++) {
      const row = rows[i] || [];
      const rowText = row
        .map((cell) => this.normalizeCellText(cell).toLowerCase())
        .join(' ');
      if (this.isTotalsLikeRow(rowText)) break;
      // Skip summary/footer rows that look like tax summary
      if (/tax.?able\s*amt|cgst\s*amt|sgst\s*amt|tot\s*inv/i.test(rowText))
        break;

      const name = this.normalizeCellText(row[nameIdx]);
      if (!name || name.length < 2) continue;
      // Skip rows that are obviously table section headers or sub-headers
      if (
        /^(sl\.?no|item|description|hsn|qty|quantity|rate|total|amount)$/i.test(
          name.trim(),
        )
      )
        continue;

      // --- Qty: prefer explicit qty column, otherwise default to 1 (common in services/supply invoices) ---
      const rawQty = qtyIdx >= 0 ? this.toAmount(row[qtyIdx]) : 0;
      const qty = rawQty > 0 ? rawQty : 1;

      // --- HSN code: 4-8 digit numeric code ---
      let hsnCode = hsnIdx >= 0 ? this.normalizeCellText(row[hsnIdx]) : '';
      if (hsnCode && !/^\d{4,8}$/.test(hsnCode.replace(/\s/g, ''))) {
        // Try to find HSN in the name cell if it wasn't in the correct column
        const hsnMatch = name.match(/\b(\d{6,8})\b/);
        hsnCode = hsnMatch ? hsnMatch[1] : hsnCode;
      }

      // --- Unit price resolution ---
      let unitPrice =
        unitPriceIdx >= 0 ? Math.max(0, this.toAmount(row[unitPriceIdx])) : 0;
      // Use taxable amount / qty if unit price is not directly available
      const taxableAmount =
        taxableAmountIdx >= 0
          ? Math.max(0, this.toAmount(row[taxableAmountIdx]))
          : 0;
      if (unitPrice <= 0 && taxableAmount > 0 && qty > 0) {
        unitPrice = this.roundMoney(taxableAmount / qty);
      }

      // --- GST rate: extract just the numeric percentage from strings like "18.00 + 0.00 | 0.00 + 0" ---
      let taxRate = 0;
      if (gstIdx >= 0) {
        const gstRaw = this.normalizeCellText(row[gstIdx]);
        // Match first number (e.g. "18.00 + 0.00" → 18)
        const gstMatch = gstRaw.match(/([\d.]+)/);
        taxRate = gstMatch ? Math.max(0, Number(gstMatch[1])) : 0;
      }

      let taxAmount =
        taxAmountIdx >= 0 ? Math.max(0, this.toAmount(row[taxAmountIdx])) : 0;
      let total = totalIdx >= 0 ? Math.max(0, this.toAmount(row[totalIdx])) : 0;

      // Derive missing values
      const base =
        taxableAmount > 0 ? taxableAmount : this.roundMoney(qty * unitPrice);
      if (taxAmount <= 0 && base > 0 && taxRate > 0) {
        taxAmount = this.roundMoney((base * taxRate) / 100);
      }
      if (total <= 0) {
        total = this.roundMoney(base + taxAmount);
      }
      if (taxRate <= 0 && base > 0 && taxAmount > 0) {
        taxRate = this.roundMoney((taxAmount / base) * 100);
      }
      if (unitPrice <= 0 && base > 0 && qty > 0) {
        unitPrice = this.roundMoney(base / qty);
      }

      // Skip rows where we couldn't find any monetary value
      if (unitPrice <= 0 && total <= 0 && taxableAmount <= 0) continue;
      if (!this.isReasonableQty(qty)) continue;
      if (!this.isReasonableAmount(unitPrice)) continue;
      if (!this.isReasonableAmount(base)) continue;
      if (!this.isReasonableAmount(taxAmount)) continue;
      if (!this.isReasonableAmount(total)) continue;
      if (taxRate < 0 || taxRate > 60) continue;
      if (total > base * 2.2 && total > base + 10) continue;

      items.push({
        name,
        hsnCode,
        qty: this.roundQty(qty),
        unitPrice: this.roundMoney(unitPrice),
        taxRate: this.roundMoney(taxRate),
        taxAmount: this.roundMoney(taxAmount),
        total: this.roundMoney(total),
      });
    }

    return items;
  }

  /**
   * Parse pipe-delimited rows produced by pdfplumber / opencv-table OCR engine.
   *
   * Handles GST invoice format:
   *   [SINo] | [Pkg/Kind] | [Description] | [HSN/SAC] | [Qty] | [Rate] | [per] | [Amount]
   * or simpler:
   *   [Description] | [HSN] | [Qty] | [Unit Price] | [Tax Rate] | [Total]
   */
  private extractFromPipeDelimitedRows(
    rows: unknown[][],
    warnings: string[],
  ): ExtractedPurchaseItemDraft[] {
    const items: ExtractedPurchaseItemDraft[] = [];
    for (const row of rows) {
      const rawLine = row
        .map((cell) => this.normalizeCellText(cell))
        .join(' | ');
      if (!rawLine.includes('|')) continue;
      const parts = rawLine
        .split('|')
        .map((p) => p.trim())
        .filter(Boolean);
      if (parts.length < 4) continue;

      // Skip header rows
      const joinedLower = parts.join(' ').toLowerCase();
      if (
        (joinedLower.includes('description') ||
          joinedLower.includes('particular') ||
          joinedLower.includes('item name')) &&
        (joinedLower.includes('hsn') ||
          joinedLower.includes('qty') ||
          joinedLower.includes('rate'))
      )
        continue;

      // Skip totals / footer rows
      if (this.isTotalsLikeRow(joinedLower)) continue;
      if (/tax.?able\s*amt|cgst\s*amt|sgst\s*amt|tot\s*inv/i.test(joinedLower))
        continue;

      // --- Find the item description: first part that has meaningful text (letters + length > 4) ---
      // Skip pure serial-number parts (single number or "No." type text)
      const namePart = parts.find(
        (p) =>
          p.length > 4 &&
          /[A-Za-z]/.test(p) &&
          !/^(sl\.?\s*no\.?|s\.?no\.?|sr\.?|no\.?|\d+|hsn|sac|qty|quantity|rate|amount|total|unit|uom|per|description|particular)$/i.test(
            p.trim(),
          ),
      );
      if (!namePart) continue;
      if (this.isTotalsLikeRow(namePart.toLowerCase())) continue;
      const nameIdx = parts.indexOf(namePart);

      // --- Find HSN: 4-8 digit code (HSN starts at 4 digits per GST rules) ---
      const hsnPart = parts.find((p) => /^\d{4,8}$/.test(p.replace(/\s/g, '')));
      const hsnCode = hsnPart || '';
      const hsnIdx = hsnPart ? parts.indexOf(hsnPart) : -1;

      // --- Positional mapping: after HSN, columns follow GST invoice order ---
      // Typical GST order after HSN: Qty | Rate/Unit Price | [per/unit] | Taxable Amount | [Tax%] | Total
      // Filter parts after nameIdx, excluding HSN part and unit-label-only parts
      const afterName = parts.slice(nameIdx + 1);
      const numericCandidates = afterName
        .map((p, relIdx) => ({
          raw: p,
          val: this.toAmount(p),
          absIdx: nameIdx + 1 + relIdx,
          isHsn: hsnIdx >= 0 && nameIdx + 1 + relIdx === hsnIdx,
          digitCount: (p.match(/\d/g) || []).length,
          hasDecimal: p.includes('.'),
        }))
        .filter((p) => !p.isHsn) // exclude HSN cell
        .filter((p) => !/^[A-Za-z]{1,5}$/.test(p.raw.trim())) // exclude unit labels (MT, KG, NOS, OTH)
        .filter((p) => p.val > 0) // must be a positive number
        .filter((p) => p.digitCount <= 10 || p.hasDecimal) // filter long id-like integers
        .filter((p) => this.isReasonableAmount(p.val));

      if (numericCandidates.length < 2) continue;

      // --- Try positional extraction if HSN was found ---
      let qty = 0;
      let unitPrice = 0;
      let taxRate = 0;
      let total = 0;

      if (hsnIdx >= 0 && numericCandidates.length >= 2) {
        // After HSN the order is: qty, rate, [per-skipped], [taxable], [tax%], total
        // numericCandidates is already in order (afterName filter preserves order)
        qty = numericCandidates[0]?.val || 0;
        unitPrice = numericCandidates[1]?.val || 0;

        // Pick the largest remaining as total, and any value between 0–60 as tax rate
        const rest = numericCandidates.slice(2);
        const sortedRest = [...rest].sort((a, b) => b.val - a.val);
        total = sortedRest[0]?.val || 0;
        const taxCandidate = rest.find(
          (p) => p.val > 0 && p.val <= 60 && /^[\d.]+$/.test(p.raw.trim()),
        );
        taxRate = taxCandidate?.val || 0;
      } else {
        // No HSN found — fall back to heuristic: largest = total, 2nd largest = taxable/price, smallest integer = qty
        const sorted = [...numericCandidates].sort((a, b) => b.val - a.val);
        total = sorted[0]?.val || 0;
        const taxable = sorted[1]?.val || 0;
        const qtyCandidate = numericCandidates.find(
          (p) => p.val > 0 && p.val < 500 && p.val === Math.floor(p.val),
        );
        qty = qtyCandidate?.val || 1;
        unitPrice = qty > 0 ? this.roundMoney(taxable / qty) : taxable;
        const taxCandidate = numericCandidates.find(
          (p) => p.val > 0 && p.val <= 60 && /^[\d.]+$/.test(p.raw.trim()),
        );
        taxRate = taxCandidate?.val || 0;
      }

      if (qty <= 0) qty = 1;
      if (unitPrice <= 0 && total > 0 && qty > 0) {
        unitPrice = this.roundMoney(total / qty);
      }

      const taxableBase = this.roundMoney(qty * unitPrice);
      const taxAmount =
        taxRate > 0
          ? this.roundMoney((taxableBase * taxRate) / 100)
          : total > taxableBase
            ? this.roundMoney(total - taxableBase)
            : 0;
      const finalTotal =
        total > 0 ? total : this.roundMoney(taxableBase + taxAmount);

      if (unitPrice <= 0 && finalTotal <= 0) continue;
      if (!this.isReasonableQty(qty)) continue;
      if (!this.isReasonableAmount(unitPrice)) continue;
      if (!this.isReasonableAmount(taxableBase)) continue;
      if (!this.isReasonableAmount(taxAmount)) continue;
      if (!this.isReasonableAmount(finalTotal)) continue;
      if (taxRate < 0 || taxRate > 60) continue;
      if (finalTotal > taxableBase * 2.2 && finalTotal > taxableBase + 10)
        continue;

      items.push({
        name: namePart,
        hsnCode,
        qty: this.roundQty(qty),
        unitPrice: this.roundMoney(unitPrice),
        taxRate: this.roundMoney(taxRate),
        taxAmount: this.roundMoney(taxAmount),
        total: this.roundMoney(finalTotal),
      });
    }
    return items;
  }

  private extractAmountByKeyword(
    rows: unknown[][],
    keywords: string[],
  ): number {
    for (const row of rows) {
      const cells = row.map((cell) => this.normalizeCellText(cell));
      if (cells.length === 0) continue;
      const joined = cells.join(' ').toLowerCase();
      if (!keywords.some((keyword) => joined.includes(keyword))) continue;

      for (let i = cells.length - 1; i >= 0; i--) {
        const amount = this.toAmount(cells[i]);
        if (amount > 0) return amount;
      }
    }
    return 0;
  }

  private decodePdfLiteralString(token: string): string {
    let result = token;
    result = result.replace(/\\([\\()])/g, '$1');
    result = result.replace(/\\n/g, '\n');
    result = result.replace(/\\r/g, '\n');
    result = result.replace(/\\t/g, '\t');
    result = result.replace(/\\b/g, '');
    result = result.replace(/\\f/g, '');
    result = result.replace(/\\([0-7]{1,3})/g, (_, octal: string) =>
      String.fromCharCode(parseInt(octal, 8)),
    );
    return result;
  }

  private decodePdfHexString(hexToken: string): string {
    const normalized = hexToken.replace(/\s+/g, '');
    if (!normalized) return '';
    const evenHex = normalized.length % 2 === 0 ? normalized : `${normalized}0`;
    const bytes = Buffer.from(evenHex, 'hex');

    // UTF-16BE BOM
    if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
      let text = '';
      for (let i = 2; i + 1 < bytes.length; i += 2) {
        text += String.fromCharCode((bytes[i] << 8) | bytes[i + 1]);
      }
      return text;
    }

    return bytes.toString('latin1');
  }

  private normalizeExtractedPdfText(value: string): string {
    return value
      .replace(/[\u0000-\u001f]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  private tryDecodePdfStream(
    rawStream: Buffer,
    hasFlateFilter: boolean,
  ): string | null {
    const decode = (buffer: Buffer) => {
      const text = this.normalizeExtractedPdfText(buffer.toString('latin1'));
      return text.length > 0 ? text : null;
    };

    if (hasFlateFilter) {
      try {
        return decode(inflateSync(rawStream));
      } catch {
        try {
          return decode(inflateRawSync(rawStream));
        } catch {
          return null;
        }
      }
    }

    return decode(rawStream);
  }

  private extractPdfText(buffer: Buffer): string {
    const binary = buffer.toString('latin1');
    const streamSnippets: string[] = [];

    let cursor = 0;
    while (cursor < binary.length) {
      const streamIndex = binary.indexOf('stream', cursor);
      if (streamIndex < 0) break;

      let streamStart = streamIndex + 'stream'.length;
      if (binary[streamStart] === '\r' && binary[streamStart + 1] === '\n') {
        streamStart += 2;
      } else if (binary[streamStart] === '\n' || binary[streamStart] === '\r') {
        streamStart += 1;
      }

      const endStreamIndex = binary.indexOf('endstream', streamStart);
      if (endStreamIndex < 0) break;

      const dictionaryWindow = binary.slice(
        Math.max(0, streamIndex - 500),
        streamIndex,
      );
      const hasFlateFilter = dictionaryWindow.includes('/FlateDecode');
      const rawStream = Buffer.from(
        binary.slice(streamStart, endStreamIndex),
        'latin1',
      );
      const decoded = this.tryDecodePdfStream(rawStream, hasFlateFilter);
      if (decoded) {
        streamSnippets.push(decoded);
      }

      cursor = endStreamIndex + 'endstream'.length;
    }

    const tokens: string[] = [];
    const collectTokensFromChunk = (chunk: string) => {
      const literalMatches = chunk.match(/\((?:\\.|[^\\()])*\)/g) || [];
      for (const match of literalMatches) {
        const value = this.decodePdfLiteralString(match.slice(1, -1));
        const normalized = this.normalizeExtractedPdfText(value);
        if (normalized.length >= 2) tokens.push(normalized);
      }

      const hexMatches = chunk.match(/<[0-9A-Fa-f\s]+>/g) || [];
      for (const match of hexMatches) {
        const value = this.decodePdfHexString(match.slice(1, -1));
        const normalized = this.normalizeExtractedPdfText(value);
        if (normalized.length >= 2) tokens.push(normalized);
      }
    };

    for (const snippet of streamSnippets) {
      const textBlocks = snippet.match(/BT[\s\S]*?ET/g) || [];
      if (textBlocks.length > 0) {
        for (const block of textBlocks) collectTokensFromChunk(block);
      } else {
        collectTokensFromChunk(snippet);
      }
    }

    const uniqueLines: string[] = [];
    const seen = new Set<string>();
    for (const token of tokens) {
      const normalized = this.normalizeExtractedPdfText(token);
      if (!normalized) continue;
      const key = normalized.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      uniqueLines.push(normalized);
    }

    return uniqueLines.join('\n');
  }

  private convertPdfTextToRows(text: string): unknown[][] {
    const lines = text
      .split(/\r?\n/g)
      .map((line) => this.normalizeCellText(line))
      .filter(Boolean);

    return lines.map((line) => {
      const cellParts = line
        .split(/\s{2,}|\t+|\|/g)
        .map((part) => this.normalizeCellText(part))
        .filter(Boolean);
      return cellParts.length > 0 ? cellParts : [line];
    });
  }

  private extractItemsFromPdfLines(
    lines: string[],
    warnings: string[],
  ): ExtractedPurchaseItemDraft[] {
    const items: ExtractedPurchaseItemDraft[] = [];

    for (const rawLine of lines) {
      const line = this.normalizeCellText(rawLine);
      if (!line) continue;
      if (this.isTotalsLikeRow(line)) continue;
      if (
        /\btotal\b/i.test(line) &&
        /(?:\d[\d,]*\.?\d*)/.test(line) &&
        !/\b(?:description|item|product|material|service|goods)\b/i.test(line)
      ) {
        continue;
      }
      if (/\(cid:\d+\)/i.test(line)) continue;

      const cleaned = line.replace(/₹/g, '').replace(/,/g, '').trim();
      const tokens = cleaned.split(/\s+/g).filter(Boolean);
      // We need at least a name, qty, rate, and total (or simply some numbers)
      if (tokens.length < 3) continue;

      const numericTokenIndexes: number[] = [];
      tokens.forEach((token, index) => {
        if (/^-?\d+(?:\.\d+)?$/.test(token)) {
          numericTokenIndexes.push(index);
        }
      });
      if (numericTokenIndexes.length < 3) continue;

      const useCount = numericTokenIndexes.length >= 4 ? 4 : 3;
      const selectedIndexes = numericTokenIndexes.slice(-useCount);
      const firstSelectedIndex = selectedIndexes[0];
      if (firstSelectedIndex <= 0) continue;

      let hsnCode = '';
      const stringTokens = tokens.slice(0, firstSelectedIndex);
      if (stringTokens.length > 1) {
        const potentialHsn = stringTokens[stringTokens.length - 1];
        if (/^\d{4,8}$/.test(potentialHsn)) {
          hsnCode = potentialHsn;
          stringTokens.pop();
        }
      }
      const name = this.normalizeCellText(stringTokens.join(' '));
      if (!name || name.length < 2) continue;

      const numbers = selectedIndexes.map((idx) => this.toAmount(tokens[idx]));
      if (numbers.some((num) => num <= 0 || !this.isReasonableAmount(num)))
        continue;
      let qty = 0;
      let unitPrice = 0;
      let taxRate = 0;
      let total = 0;

      // Typical order in Indian Invoices: Qty | Rate | GST% | Total
      if (numbers.length >= 4) {
        qty = numbers[0];
        unitPrice = numbers[1];
        taxRate = numbers[2];
        total = numbers[3];
      } else if (numbers.length === 3) {
        qty = numbers[0];
        unitPrice = numbers[1];
        total = numbers[2];
        taxRate = 0;
      } else {
        continue;
      }

      if (total <= 0 && numbers.length > 0) {
        total = Math.max(...numbers);
      }

      // Scanned OCR often emits line shape as: [TaxableAmount, GST%, 0, Total]
      // without explicit quantity. In that case, treat amount as unit price and qty as 1.
      if (!this.isReasonableQty(qty)) {
        if (
          qty > 0 &&
          qty <= 1_000_000_000 &&
          unitPrice > 0 &&
          unitPrice <= 60
        ) {
          taxRate = unitPrice;
          unitPrice = qty;
          qty = 1;
        } else if (qty > 0 && qty <= 1_000_000_000 && total > 0) {
          unitPrice = qty;
          qty = 1;
          if (taxRate <= 0 && unitPrice > 0 && total > unitPrice) {
            taxRate = this.roundMoney(((total - unitPrice) / unitPrice) * 100);
          }
        }
      }

      if (qty <= 0 || (unitPrice <= 0 && total <= 0)) continue;
      if (!this.isReasonableQty(qty)) continue;
      if (
        !this.isReasonableAmount(unitPrice) &&
        !this.isReasonableAmount(total)
      )
        continue;
      const baseAmount =
        unitPrice > 0
          ? this.roundMoney(qty * unitPrice)
          : this.roundMoney(total);
      if (!this.isReasonableAmount(baseAmount)) continue;

      // Accept realistic GST percentage range (including OCR decimals like 17.99).
      const isRealisticTax = taxRate >= 0 && taxRate <= 60;
      const taxAmount =
        taxRate > 0 && isRealisticTax
          ? this.roundMoney((baseAmount * taxRate) / 100)
          : 0;

      const finalTotal =
        total > 0
          ? this.roundMoney(total)
          : this.roundMoney(baseAmount + taxAmount);
      const resolvedRate =
        unitPrice > 0
          ? this.roundMoney(unitPrice)
          : this.roundMoney(baseAmount / qty);
      if (
        !this.isReasonableAmount(finalTotal) ||
        !this.isReasonableAmount(resolvedRate)
      )
        continue;

      // Verify that the final total roughly matches Qty * Rate + Tax to discard garbage lines
      const computedTotal = baseAmount + taxAmount;
      if (
        Math.abs(computedTotal - finalTotal) > finalTotal * 0.2 &&
        finalTotal > 0
      ) {
        // If the numbers don't add up within a 20% margin of error, it's likely a misread
        // line (e.g. read the HSN as Qty). Skip adding to prevent garbage data.
        continue;
      }

      items.push({
        name,
        hsnCode,
        qty: this.roundQty(qty),
        unitPrice: resolvedRate,
        taxRate: isRealisticTax ? this.roundMoney(taxRate) : 0,
        taxAmount: this.roundMoney(taxAmount),
        total: finalTotal,
      });
    }

    if (items.length === 0) {
      warnings.push(
        'Could not confidently detect line items from PDF text. Please review and add item rows manually.',
      );
    }

    return items;
  }

  private isSuspiciousItemName(name: string): boolean {
    const normalized = this.normalizeCellText(name);
    if (!normalized || normalized.length < 2) return true;
    const alphaNumCount = (normalized.match(/[A-Za-z0-9]/g) || []).length;
    const letterCount = (normalized.match(/[A-Za-z]/g) || []).length;
    const weirdCharCount = (
      normalized.match(/[^A-Za-z0-9\s\-\/().,&%₹]/g) || []
    ).length;
    const punctuationCount = (normalized.match(/[^A-Za-z0-9\s]/g) || []).length;
    if (alphaNumCount < 2) return true;
    if (/\(cid:\d+\)/i.test(normalized)) return true;
    if (
      /\btotal\b/i.test(normalized) &&
      /(?:\d[\d,]*\.?\d*)/.test(normalized) &&
      !/\b(?:description|item|product|material|service|goods)\b/i.test(
        normalized,
      )
    ) {
      return true;
    }
    if (letterCount < 3 && normalized.length >= 10) return true;
    const digitCount = (normalized.match(/\d/g) || []).length;
    if (digitCount > 0 && digitCount / Math.max(1, normalized.length) > 0.55)
      return true;
    // Allow pure part numbers/codes to pass even if they lack letters
    // Just ensure they aren't composed entirely of a single repeated char or gibberish
    if (punctuationCount > Math.ceil(normalized.length * 0.35)) return true;
    if (weirdCharCount > Math.ceil(normalized.length * 0.45)) return true;
    if (/[{}[\]|^`~<>]/.test(normalized)) return true;
    if (/([^\w\s])\1{2,}/.test(normalized)) return true;
    return false;
  }

  private isValidInvoiceNo(value: string | null): boolean {
    const normalized = this.normalizeCellText(value || '');
    if (!normalized) return false;
    if (normalized.length < 4) return false;
    if (!/[0-9]/.test(normalized)) return false;
    if (/^(to|invoice|bill|number|no)$/i.test(normalized)) return false;
    return true;
  }

  private sanitizeExtractedItems(items: ExtractedPurchaseItemDraft[]) {
    const sanitized: ExtractedPurchaseItemDraft[] = [];
    let dropped = 0;

    for (const item of items) {
      const name = this.normalizeCellText(item.name);
      if (this.isSuspiciousItemName(name)) {
        dropped += 1;
        continue;
      }
      const qty = this.roundQty(Math.max(0, Number(item.qty) || 0));
      const unitPrice = this.roundMoney(
        Math.max(0, Number(item.unitPrice) || 0),
      );
      const taxRate = this.roundMoney(Math.max(0, Number(item.taxRate) || 0));
      const taxAmount = this.roundMoney(
        Math.max(0, Number(item.taxAmount) || 0),
      );
      const total = this.roundMoney(Math.max(0, Number(item.total) || 0));

      if (qty <= 0 || (unitPrice <= 0 && total <= 0)) {
        dropped += 1;
        continue;
      }
      if (!this.isReasonableQty(qty)) {
        dropped += 1;
        continue;
      }
      if (
        !this.isReasonableAmount(unitPrice) ||
        !this.isReasonableAmount(total) ||
        !this.isReasonableAmount(taxAmount)
      ) {
        dropped += 1;
        continue;
      }
      if (taxRate < 0 || taxRate > 60) {
        dropped += 1;
        continue;
      }

      const base = this.roundMoney(qty * unitPrice);
      if (!this.isReasonableAmount(base) || base <= 0) {
        dropped += 1;
        continue;
      }
      if (total > base * 2.2 && total > base + 10) {
        dropped += 1;
        continue;
      }
      if (taxAmount > base * 1.2) {
        dropped += 1;
        continue;
      }

      // Accept either inclusive total (base + tax) or exclusive total (base).
      const expectedWithTax = this.roundMoney(base + taxAmount);
      const nearestExpected = Math.min(
        Math.abs(total - base),
        Math.abs(total - expectedWithTax),
      );
      const tolerance = Math.max(10, base * 0.45);
      if (nearestExpected > tolerance) {
        dropped += 1;
        continue;
      }

      const hsnCode = this.normalizeCellText(item.hsnCode);
      const normalizedHsn = /^\d{4,8}$/.test(hsnCode.replace(/\s/g, ''))
        ? hsnCode.replace(/\s/g, '')
        : '';

      sanitized.push({
        ...item,
        name,
        hsnCode: normalizedHsn,
        qty,
        unitPrice,
        taxRate,
        taxAmount,
        total,
      });
    }

    return { sanitized, dropped };
  }

  private evaluateExtractionQuality(params: {
    pdfText: string;
    items: ExtractedPurchaseItemDraft[];
    subtotal: number;
    taxAmount: number;
    totalAmount: number;
    ocrConfidence: number;
    ocrBestEngine: string | null;
    invoiceNo: string | null;
    extractionMode: ItemExtractionMode;
    ocrEnginesUsed: string[];
  }): ExtractionQualityResult {
    const reasons: string[] = [];
    let score = 1;
    let hardFail = false;

    const {
      pdfText,
      items,
      subtotal,
      taxAmount,
      totalAmount,
      ocrConfidence,
      ocrBestEngine,
      invoiceNo,
      extractionMode,
      ocrEnginesUsed,
    } = params;
    const normalizedText = pdfText || '';
    const textLength = normalizedText.length;
    const weirdChars = (
      normalizedText.match(/[^A-Za-z0-9\s,.\-/:()&%#@₹]/g) || []
    ).length;
    const weirdRatio = textLength > 0 ? weirdChars / textLength : 1;

    if (items.length === 0) {
      hardFail = true;
      score -= 0.7;
      reasons.push('No reliable line items were extracted.');
    }

    if (!this.isValidInvoiceNo(invoiceNo)) {
      score -= 0.25;
      reasons.push('Invoice number could not be read reliably.');
      if (!ocrBestEngine) {
        hardFail = true;
      }
    }

    const suspiciousNames = items.filter((item) =>
      this.isSuspiciousItemName(item.name),
    ).length;
    const suspiciousRatio =
      items.length > 0 ? suspiciousNames / items.length : 0;
    if (suspiciousRatio > 0.25) {
      score -= 0.35;
      reasons.push('Many extracted item names look unreadable or corrupted.');
    }
    if (suspiciousRatio > 0.6) {
      hardFail = true;
    }

    const invalidGstCount = items.filter(
      (item) => item.taxRate < 0 || item.taxRate > 60,
    ).length;
    if (invalidGstCount > 0) {
      score -= 0.25;
      reasons.push('Detected unrealistic GST percentages in extracted lines.');
    }

    if (subtotal <= 0 || totalAmount <= 0) {
      score -= 0.3;
      reasons.push('Extracted totals are missing or invalid.');
    }

    if (subtotal > 0 && taxAmount > subtotal * 1.5) {
      hardFail = true;
      score -= 0.45;
      reasons.push('Tax amount is unrealistically high versus subtotal.');
    }

    if (totalAmount > 0 && subtotal > 0 && totalAmount < subtotal * 0.6) {
      score -= 0.2;
      reasons.push('Total amount is inconsistent with subtotal.');
    }

    if (weirdRatio > 0.22) {
      score -= 0.35;
      reasons.push('Extracted text contains too many unreadable characters.');
    }
    if (weirdRatio > 0.3) {
      hardFail = true;
    }

    if (textLength < 80) {
      score -= 0.2;
      reasons.push('Very little readable text was extracted from the PDF.');
    }

    if (!ocrBestEngine && textLength < 400) {
      hardFail = true;
      reasons.push('No OCR engine produced dependable output.');
    }
    if (!ocrBestEngine && weirdRatio > 0.08) {
      hardFail = true;
      reasons.push('OCR did not produce clean output from this PDF.');
    }
    if (!ocrBestEngine && extractionMode !== 'TABLE') {
      hardFail = true;
      reasons.push(
        'OCR engine could not read invoice table reliably. Extraction was fallback-only.',
      );
    }
    if (!ocrBestEngine && ocrEnginesUsed.length === 0) {
      hardFail = true;
      reasons.push('No OCR engine produced any usable text for this PDF.');
    }

    if (ocrConfidence > 0 && ocrConfidence < 0.2 && textLength < 250) {
      hardFail = true;
      reasons.push('OCR confidence is too low for safe auto-fill.');
    }

    const roundedScore = this.roundMoney(Math.max(0, Math.min(1, score)));
    const passed = !hardFail && roundedScore >= 0.55;
    return {
      passed,
      score: roundedScore,
      reasons,
    };
  }

  private isUsableLowQualityDraft(params: {
    items: ExtractedPurchaseItemDraft[];
    subtotal: number;
    totalAmount: number;
    ocrConfidence: number;
    pdfText: string;
  }): boolean {
    const { items, subtotal, totalAmount, ocrConfidence, pdfText } = params;
    if (items.length === 0) return false;
    if (subtotal <= 0 && totalAmount <= 0) return false;
    if (ocrConfidence >= 0.12) return true;
    const lowered = (pdfText || '').toLowerCase();
    const hasInvoiceKeywords =
      /invoice|bill|qty|quantity|amount|total|gst|hsn/.test(lowered);
    return hasInvoiceKeywords;
  }

  private runPdfOcrPipeline(
    pdfBuffer: Buffer,
    fileExtension = 'pdf',
  ): OcrPipelineResult {
    const fallback: OcrPipelineResult = {
      text: '',
      confidence: 0,
      enginesTried: [],
      enginesUsed: [],
      warnings: [],
      bestEngine: null,
    };

    const scriptCandidates = [
      resolve(process.cwd(), 'scripts', 'antigravity-ocr', 'run_pipeline.py'),
      resolve(
        process.cwd(),
        'backend',
        'scripts',
        'antigravity-ocr',
        'run_pipeline.py',
      ),
    ];
    const scriptPath =
      scriptCandidates.find((candidate) => existsSync(candidate)) || '';
    if (!existsSync(scriptPath)) {
      fallback.warnings.push(
        'New OCR pipeline script not found (scripts/antigravity-ocr/run_pipeline.py). Skipping OCR engines.',
      );
      return fallback;
    }

    let tempDir = '';
    try {
      tempDir = mkdtempSync(join(tmpdir(), 'purchase-ocr-'));
      const safeExt = /^[a-z0-9]+$/.test(fileExtension) ? fileExtension : 'pdf';
      const filePath = join(tempDir, `invoice.${safeExt}`);
      writeFileSync(filePath, pdfBuffer);

      const scriptDir = resolve(scriptPath, '..');
      const pythonCandidates = [
        process.env.PURCHASE_OCR_PYTHON || '',
        resolve(scriptDir, '.venv', 'bin', 'python3'),
        resolve(
          process.cwd(),
          'scripts',
          'antigravity-ocr',
          '.venv',
          'bin',
          'python3',
        ),
        resolve(
          process.cwd(),
          'backend',
          'scripts',
          'antigravity-ocr',
          '.venv',
          'bin',
          'python3',
        ),
      ].filter(Boolean);
      const pythonBin =
        pythonCandidates.find((candidate) => existsSync(candidate)) ||
        'python3';
      const run = spawnSync(pythonBin, [scriptPath, filePath], {
        encoding: 'utf-8',
        timeout: 240000,
        maxBuffer: 10 * 1024 * 1024,
      });

      if (run.error) {
        fallback.warnings.push(
          `OCR engine execution failed: ${run.error.message || 'unknown error'}`,
        );
        return fallback;
      }

      if (run.status !== 0) {
        const message = String(run.stderr || run.stdout || '').trim();
        fallback.warnings.push(
          `OCR engine process failed${message ? `: ${message}` : ''}`,
        );
        return fallback;
      }

      const rawStdout = String(run.stdout || '').trim();
      if (!rawStdout) {
        fallback.warnings.push('OCR engine returned empty result.');
        return fallback;
      }

      const parsed = JSON.parse(rawStdout) as Partial<OcrPipelineResult>;
      return {
        text: String(parsed.text || ''),
        confidence: Number(parsed.confidence || 0),
        enginesTried: Array.isArray(parsed.enginesTried)
          ? parsed.enginesTried.map((value) => String(value))
          : [],
        enginesUsed: Array.isArray(parsed.enginesUsed)
          ? parsed.enginesUsed.map((value) => String(value))
          : [],
        warnings: Array.isArray(parsed.warnings)
          ? parsed.warnings.map((value) => String(value))
          : [],
        bestEngine: parsed.bestEngine ? String(parsed.bestEngine) : null,
        // Antigravity OCR kit fields
        docType: parsed.docType,
        supplier: parsed.supplier,
        recipient: parsed.recipient,
        invoice: parsed.invoice,
        items: parsed.items,
        summary: parsed.summary,
        rawTables: parsed.rawTables,
      };
    } catch (error) {
      fallback.warnings.push(
        `OCR engine setup failed: ${(error as Error).message}`,
      );
      return fallback;
    } finally {
      if (tempDir) {
        rmSync(tempDir, { recursive: true, force: true });
      }
    }
  }

  private async matchSupplierFromDraft(
    tenantId: string,
    supplierName: string | null,
    supplierGstin: string | null,
  ): Promise<{
    supplierId: string | null;
    supplierMatchReason: string | null;
  }> {
    if (!supplierName && !supplierGstin) {
      return { supplierId: null, supplierMatchReason: null };
    }

    const suppliers = await this.prisma.supplier.findMany({
      where: { tenantId },
      select: { id: true, name: true, gstin: true },
    });

    if (supplierGstin) {
      const byGstin = suppliers.find(
        (supplier) =>
          this.normalizeLookup(supplier.gstin) ===
          this.normalizeLookup(supplierGstin),
      );
      if (byGstin) {
        return { supplierId: byGstin.id, supplierMatchReason: 'GSTIN match' };
      }
    }

    if (supplierName) {
      const normalizedDraftName = this.normalizeLookup(supplierName);
      const byName = suppliers.find(
        (supplier) =>
          this.normalizeLookup(supplier.name) === normalizedDraftName,
      );
      if (byName) {
        return { supplierId: byName.id, supplierMatchReason: 'Name match' };
      }
    }

    return { supplierId: null, supplierMatchReason: null };
  }

  async uploadInvoiceOnly(file: Express.Multer.File, tenantId: string) {
    const extension = (
      String(file?.originalname || '')
        .split('.')
        .pop() || ''
    ).toLowerCase();
    const isPdfByName = ['pdf'].includes(extension);
    const isPdfByMime = String(file?.mimetype || '')
      .toLowerCase()
      .includes('pdf');
    const isImageByName = [
      'jpg',
      'jpeg',
      'png',
      'tiff',
      'tif',
      'bmp',
      'webp',
    ].includes(extension);
    const isImageByMime = /image\/(jpeg|png|tiff|bmp|webp)/.test(
      String(file?.mimetype || '').toLowerCase(),
    );
    const isAccepted =
      isPdfByName || isPdfByMime || isImageByName || isImageByMime;
    if (!isAccepted) {
      throw new BadRequestException(
        'Upload must be a PDF invoice or an invoice image (JPG, PNG, TIFF).',
      );
    }
    const { Readable } = require('stream');
    const uploadedAsset = await this.storageService.upload({
      tenantId,
      product: 'VMBILLX',
      category: 'PURCHASE_INVOICE',
      stream: Readable.from(file.buffer),
      originalFilename: file.originalname || 'upload',
      mimeType: file.mimetype,
      sizeBytes: file.size,
    });
    const presignedUrl = await this.storageService.getPresignedUrl({
      tenantId,
      product: 'VMBILLX',
      assetId: uploadedAsset.id,
      purpose: 'VIEW',
      expiresInSeconds: 3600,
    });
    return { attachmentUrl: presignedUrl, attachmentAssetId: uploadedAsset.id };
  }

  async extractInvoiceDraft(file: Express.Multer.File, tenantId: string) {
    if (!file?.buffer?.length) {
      throw new BadRequestException('Invoice file is empty');
    }

    const extension = (file.originalname.split('.').pop() || '').toLowerCase();
    const isPdfByName = extension === 'pdf';
    const isPdfByMime = String(file.mimetype || '')
      .toLowerCase()
      .includes('pdf');
    const isImageByName = [
      'jpg',
      'jpeg',
      'png',
      'tiff',
      'tif',
      'bmp',
      'webp',
    ].includes(extension);
    const isImageByMime = /image\/(jpeg|png|tiff|bmp|webp)/.test(
      String(file.mimetype || '').toLowerCase(),
    );
    const isAccepted =
      isPdfByName || isPdfByMime || isImageByName || isImageByMime;
    if (!isAccepted) {
      throw new BadRequestException(
        'Upload must be a PDF invoice or an invoice image (JPG, PNG, TIFF).',
      );
    }
    const isImageUpload = isImageByName || isImageByMime;
    const { Readable } = require('stream');
    const uploadedSource = await this.storageService.upload({
      tenantId,
      product: 'VMBILLX',
      category: 'PURCHASE_INVOICE',
      stream: Readable.from(file.buffer),
      originalFilename: file.originalname || 'upload',
      mimeType: file.mimetype,
      sizeBytes: file.size,
    });
    const presignedUrl = await this.storageService.getPresignedUrl({
      tenantId,
      product: 'VMBILLX',
      assetId: uploadedSource.id,
      purpose: 'VIEW',
      expiresInSeconds: 3600,
    });

    let rows: unknown[][] = [];
    let pdfText = '';
    let ocrResult: OcrPipelineResult = {
      text: '',
      confidence: 0,
      enginesTried: [],
      enginesUsed: [],
      warnings: [],
      bestEngine: null,
      // Default structure
      docType: '',
      supplier: {},
      recipient: {},
      invoice: {},
      items: [],
      summary: {},
      rawTables: [],
    };
    try {
      ocrResult = this.runPdfOcrPipeline(file.buffer, extension);

      if (ocrResult.text.trim()) {
        // pdfplumber (digital PDF) or tesseract (scanned/image) returned text — use it directly
        pdfText = ocrResult.text;
      } else if (!isImageUpload) {
        // Fallback: pdf-parse raw text extraction (last resort for edge-case PDFs)
        pdfText = this.extractPdfText(file.buffer);
      }

      rows = this.convertPdfTextToRows(pdfText);
    } catch (error) {
      throw new BadRequestException(
        `Unable to parse the invoice file. ${(error as Error).message}`,
      );
    }

    if (!rows.length) {
      throw new BadRequestException(
        'Uploaded invoice file has no readable rows',
      );
    }

    const warnings: string[] = [];
    if (ocrResult.warnings.length > 0) {
      warnings.push(...ocrResult.warnings);
    }
    if (ocrResult.enginesUsed.length > 0) {
      warnings.push(`OCR engines used: ${ocrResult.enginesUsed.join(', ')}`);
    }
    // Use structured data if OCR grabbed it securely, otherwise fallback to the naive regex heuristic scanner
    let ocrInvoiceNo = ocrResult.invoice?.number || null;
    if (!this.isValidInvoiceNo(ocrInvoiceNo)) ocrInvoiceNo = null;

    const rawMeta = this.extractMetadata(rows);
    let invoiceDate = ocrResult.invoice?.date || rawMeta.date;
    let dueDate = rawMeta.dueDate;

    if (!dueDate) {
      const inferred = this.inferDueDateFromPaymentTerms({
        invoiceDate,
        rows,
        fullText: pdfText,
        supplierText: ocrResult.supplier?.name || rawMeta.supplierName,
      });
      dueDate = inferred.dueDate;
      if (dueDate && inferred.paymentTermDays) {
        warnings.push(
          `Inferred due date from payment terms: ${inferred.paymentTermDays} day(s) from invoice date.`,
        );
      }
    }

    const metadata = {
      invoiceNo: ocrInvoiceNo || rawMeta.invoiceNo,
      date: invoiceDate,
      dueDate: dueDate,
      supplierName: ocrResult.supplier?.name || rawMeta.supplierName,
      supplierGstin: ocrResult.supplier?.gstin || rawMeta.supplierGstin,
    };

    let items = this.extractItemRows(rows, warnings);
    let extractionMode: ItemExtractionMode =
      items.length > 0 ? 'TABLE' : 'NONE';
    let droppedLowConfidenceLines = 0;

    // If OCR strictly mapped structured items, use those explicitly
    if (ocrResult.items && ocrResult.items.length > 0) {
      items = [];
      for (const ocrItem of ocrResult.items) {
        let ocrQty = Number(ocrItem.qty) || 0;
        const ocrRate = Number(ocrItem.rate) || 0;
        const ocrTaxable = Number(ocrItem.taxable) || 0;
        const ocrCgst = Number(ocrItem.cgst) || 0;
        const ocrSgst = Number(ocrItem.sgst) || 0;
        const ocrIgst = Number(ocrItem.igst) || 0;
        const ocrRawTotal = Number(ocrItem.total) || 0;
        const ocrTaxAmount = ocrCgst + ocrSgst + ocrIgst;
        const base =
          ocrTaxable > 0
            ? this.roundMoney(ocrTaxable)
            : ocrQty > 0 && ocrRate > 0
              ? this.roundMoney(ocrQty * ocrRate)
              : 0;
        if (ocrQty <= 0) {
          if (ocrRate > 0 && ocrTaxable > 0) {
            ocrQty = this.roundQty(ocrTaxable / ocrRate);
          } else if (ocrRate > 0 && ocrRawTotal > 0) {
            ocrQty = this.roundQty(ocrRawTotal / ocrRate);
          } else {
            ocrQty = 1;
          }
        }
        let unitPrice = ocrRate;
        if (unitPrice <= 0 && base > 0 && ocrQty > 0) {
          unitPrice = this.roundMoney(base / ocrQty);
        }
        let taxRate = 0;
        if (base > 0 && ocrTaxAmount > 0) {
          taxRate = this.roundMoney((ocrTaxAmount / base) * 100);
        }
        let total = Number(ocrItem.total) || 0;
        if (total <= 0) {
          total = this.roundMoney(base + ocrTaxAmount);
        }

        items.push({
          name: ocrItem.description || '',
          hsnCode: ocrItem.hsn || '',
          qty: this.roundQty(ocrQty),
          unitPrice,
          taxRate,
          taxAmount: ocrTaxAmount,
          total,
        });
      }
      extractionMode = 'TABLE';
    }
    // Fallback A: Use Camelot's perfectly structured 2D dataframe arrays
    else if (ocrResult.rawTables && ocrResult.rawTables.length > 0) {
      const combinedTableRows = ocrResult.rawTables.flat();
      items = this.extractItemRows(combinedTableRows, warnings);
      if (items.length > 0) extractionMode = 'TABLE';
    }

    // Fallback B: Revert to strictly heuristic text stripping as a last resort
    if (items.length === 0 && pdfText) {
      const pdfLines = pdfText
        .split(/\r?\n/g)
        .map((line) => this.normalizeCellText(line))
        .filter(Boolean);
      items = this.extractItemsFromPdfLines(pdfLines, warnings);
      if (items.length > 0) extractionMode = 'HEURISTIC';
    }

    let sanitizedItems = this.sanitizeExtractedItems(items);
    items = sanitizedItems.sanitized;
    droppedLowConfidenceLines += sanitizedItems.dropped;

    // If structured OCR lines were dropped, retry parsing from raw tables before giving up.
    if (
      items.length === 0 &&
      (ocrResult.items?.length || 0) > 0 &&
      (ocrResult.rawTables?.length || 0) > 0
    ) {
      warnings.push(
        'Structured OCR line items were low-confidence. Retrying extraction from raw table rows.',
      );
      const combinedTableRows = ocrResult.rawTables!.flat();
      const tableRetryItems = this.extractItemRows(combinedTableRows, warnings);
      const tableRetrySanitized = this.sanitizeExtractedItems(tableRetryItems);
      droppedLowConfidenceLines += tableRetrySanitized.dropped;
      if (tableRetrySanitized.sanitized.length > 0) {
        items = tableRetrySanitized.sanitized;
        extractionMode = 'TABLE';
      }
    }

    // Final fallback: if still empty, retry heuristic line parsing from OCR text.
    if (items.length === 0 && pdfText) {
      const pdfLines = pdfText
        .split(/\r?\n/g)
        .map((line) => this.normalizeCellText(line))
        .filter(Boolean);
      const textRetryItems = this.extractItemsFromPdfLines(pdfLines, warnings);
      const textRetrySanitized = this.sanitizeExtractedItems(textRetryItems);
      droppedLowConfidenceLines += textRetrySanitized.dropped;
      if (textRetrySanitized.sanitized.length > 0) {
        items = textRetrySanitized.sanitized;
        extractionMode = 'HEURISTIC';
      }
    }

    if (droppedLowConfidenceLines > 0) {
      warnings.push(
        `Removed ${droppedLowConfidenceLines} low-confidence line(s) from extracted items.`,
      );
    }

    if (items.length === 0) {
      warnings.push(
        'No valid item rows were extracted. Please review and fill missing values manually.',
      );
    }

    if (pdfText.length < 20) {
      warnings.push(
        'PDF text extraction returned very little text. If this is a scanned invoice image, OCR is required for full auto-fill.',
      );
    }

    const tenantConfigRow = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { businessConfig: true },
    });
    const tenantBusinessConfig = this.parseBusinessConfigObject(
      tenantConfigRow?.businessConfig,
    );
    const learnedAliases = this.parseOcrAliases(
      tenantBusinessConfig.ocrItemAliases,
    );
    const learnedUnknownItemLabels = this.parseUnknownOcrLabels(
      tenantBusinessConfig.ocrUnknownItemLabels,
    )
      .sort((a, b) => Number(b.seenCount || 0) - Number(a.seenCount || 0))
      .slice(0, 25)
      .map((entry) => entry.text);

    const inventoryItems = await this.prisma.item.findMany({
      where: { tenantId, isActive: true },
      select: { id: true, name: true, hsnCode: true },
    });
    let currentUnmatchedItemLabels: string[] = [];
    if (items.length > 0 && inventoryItems.length > 0) {
      const matchResult = this.enrichItemsWithInventoryMatches(
        items,
        inventoryItems,
        learnedAliases,
      );
      items = matchResult.items;
      currentUnmatchedItemLabels = matchResult.unmatchedNames.slice(0, 20);
      if (currentUnmatchedItemLabels.length > 0) {
        warnings.push(
          `Detected ${currentUnmatchedItemLabels.length} item label(s) not mapped to inventory. Map them before saving to auto-learn aliases.`,
        );
      }
    }

    const computedSubtotal = this.roundMoney(
      items.reduce((sum, item) => sum + item.qty * item.unitPrice, 0),
    );
    const computedTax = this.roundMoney(
      items.reduce((sum, item) => sum + item.taxAmount, 0),
    );
    const computedTotal = this.roundMoney(
      items.reduce((sum, item) => sum + item.total, 0),
    );

    const ocrSummaryTaxable = this.toAmount(ocrResult.summary?.taxable);
    const ocrSummaryTax = this.roundMoney(
      this.toAmount(ocrResult.summary?.cgst) +
        this.toAmount(ocrResult.summary?.sgst) +
        this.toAmount(ocrResult.summary?.igst),
    );
    const ocrSummaryGrandTotal = this.toAmount(
      ocrResult.summary?.grandTotal ?? ocrResult.summary?.total,
    );

    const extractedSubtotal =
      ocrSummaryTaxable > 0
        ? ocrSummaryTaxable
        : this.extractAmountByKeyword(rows, ['subtotal']);
    const extractedTax =
      ocrSummaryTax > 0
        ? ocrSummaryTax
        : this.extractAmountByKeyword(rows, [
            'tax total',
            'total tax',
            'gst total',
          ]);
    const extractedGrandTotal =
      ocrSummaryGrandTotal > 0
        ? ocrSummaryGrandTotal
        : this.extractAmountByKeyword(rows, [
            'grand total',
            'net amount',
            'total amount',
          ]);

    const subtotal =
      extractedSubtotal > 0
        ? this.roundMoney(extractedSubtotal)
        : computedSubtotal;
    const taxAmount =
      extractedTax > 0
        ? this.roundMoney(extractedTax)
        : this.roundMoney(
            Math.max(0, computedTax || computedTotal - computedSubtotal),
          );
    const totalAmount =
      extractedGrandTotal > 0
        ? this.roundMoney(extractedGrandTotal)
        : this.roundMoney(subtotal + taxAmount);

    const quality = this.evaluateExtractionQuality({
      pdfText,
      items,
      subtotal,
      taxAmount,
      totalAmount,
      ocrConfidence: ocrResult.confidence,
      ocrBestEngine: ocrResult.bestEngine,
      invoiceNo: metadata.invoiceNo,
      extractionMode,
      ocrEnginesUsed: ocrResult.enginesUsed,
    });

    // Always add quality warnings but never hard-block — tenant reviews manually
    if (!quality.passed) {
      warnings.push(
        'Auto-extraction confidence is low. Please review each field and item carefully before applying.',
      );
      for (const reason of quality.reasons) {
        warnings.push(`Quality note: ${reason}`);
      }
    }

    if (items.length === 0) {
      warnings.push(
        'Could not auto-detect line-item columns. Use the raw text below to manually add items.',
      );
    }

    const supplierMatch = await this.matchSupplierFromDraft(
      tenantId,
      metadata.supplierName,
      metadata.supplierGstin,
    );

    const qualityStatus: ExtractionQualityStatus = quality.passed
      ? 'PASS'
      : 'REVIEW_REQUIRED';

    // Compile all raw text lines for the tenant to reference in the editor
    const rawLines = pdfText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length > 1);

    return {
      attachmentUrl: presignedUrl,
      attachmentAssetId: uploadedSource.id,
      invoiceNo: metadata.invoiceNo,
      date: metadata.date,
      dueDate: metadata.dueDate,
      supplierName: metadata.supplierName,
      supplierGstin: metadata.supplierGstin,
      supplierId: supplierMatch.supplierId,
      supplierMatchReason: supplierMatch.supplierMatchReason,
      subtotal,
      taxAmount,
      totalAmount,
      items,
      currentUnmatchedItemLabels,
      learnedUnknownItemLabels,
      rawLines,
      rawText: pdfText,
      ocrConfidence: this.roundMoney(ocrResult.confidence),
      ocrBestEngine: ocrResult.bestEngine,
      ocrEnginesTried: ocrResult.enginesTried,
      ocrEnginesUsed: ocrResult.enginesUsed,
      extractionMode,
      qualityStatus,
      qualityScore: quality.score,
      qualityReasons: quality.reasons,
      warnings,
    };
  }

  async create(data: any) {
    const {
      tenantId,
      supplierId,
      items,
      status,
      paidAmount,
      balanceDue,
      invoiceNo,
      date,
      dueDate,
      subtotal,
      taxAmount,
      totalAmount,
      cgst,
      sgst,
      igst,
      rounding,
      paymentMode,
      paymentRef,
    } = data;

    if (!items || !items.length) {
      throw new BadRequestException('At least one line item is required.');
    }
    for (const item of items) {
      if (!item.name || !item.name.trim()) {
        throw new BadRequestException(
          'All line items must have a valid name/description.',
        );
      }
      if (Number(item.qty) <= 0) {
        throw new BadRequestException(
          'All line items must have a quantity greater than 0.',
        );
      }
    }

    console.log('Creating Purchase with data:', JSON.stringify(data, null, 2));

    try {
      // Use a transaction to ensure atomicity: Create Purchase + Create Items + Update Stock
      return await this.prisma.$transaction(async (tx) => {
        const purchaseBranchId = String(data?.branchId || '').trim()
          ? String(data.branchId).trim()
          : await this.branchInventoryService.resolvePrimaryBranchId(
              tenantId,
              tx,
            );
        await this.branchInventoryService.assertBranchBelongsToTenant(
          tenantId,
          purchaseBranchId,
          tx,
        );

        const supplierRecord = await tx.supplier.findFirst({
          where: { id: supplierId, tenantId },
          select: { gstin: true },
        });
        const supplierGstinSnapshot =
          this.normalizeOptionalText(data.supplierGstin) ||
          this.normalizeOptionalText(supplierRecord?.gstin) ||
          null;

        // 1. Create the Purchase Record
        const purchase = await tx.purchase.create({
          data: {
            tenantId,
            supplierId,
            supplierGstinSnapshot,
            invoiceNo,
            date: new Date(date),
            dueDate: dueDate ? new Date(dueDate) : null,
            status, // 'PAID', 'UNPAID', etc.
            paymentMode,
            paymentRef,
            subtotal,
            taxAmount,
            cgst,
            sgst,
            igst,
            rounding,
            totalAmount,
            paidAmount,
            attachmentUrl: this.normalizeOptionalText(data.attachmentUrl),
            attachmentAssetId: data.attachmentAssetId ? String(data.attachmentAssetId) : null,
            balanceDue: Number(totalAmount) - Number(paidAmount), // Ensure consistency
          },
        });

        // 2. Create Purchase Items and Update Stock
        const learningRows: Array<{
          name: string;
          hsnCode?: string;
          itemId: string | null;
        }> = [];
        for (const item of items) {
          const linkedItemId =
            item.itemId && item.itemId !== 'MANUAL'
              ? String(item.itemId)
              : null;
          const existingItem = linkedItemId
            ? await tx.item.findFirst({
                where: { id: linkedItemId, tenantId },
              })
            : null;
          if (linkedItemId && !existingItem) {
            console.warn(
              `Item with ID ${linkedItemId} not found. Saving as manual purchase row.`,
            );
          }
          learningRows.push({
            name: this.normalizeCellText(item.sourceLabel || item.name),
            hsnCode: this.normalizeCellText(item.hsnCode || ''),
            itemId: existingItem ? linkedItemId : null,
          });
          const qty = this.roundQty(Number(item.qty) || 0);
          const unitPrice = Number(item.unitPrice) || 0;
          const batchNo = this.normalizeOptionalText(item.batchNo);
          const lotNo = this.normalizeOptionalText(item.lotNo);
          const expiryDate = this.normalizeOptionalDate(item.expiryDate);

          // Create PurchaseItem
          await tx.purchaseItem.create({
            data: {
              purchaseId: purchase.id,
              itemId: existingItem ? linkedItemId : null, // Link only when inventory item exists
              name: item.name,
              hsnCode: item.hsnCode,
              qty,
              unitPrice,
              taxRate: item.taxRate,
              taxAmount: item.taxAmount,
              total: item.total,
            },
          });

          // 3. Update Stock (if it's a linked item AND NOT A DRAFT)
          if (existingItem && linkedItemId && status !== 'DRAFT') {
            const currentStock = Number(existingItem.stock || 0);
            const currentAverageCost =
              existingItem.averageCost !== null &&
              existingItem.averageCost !== undefined
                ? Number(existingItem.averageCost)
                : existingItem.standardCost !== null &&
                    existingItem.standardCost !== undefined
                  ? Number(existingItem.standardCost)
                  : Number(existingItem.price || 0);
            const nextAverageCost = this.calculateMovingAverageCost(
              currentStock,
              currentAverageCost,
              qty,
              unitPrice,
            );

            await tx.item.update({
              where: { id: linkedItemId },
              data: {
                stock: { increment: qty },
                standardCost: this.roundMoney(unitPrice),
                ...(nextAverageCost !== null
                  ? { averageCost: this.roundMoney(nextAverageCost) }
                  : {}),
              },
            });
            await this.branchInventoryService.applyRequirementMovement(tx, {
              tenantId,
              branchId: purchaseBranchId,
              requirements: new Map([[linkedItemId, qty]]),
              direction: 'IN',
              txnType: InventoryTxnType.PURCHASE,
              referenceType: 'PURCHASE',
              referenceId: purchase.id,
              metadata: {
                purchaseInvoiceNo: invoiceNo,
              },
            });

            // Create layer for FIFO/FEFO/Batch-Lot policies.
            if (qty > 0) {
              await tx.stockLayer.create({
                data: {
                  tenantId,
                  itemId: linkedItemId,
                  purchaseId: purchase.id,
                  batchNo,
                  lotNo,
                  expiryDate,
                  receivedAt: new Date(date),
                  initialQty: this.roundQty(qty),
                  remainingQty: this.roundQty(qty),
                  unitCost: this.roundMoney(unitPrice),
                },
              });
            }
          }
        }

        await this.applyOcrItemLearning(tx, tenantId, learningRows);

        // 4. Create purchase payment row when initial paid amount is provided.
        const initialPaidAmount = this.roundMoney(
          Math.max(0, Number(paidAmount) || 0),
        );
        if (initialPaidAmount > 0) {
          await tx.purchasePayment.create({
            data: {
              purchaseId: purchase.id,
              amount: initialPaidAmount,
              date: this.normalizeOptionalDate(date) || new Date(),
              mode: this.normalizeOptionalText(paymentMode) || 'Cash',
              reference: this.normalizeOptionalText(paymentRef),
            },
          });
        }

        return purchase;
      });
    } catch (error) {
      console.error('Error creating purchase:', error);
      throw error; // Re-throw to let NestJS handle it (resulting in 500)
    }
  }

  async update(id: string, data: any) {
    console.log(`Updating Purchase ${id}:`, data);
    const tenantId = data.tenantId;

    // If items are not provided, it's likely just a payment/status update
    if (!data.items || data.items.length === 0) {
      return this.prisma.$transaction(async (tx) => {
        const currentM = await tx.purchase.findFirst({
          where: { id, tenantId },
        });
        if (!currentM) throw new Error('Purchase not found');

        const paymentSnapshot = this.resolvePurchasePaymentSnapshot({
          totalAmount: Number(currentM.totalAmount || 0),
          fallbackPaidAmount: Number(currentM.paidAmount || 0),
          fallbackStatus: currentM.status,
          explicitPaidAmount: data.paidAmount,
          incrementalPaidAmount: data.amountPaid,
          explicitStatus: data.status,
        });

        const nextPaymentMode =
          data.paymentMode !== undefined
            ? this.normalizeOptionalText(data.paymentMode)
            : currentM.paymentMode;
        const nextPaymentRef =
          data.paymentRef !== undefined
            ? this.normalizeOptionalText(data.paymentRef)
            : currentM.paymentRef;

        const updated = await tx.purchase.update({
          where: { id },
          data: {
            paidAmount: paymentSnapshot.paidAmount,
            balanceDue: paymentSnapshot.balanceDue,
            status: paymentSnapshot.status,
            paymentMode: nextPaymentMode,
            paymentRef: nextPaymentRef,
            ...(data.attachmentUrl !== undefined
              ? {
                  attachmentUrl: this.normalizeOptionalText(data.attachmentUrl),
                }
              : {}),
            ...(data.attachmentAssetId !== undefined
              ? {
                  attachmentAssetId: data.attachmentAssetId ? String(data.attachmentAssetId) : null,
                }
              : {}),
            ...(data.dueDate !== undefined
              ? { dueDate: data.dueDate ? new Date(data.dueDate) : null }
              : {}),
            ...(data.supplierGstin !== undefined
              ? {
                  supplierGstinSnapshot: this.normalizeOptionalText(
                    data.supplierGstin,
                  ),
                }
              : {}),
          },
        });

        const previousPaidAmount = this.roundMoney(
          Math.max(0, Number(currentM.paidAmount) || 0),
        );
        const paymentDelta = this.roundMoney(
          paymentSnapshot.paidAmount - previousPaidAmount,
        );
        if (paymentDelta > 0) {
          await tx.purchasePayment.create({
            data: {
              purchaseId: id,
              amount: paymentDelta,
              date: this.normalizeOptionalDate(data.paymentDate) || new Date(),
              mode: nextPaymentMode || 'Cash',
              reference: nextPaymentRef,
            },
          });
        }

        return updated;
      });
    }

    // Validate items before full update
    for (const item of data.items) {
      if (!item.name || !item.name.trim()) {
        throw new BadRequestException(
          'All line items must have a valid name/description.',
        );
      }
      if (Number(item.qty) <= 0) {
        throw new BadRequestException(
          'All line items must have a quantity greater than 0.',
        );
      }
    }

    // FULL UPDATE Logic (Transaction)
    return this.prisma.$transaction(async (tx) => {
      // 1. Fetch existing purchase with items
      const existingPurchase = await tx.purchase.findFirst({
        where: { id, tenantId },
        include: { items: true },
      });
      if (!existingPurchase) throw new Error('Purchase not found');
      const resolvedTenantId = String(
        data.tenantId || existingPurchase.tenantId,
      );
      const purchaseBranchId = String(data?.branchId || '').trim()
        ? String(data.branchId).trim()
        : await this.branchInventoryService.resolvePrimaryBranchId(
            resolvedTenantId,
            tx,
          );
      await this.branchInventoryService.assertBranchBelongsToTenant(
        resolvedTenantId,
        purchaseBranchId,
        tx,
      );

      // 2. Revert Stock for OLD items (only if it wasn't a DRAFT)
      if (existingPurchase.status !== 'DRAFT') {
        for (const oldItem of existingPurchase.items) {
          if (oldItem.itemId && oldItem.itemId !== 'MANUAL') {
            await tx.item.update({
              where: { id: oldItem.itemId },
              data: { stock: { decrement: oldItem.qty } },
            });
            await this.branchInventoryService.applyRequirementMovement(tx, {
              tenantId: resolvedTenantId,
              branchId: purchaseBranchId,
              requirements: new Map([
                [oldItem.itemId, this.roundQty(Number(oldItem.qty) || 0)],
              ]),
              direction: 'OUT',
              txnType: InventoryTxnType.PURCHASE_RETURN,
              referenceType: 'PURCHASE',
              referenceId: id,
              metadata: {
                reason: 'Purchase edit reversal',
                purchaseId: id,
              },
            });
          }
        }
      }

      // 3. Delete OLD items
      await tx.stockLayer.deleteMany({ where: { purchaseId: id } });
      await tx.purchaseItem.deleteMany({ where: { purchaseId: id } });

      // 4. Update Purchase Details
      const { items } = data;

      const paymentSnapshot = this.resolvePurchasePaymentSnapshot({
        totalAmount: Number(data.totalAmount || 0),
        fallbackPaidAmount: Number(existingPurchase.paidAmount || 0),
        fallbackStatus: existingPurchase.status,
        explicitPaidAmount: data.paidAmount,
        incrementalPaidAmount: data.amountPaid,
        explicitStatus: data.status,
      });

      const supplierRecord = await tx.supplier.findFirst({
        where: {
          id: String(data.supplierId || existingPurchase.supplierId),
          tenantId,
        },
        select: { gstin: true },
      });
      const supplierGstinSnapshot =
        this.normalizeOptionalText(data.supplierGstin) ||
        this.normalizeOptionalText(supplierRecord?.gstin) ||
        this.normalizeOptionalText(
          (existingPurchase as any).supplierGstinSnapshot,
        ) ||
        null;

      const updatedPurchase = await tx.purchase.update({
        where: { id },
        data: {
          tenantId: resolvedTenantId,
          supplierId: data.supplierId,
          supplierGstinSnapshot,
          invoiceNo: data.invoiceNo,
          date: new Date(data.date),
          dueDate: data.dueDate ? new Date(data.dueDate) : null,
          subtotal: data.subtotal,
          taxAmount: data.taxAmount,
          cgst: data.cgst,
          sgst: data.sgst,
          igst: data.igst,
          rounding: data.rounding,
          totalAmount: data.totalAmount,
          paidAmount: paymentSnapshot.paidAmount,
          balanceDue: paymentSnapshot.balanceDue,
          attachmentUrl:
            data.attachmentUrl !== undefined
              ? this.normalizeOptionalText(data.attachmentUrl)
              : this.normalizeOptionalText(existingPurchase.attachmentUrl),
          attachmentAssetId:
            data.attachmentAssetId !== undefined
              ? (data.attachmentAssetId ? String(data.attachmentAssetId) : null)
              : existingPurchase.attachmentAssetId,
          status: paymentSnapshot.status,
          paymentMode:
            data.paymentMode !== undefined
              ? this.normalizeOptionalText(data.paymentMode)
              : existingPurchase.paymentMode,
          paymentRef:
            data.paymentRef !== undefined
              ? this.normalizeOptionalText(data.paymentRef)
              : existingPurchase.paymentRef,
        },
      });

      const previousPaidAmount = this.roundMoney(
        Math.max(0, Number(existingPurchase.paidAmount) || 0),
      );
      const paymentDelta = this.roundMoney(
        paymentSnapshot.paidAmount - previousPaidAmount,
      );
      if (paymentDelta > 0) {
        await tx.purchasePayment.create({
          data: {
            purchaseId: id,
            amount: paymentDelta,
            date:
              this.normalizeOptionalDate(data.paymentDate || data.date) ||
              new Date(),
            mode:
              (data.paymentMode !== undefined
                ? this.normalizeOptionalText(data.paymentMode)
                : existingPurchase.paymentMode) || 'Cash',
            reference:
              data.paymentRef !== undefined
                ? this.normalizeOptionalText(data.paymentRef)
                : existingPurchase.paymentRef,
          },
        });
      }

      // 5. Create NEW Items & Apply New Stock
      const learningRows: Array<{
        name: string;
        hsnCode?: string;
        itemId: string | null;
      }> = [];
      for (const item of items) {
        const linkedItemId =
          item.itemId && item.itemId !== 'MANUAL' ? String(item.itemId) : null;
        const existingItem = linkedItemId
          ? await tx.item.findFirst({
              where: { id: linkedItemId, tenantId },
            })
          : null;
        if (linkedItemId && !existingItem) {
          console.warn(
            `Item with ID ${linkedItemId} not found while updating purchase ${id}. Saving as manual row.`,
          );
        }
        learningRows.push({
          name: this.normalizeCellText(item.sourceLabel || item.name),
          hsnCode: this.normalizeCellText(item.hsnCode || ''),
          itemId: existingItem ? linkedItemId : null,
        });
        const qty = this.roundQty(Number(item.qty) || 0);
        const unitPrice = Number(item.unitPrice) || 0;
        const batchNo = this.normalizeOptionalText(item.batchNo);
        const lotNo = this.normalizeOptionalText(item.lotNo);
        const expiryDate = this.normalizeOptionalDate(item.expiryDate);

        await tx.purchaseItem.create({
          data: {
            purchaseId: id,
            itemId: existingItem ? linkedItemId : null,
            name: item.name,
            hsnCode: item.hsnCode,
            qty,
            unitPrice,
            taxRate: item.taxRate,
            taxAmount: item.taxAmount,
            total: item.total,
          },
        });

        // Skip stock updates if NEW status is DRAFT
        if (
          existingItem &&
          linkedItemId &&
          updatedPurchase.status !== 'DRAFT'
        ) {
          const currentStock = Number(existingItem.stock || 0);
          const currentAverageCost =
            existingItem.averageCost !== null &&
            existingItem.averageCost !== undefined
              ? Number(existingItem.averageCost)
              : existingItem.standardCost !== null &&
                  existingItem.standardCost !== undefined
                ? Number(existingItem.standardCost)
                : Number(existingItem.price || 0);
          const nextAverageCost = this.calculateMovingAverageCost(
            currentStock,
            currentAverageCost,
            qty,
            unitPrice,
          );

          await tx.item.update({
            where: { id: linkedItemId },
            data: {
              stock: { increment: qty },
              standardCost: this.roundMoney(unitPrice),
              ...(nextAverageCost !== null
                ? { averageCost: this.roundMoney(nextAverageCost) }
                : {}),
            },
          });
          await this.branchInventoryService.applyRequirementMovement(tx, {
            tenantId: resolvedTenantId,
            branchId: purchaseBranchId,
            requirements: new Map([[linkedItemId, qty]]),
            direction: 'IN',
            txnType: InventoryTxnType.PURCHASE,
            referenceType: 'PURCHASE',
            referenceId: id,
            metadata: {
              reason: 'Purchase edit re-apply',
              purchaseId: id,
            },
          });

          if (qty > 0) {
            await tx.stockLayer.create({
              data: {
                tenantId: resolvedTenantId,
                itemId: linkedItemId,
                purchaseId: id,
                batchNo,
                lotNo,
                expiryDate,
                receivedAt: new Date(data.date),
                initialQty: this.roundQty(qty),
                remainingQty: this.roundQty(qty),
                unitCost: this.roundMoney(unitPrice),
              },
            });
          }
        }
      }

      await this.applyOcrItemLearning(tx, resolvedTenantId, learningRows);

      return updatedPurchase;
    });
  }

  async findAll(tenantId: string, search?: string) {
    const where: any = { tenantId };
    if (search) {
      where.OR = [
        { invoiceNo: { contains: search, mode: 'insensitive' } },
        { supplier: { name: { contains: search, mode: 'insensitive' } } },
      ];
    }
    return this.prisma.purchase.findMany({
      where,
      include: {
        supplier: true,
        items: true,
        payments: {
          orderBy: { date: 'desc' },
        },
      },
      orderBy: {
        date: 'desc',
      },
    });
  }

  async getAdvancedInsights(tenantId: string) {
    const now = new Date();
    const sixMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 5, 1);

    const [topSuppliersRaw, monthlyRaw, totalsRaw] = await Promise.all([
      this.prisma.purchase.groupBy({
        by: ['supplierId'],
        where: {
          tenantId,
          date: { gte: sixMonthsAgo },
        },
        _sum: {
          totalAmount: true,
          paidAmount: true,
          balanceDue: true,
        },
        orderBy: {
          _sum: { totalAmount: 'desc' },
        },
        take: 5,
      }),
      this.prisma.purchase.findMany({
        where: {
          tenantId,
          date: { gte: sixMonthsAgo },
        },
        select: {
          date: true,
          totalAmount: true,
          paidAmount: true,
          balanceDue: true,
        },
        orderBy: { date: 'asc' },
      }),
      this.prisma.purchase.aggregate({
        where: { tenantId },
        _sum: {
          totalAmount: true,
          paidAmount: true,
          balanceDue: true,
        },
      }),
    ]);

    const supplierIds = topSuppliersRaw.map((row) => row.supplierId);
    const suppliers = await this.prisma.supplier.findMany({
      where: { id: { in: supplierIds } },
      select: { id: true, name: true },
    });
    const supplierNameMap = new Map(suppliers.map((s) => [s.id, s.name]));

    const topSuppliers = topSuppliersRaw.map((row) => ({
      supplierId: row.supplierId,
      supplierName: supplierNameMap.get(row.supplierId) || 'Unknown Supplier',
      totalAmount: Number(row._sum.totalAmount || 0),
      paidAmount: Number(row._sum.paidAmount || 0),
      balanceDue: Number(row._sum.balanceDue || 0),
    }));

    const monthlyMap = new Map<
      string,
      { totalAmount: number; paidAmount: number; balanceDue: number }
    >();
    for (const row of monthlyRaw) {
      const d = new Date(row.date);
      const monthKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const prev = monthlyMap.get(monthKey) || {
        totalAmount: 0,
        paidAmount: 0,
        balanceDue: 0,
      };
      prev.totalAmount += Number(row.totalAmount || 0);
      prev.paidAmount += Number(row.paidAmount || 0);
      prev.balanceDue += Number(row.balanceDue || 0);
      monthlyMap.set(monthKey, prev);
    }

    const monthlyTrend = Array.from(monthlyMap.entries()).map(
      ([month, sums]) => ({
        month,
        ...sums,
      }),
    );

    return {
      summary: {
        totalPurchaseValue: Number(totalsRaw._sum.totalAmount || 0),
        totalPaid: Number(totalsRaw._sum.paidAmount || 0),
        totalOutstanding: Number(totalsRaw._sum.balanceDue || 0),
      },
      topSuppliers,
      monthlyTrend,
    };
  }

  async remove(id: string, tenantId: string) {
    console.log(`Deleting Purchase ${id} for tenant ${tenantId}`);

    const result = await this.prisma.$transaction(async (tx) => {
      // 1. Fetch existing purchase with items
      const existingPurchase = await tx.purchase.findFirst({
        where: { id, tenantId },
        include: { items: true },
      });

      if (!existingPurchase) {
        throw new NotFoundException('Purchase not found');
      }

      if (existingPurchase.tenantId !== tenantId) {
        throw new BadRequestException('Unauthorized deletion attempt.');
      }

      const purchaseBranchId =
        await this.branchInventoryService.resolvePrimaryBranchId(tenantId, tx);

      // 2. Revert Stock for items
      for (const item of existingPurchase.items) {
        if (item.itemId && item.itemId !== 'MANUAL') {
          await tx.item.update({
            where: { id: item.itemId },
            data: { stock: { decrement: item.qty } },
          });

          await this.branchInventoryService.applyRequirementMovement(tx, {
            tenantId,
            branchId: purchaseBranchId,
            requirements: new Map([
              [item.itemId, this.roundQty(Number(item.qty) || 0)],
            ]),
            direction: 'OUT',
            txnType: InventoryTxnType.PURCHASE_RETURN,
            referenceType: 'PURCHASE',
            referenceId: id,
            metadata: {
              reason: 'Purchase deletion reversal',
              purchaseId: id,
            },
          });
        }
      }

      // 3. Delete Purchase record (Cascades will handle items, layers, and payments)
      return tx.purchase.delete({
        where: { id },
      });
    });

    if (result.attachmentAssetId) {
      try {
        await this.storageService.deleteAsset(
          result.attachmentAssetId,
          tenantId,
          'VMBILLX',
        );
      } catch (e) {
        console.error(
          `Best-effort asset deletion failed for purchase ${id}:`,
          e,
        );
      }
    }

    return result;
  }
}
