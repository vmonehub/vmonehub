import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import {
  ImportEntityType,
  ImportRowAction,
  ImportStatus,
  InventoryTxnType,
  Prisma,
} from '@prisma/client';
import { sanitizeForCsv } from '../../../core/common/utils/csv-security.util';
import { PrismaService } from '../../../core/prisma/prisma.service';
import { extname } from 'path';
import * as XLSX from 'xlsx';
import { XMLParser } from 'fast-xml-parser';
import { SubscriptionsService } from '../../../core/subscriptions/subscriptions.service';
import { StorageService } from '../../../core/storage/storage.service';

const CHUNK_SIZE = 500;

const GSTIN_REGEX = /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^\d{10}$/;

type MappingLevel = 'EXACT' | 'SYNONYM' | 'AI' | 'UNMAPPED';

type ImportMode = 'MERGE' | 'CREATE_ONLY' | 'UPDATE_ONLY';
type StockMode = 'SET' | 'INCREMENT';

type FieldDefinition = {
  field: string;
  label: string;
  required: boolean;
  aliases: string[];
  sample: string;
};

type EntityConfig = {
  fields: FieldDefinition[];
};

type ColumnSuggestion = {
  field: string;
  label: string;
  required: boolean;
  column: string | null;
  columnNormalized: string | null;
  confidence: number;
  level: MappingLevel;
  status: 'mapped' | 'needs_review' | 'missing';
};

type ParsedTabularFile = {
  sheetNames: string[];
  activeSheet: string;
  rows: any[][];
  headerRowIndex: number;
  headers: string[];
  dataRows: any[][];
};

type ValidationIssue = {
  code: string;
  message: string;
  field?: string;
};

type PreviewRow = {
  rowNumber: number;
  status: 'valid' | 'invalid';
  raw: Record<string, any>;
  normalized: Record<string, any>;
  errors: ValidationIssue[];
};

type AnalyzeResult = {
  importId: string;
  entityType: ImportEntityType;
  sheetNames: string[];
  activeSheet: string;
  headerRowIndex: number;
  headers: string[];
  mapping: Record<string, ColumnSuggestion>;
  preview: PreviewRow[];
  previewSummary: {
    totalRows: number;
    validRows: number;
    invalidRows: number;
    requiredFieldIssues: number;
  };
};

type ImportOptions = {
  importMode: ImportMode;
  stockMode: StockMode;
  sheetName?: string;
  headerRowIndex?: number;
};

type ProcessResult = {
  action: ImportRowAction;
  entityId?: string;
  beforeData?: Prisma.JsonValue;
  afterData?: Prisma.JsonValue;
  warning?: string;
};

const ENTITY_CONFIG: Record<ImportEntityType, EntityConfig> = {
  INVENTORY: {
    fields: [
      {
        field: 'name',
        label: 'Product Name',
        required: true,
        aliases: ['product name', 'item name', 'stock item', 'item'],
        sample: 'Rice 25 KG',
      },
      {
        field: 'sku',
        label: 'SKU',
        required: false,
        aliases: ['sku', 'material code', 'item code', 'product code'],
        sample: 'RICE-25',
      },
      {
        field: 'barcode',
        label: 'Barcode',
        required: false,
        aliases: ['barcode', 'bar code', 'ean', 'upc'],
        sample: '8901001010101',
      },
      {
        field: 'hsnCode',
        label: 'HSN',
        required: false,
        aliases: ['hsn', 'hsn code', 'hsn/sac', 'sac'],
        sample: '1006',
      },
      {
        field: 'price',
        label: 'Sale Price',
        required: false,
        aliases: ['sale price', 'selling price', 'retail price', 'mrp', 'rate'],
        sample: '52',
      },
      {
        field: 'stock',
        label: 'Quantity',
        required: false,
        aliases: ['qty', 'quantity', 'stock', 'opening stock', 'balance'],
        sample: '100',
      },
      {
        field: 'unit',
        label: 'Unit',
        required: false,
        aliases: ['unit', 'uom', 'measure'],
        sample: 'KGS',
      },
      {
        field: 'branchCode',
        label: 'Branch Code',
        required: false,
        aliases: ['branch code', 'branchcode', 'branch id'],
        sample: 'CHN',
      },
      {
        field: 'branchName',
        label: 'Branch',
        required: false,
        aliases: ['branch', 'branch name', 'store', 'location'],
        sample: 'Chennai',
      },
      {
        field: 'gstRate',
        label: 'GST %',
        required: false,
        aliases: ['gst', 'gst %', 'gst rate', 'tax %', 'tax rate'],
        sample: '5',
      },
    ],
  },
  CUSTOMERS: {
    fields: [
      {
        field: 'name',
        label: 'Customer Name',
        required: true,
        aliases: ['customer', 'customer name', 'client', 'name'],
        sample: 'Anand Traders',
      },
      {
        field: 'phone',
        label: 'Phone',
        required: false,
        aliases: ['phone', 'mobile', 'contact number'],
        sample: '9876543210',
      },
      {
        field: 'email',
        label: 'Email',
        required: false,
        aliases: ['email', 'mail'],
        sample: 'anand@example.com',
      },
      {
        field: 'gstin',
        label: 'GSTIN',
        required: false,
        aliases: ['gstin', 'gst no', 'gst number'],
        sample: '33ABCDE1234F1Z5',
      },
      {
        field: 'billing',
        label: 'Billing Address',
        required: false,
        aliases: ['billing', 'billing address', 'address'],
        sample: 'No 1, Anna Salai, Chennai',
      },
      {
        field: 'delivery',
        label: 'Delivery Address',
        required: false,
        aliases: ['delivery', 'delivery address', 'shipping address'],
        sample: 'No 1, Anna Salai, Chennai',
      },
      {
        field: 'customerCode',
        label: 'Customer Code',
        required: false,
        aliases: ['customer code', 'code', 'ref'],
        sample: 'CUS-001',
      },
      {
        field: 'stateCode',
        label: 'State Code',
        required: false,
        aliases: ['state code'],
        sample: '33',
      },
      {
        field: 'stateName',
        label: 'State Name',
        required: false,
        aliases: ['state name', 'state'],
        sample: 'Tamil Nadu',
      },
    ],
  },
  SUPPLIERS: {
    fields: [
      {
        field: 'name',
        label: 'Supplier Name',
        required: true,
        aliases: ['supplier', 'supplier name', 'vendor', 'name'],
        sample: 'ABC Distributors',
      },
      {
        field: 'phone',
        label: 'Phone',
        required: false,
        aliases: ['phone', 'mobile', 'contact number'],
        sample: '9876543210',
      },
      {
        field: 'email',
        label: 'Email',
        required: false,
        aliases: ['email', 'mail'],
        sample: 'vendor@example.com',
      },
      {
        field: 'gstin',
        label: 'GSTIN',
        required: false,
        aliases: ['gstin', 'gst no', 'gst number'],
        sample: '29ABCDE1234F1Z5',
      },
      {
        field: 'address',
        label: 'Address',
        required: false,
        aliases: ['address', 'location'],
        sample: 'Industrial Estate, Bengaluru',
      },
      {
        field: 'stateCode',
        label: 'State Code',
        required: false,
        aliases: ['state code'],
        sample: '29',
      },
      {
        field: 'stateName',
        label: 'State Name',
        required: false,
        aliases: ['state name', 'state'],
        sample: 'Karnataka',
      },
      {
        field: 'contactPerson',
        label: 'Contact Person',
        required: false,
        aliases: ['contact person', 'contact name'],
        sample: 'Rahul',
      },
    ],
  },
};

@Injectable()
export class ImportsService {
  private readonly logger = new Logger(ImportsService.name);
  private readonly runningImports = new Set<string>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly storageService: StorageService,
    private readonly subscriptionsService: SubscriptionsService,
  ) {}

  private normalizeHeader(value: unknown) {
    return String(value || '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  private normalizeKey(value: unknown) {
    return this.normalizeHeader(value).replace(/\s+/g, '');
  }

  private toCsvValue(value: unknown) {
    if (value === null || value === undefined) return '';
    const stringValue = sanitizeForCsv(value);

    // Escape quotes and wrap in quotes if there's a comma
    if (stringValue.includes(',') || stringValue.includes('"')) {
      return `"${stringValue.replace(/"/g, '""')}"`;
    }
    return stringValue;
  }

  private toNumber(value: unknown): number | null {
    if (value === null || value === undefined || value === '') return null;
    if (typeof value === 'number' && Number.isFinite(value)) return value;
    const cleaned = String(value)
      .replace(/,/g, '')
      .replace(/[^0-9.-]/g, '');
    const parsed = Number(cleaned);
    return Number.isFinite(parsed) ? parsed : null;
  }

  private toBoolean(value: unknown, fallback = true) {
    if (value === null || value === undefined || value === '') return fallback;
    if (typeof value === 'boolean') return value;
    const normalized = String(value).trim().toLowerCase();
    if (['1', 'true', 'yes', 'y', 'active'].includes(normalized)) return true;
    if (['0', 'false', 'no', 'n', 'inactive'].includes(normalized))
      return false;
    return fallback;
  }

  private normalizePhone(value: unknown) {
    const digits = String(value || '').replace(/\D/g, '');
    if (!digits) return '';
    return digits.length > 10 ? digits.slice(-10) : digits;
  }

  private normalizeGstin(value: unknown) {
    return String(value || '')
      .trim()
      .toUpperCase();
  }

  private normalizeString(value: unknown) {
    const text = String(value || '').trim();
    return text.length ? text : null;
  }

  private normalizeName(value: unknown) {
    return String(value || '')
      .trim()
      .toLowerCase()
      .replace(/\s+/g, ' ')
      .replace(/[^a-z0-9 ]/g, '');
  }

  private parseEntityType(raw: string): ImportEntityType {
    const normalized = String(raw || '')
      .trim()
      .toUpperCase();
    if (normalized === 'INVENTORY') return ImportEntityType.INVENTORY;
    if (normalized === 'CUSTOMERS') return ImportEntityType.CUSTOMERS;
    if (normalized === 'SUPPLIERS') return ImportEntityType.SUPPLIERS;
    throw new BadRequestException(
      `Unsupported import entity '${raw}'. Use INVENTORY, CUSTOMERS, or SUPPLIERS.`,
    );
  }

  private getEntityConfig(entityType: ImportEntityType) {
    return ENTITY_CONFIG[entityType];
  }

  private findNodesByKey(input: any, targetKey: string): any[] {
    const hits: any[] = [];

    const walk = (value: any) => {
      if (!value || typeof value !== 'object') return;
      if (Array.isArray(value)) {
        for (const row of value) walk(row);
        return;
      }

      for (const [key, next] of Object.entries(value)) {
        if (key.toUpperCase() === targetKey.toUpperCase()) {
          if (Array.isArray(next)) hits.push(...next);
          else hits.push(next);
        }
        walk(next);
      }
    };

    walk(input);
    return hits;
  }

  private parseOpeningNumber(value: unknown) {
    const raw = String(value || '').trim();
    if (!raw) return null;
    const part = raw.split(/[\s/]/)[0];
    return this.toNumber(part);
  }

  private parseXmlRows(
    xmlContent: string,
    entityType: ImportEntityType,
  ): ParsedTabularFile {
    const parser = new XMLParser({
      ignoreAttributes: false,
      attributeNamePrefix: '',
      trimValues: true,
    });
    const parsed = parser.parse(xmlContent);

    const rows: Record<string, any>[] = [];

    if (entityType === ImportEntityType.INVENTORY) {
      const stockItems = this.findNodesByKey(parsed, 'STOCKITEM');
      for (const item of stockItems) {
        rows.push({
          'Product Name': item?.NAME || item?.name || '',
          SKU: item?.CODE || item?.code || '',
          Quantity: this.parseOpeningNumber(item?.OPENINGBALANCE) ?? '',
          'Sale Price': this.parseOpeningNumber(item?.OPENINGRATE) ?? '',
          Unit: item?.BASEUNITS || item?.BASEUNIT || '',
        });
      }
    } else {
      const ledgers = this.findNodesByKey(parsed, 'LEDGER');
      for (const ledger of ledgers) {
        rows.push({
          [entityType === ImportEntityType.CUSTOMERS
            ? 'Customer Name'
            : 'Supplier Name']: ledger?.NAME || ledger?.name || '',
          Address: Array.isArray(ledger?.ADDRESS)
            ? ledger.ADDRESS.join(', ')
            : ledger?.ADDRESS || '',
          GSTIN:
            ledger?.INCOMETAXNUMBER ||
            ledger?.GSTIN ||
            ledger?.TAXREGISTRATIONNUMBER ||
            '',
          Phone: ledger?.LEDGERPHONE || ledger?.PHONE || '',
          Email: ledger?.LEDGEREMAIL || ledger?.EMAIL || '',
        });
      }
    }

    const headers = rows.length > 0 ? Object.keys(rows[0]) : [];
    const matrix: any[][] = [
      headers,
      ...rows.map((row) => headers.map((h) => row[h])),
    ];

    return {
      sheetNames: ['XML'],
      activeSheet: 'XML',
      rows: matrix,
      headerRowIndex: 0,
      headers,
      dataRows: matrix.slice(1),
    };
  }

  private parseTabularBuffer(
    fileBuffer: Buffer,
    originalFileName: string,
    entityType: ImportEntityType,
    preferredSheetName?: string,
    forcedHeaderRowIndex?: number,
  ): ParsedTabularFile {
    if (!fileBuffer?.length) {
      throw new BadRequestException('Uploaded file is empty.');
    }
    const ext = extname(originalFileName || '').toLowerCase();

    if (ext === '.xml') {
      const xmlContent = fileBuffer.toString('utf8');
      return this.parseXmlRows(xmlContent, entityType);
    }

    const workbook = XLSX.read(fileBuffer, {
      type: 'buffer',
      cellDates: true,
      raw: false,
    });
    const sheetNames = workbook.SheetNames || [];
    if (sheetNames.length === 0) {
      throw new BadRequestException('No sheets found in the uploaded file.');
    }

    const activeSheet =
      preferredSheetName && sheetNames.includes(preferredSheetName)
        ? preferredSheetName
        : sheetNames[0];

    const worksheet = workbook.Sheets[activeSheet];
    if (!worksheet) {
      throw new BadRequestException('Selected sheet is not available in file.');
    }

    const rows = XLSX.utils.sheet_to_json<any[]>(worksheet, {
      header: 1,
      raw: false,
      defval: '',
      blankrows: false,
    });

    if (!rows.length) {
      throw new BadRequestException('Uploaded file is empty.');
    }

    const headerRowIndex =
      typeof forcedHeaderRowIndex === 'number'
        ? forcedHeaderRowIndex
        : this.detectHeaderRow(rows, entityType);
    const headers = (rows[headerRowIndex] || []).map((cell) =>
      String(cell || '').trim(),
    );
    const dataRows = rows
      .slice(headerRowIndex + 1)
      .filter((row: any[]) =>
        row.some((cell) => String(cell || '').trim().length > 0),
      );

    return {
      sheetNames,
      activeSheet,
      rows,
      headerRowIndex,
      headers,
      dataRows,
    };
  }

  private detectHeaderRow(rows: any[][], entityType: ImportEntityType) {
    const config = this.getEntityConfig(entityType);
    const headerWindow = Math.min(rows.length, 20);
    const aliasKeys = config.fields.flatMap((field) =>
      [field.label, field.field, ...field.aliases].map((alias) =>
        this.normalizeHeader(alias),
      ),
    );

    let bestScore = -1;
    let bestIndex = 0;

    for (let index = 0; index < headerWindow; index += 1) {
      const row = rows[index] || [];
      const normalizedCells = row.map((cell) => this.normalizeHeader(cell));
      let score = 0;

      for (const cell of normalizedCells) {
        if (!cell) continue;
        if (aliasKeys.includes(cell)) {
          score += 3;
          continue;
        }
        if (
          aliasKeys.some(
            (alias) => alias && (cell.includes(alias) || alias.includes(cell)),
          )
        ) {
          score += 1;
        }
      }

      if (score > bestScore) {
        bestScore = score;
        bestIndex = index;
      }
    }

    return bestIndex;
  }

  private bigramSimilarity(a: string, b: string) {
    if (!a || !b) return 0;
    if (a === b) return 1;

    const toBigrams = (text: string) => {
      const source = ` ${text} `;
      const grams = new Set<string>();
      for (let i = 0; i < source.length - 1; i += 1) {
        grams.add(source.slice(i, i + 2));
      }
      return grams;
    };

    const aGrams = toBigrams(a);
    const bGrams = toBigrams(b);
    if (!aGrams.size || !bGrams.size) return 0;

    let intersection = 0;
    for (const gram of aGrams) {
      if (bGrams.has(gram)) intersection += 1;
    }

    return (2 * intersection) / (aGrams.size + bGrams.size);
  }

  private scoreHeaderMatch(field: FieldDefinition, header: string) {
    const normalizedHeader = this.normalizeHeader(header);
    const normalizedField = this.normalizeHeader(field.field);
    const normalizedLabel = this.normalizeHeader(field.label);

    if (!normalizedHeader) {
      return { confidence: 0, level: 'UNMAPPED' as MappingLevel };
    }

    if (
      normalizedHeader === normalizedField ||
      normalizedHeader === normalizedLabel ||
      this.normalizeKey(normalizedHeader) === this.normalizeKey(normalizedField)
    ) {
      return { confidence: 100, level: 'EXACT' as MappingLevel };
    }

    const normalizedAliases = [field.field, field.label, ...field.aliases].map(
      (alias) => this.normalizeHeader(alias),
    );
    for (const alias of normalizedAliases) {
      if (!alias) continue;
      if (
        normalizedHeader === alias ||
        normalizedHeader.includes(alias) ||
        alias.includes(normalizedHeader)
      ) {
        return { confidence: 90, level: 'SYNONYM' as MappingLevel };
      }
    }

    const fuzzyAnchor = this.normalizeHeader(field.label || field.field);
    const fuzzyScore = Math.max(
      this.bigramSimilarity(normalizedHeader, fuzzyAnchor),
      ...normalizedAliases.map((alias) =>
        this.bigramSimilarity(normalizedHeader, alias),
      ),
    );

    if (fuzzyScore >= 0.45) {
      return {
        confidence: Math.round(70 + Math.min(14, fuzzyScore * 20)),
        level: 'AI' as MappingLevel,
      };
    }

    return { confidence: 0, level: 'UNMAPPED' as MappingLevel };
  }

  private buildColumnMapping(
    headers: string[],
    entityType: ImportEntityType,
  ): Record<string, ColumnSuggestion> {
    const config = this.getEntityConfig(entityType);
    const suggestions: Record<string, ColumnSuggestion> = {};

    for (const field of config.fields) {
      let bestHeader: string | null = null;
      let bestConfidence = 0;
      let bestLevel: MappingLevel = 'UNMAPPED';

      for (const header of headers) {
        const score = this.scoreHeaderMatch(field, header);
        if (score.confidence > bestConfidence) {
          bestConfidence = score.confidence;
          bestLevel = score.level;
          bestHeader = header;
        }
      }

      const status: ColumnSuggestion['status'] =
        bestHeader === null
          ? field.required
            ? 'missing'
            : 'needs_review'
          : bestConfidence >= 80
            ? 'mapped'
            : 'needs_review';

      suggestions[field.field] = {
        field: field.field,
        label: field.label,
        required: field.required,
        column: bestHeader,
        columnNormalized: bestHeader ? this.normalizeHeader(bestHeader) : null,
        confidence: bestConfidence,
        level: bestLevel,
        status,
      };
    }

    return suggestions;
  }

  private mergeMapping(
    base: Record<string, ColumnSuggestion>,
    overrides?: Record<string, any>,
  ) {
    if (!overrides || typeof overrides !== 'object') return base;

    const merged: Record<string, ColumnSuggestion> = { ...base };

    for (const [field, value] of Object.entries(overrides)) {
      if (!(field in merged)) continue;
      const existing = merged[field];
      const overrideColumn =
        typeof value === 'string'
          ? value
          : typeof value?.column === 'string'
            ? value.column
            : null;

      merged[field] = {
        ...existing,
        column: overrideColumn,
        columnNormalized: overrideColumn
          ? this.normalizeHeader(overrideColumn)
          : null,
        level: overrideColumn ? existing.level : 'UNMAPPED',
        confidence: overrideColumn ? Math.max(existing.confidence, 80) : 0,
        status: overrideColumn
          ? 'mapped'
          : existing.required
            ? 'missing'
            : 'needs_review',
      };
    }

    return merged;
  }

  private toRawRowObject(headers: string[], row: any[]) {
    const result: Record<string, any> = {};
    headers.forEach((header, index) => {
      result[header] = row[index] ?? '';
    });
    return result;
  }

  private applyMappingToRow(
    raw: Record<string, any>,
    mapping: Record<string, ColumnSuggestion>,
  ) {
    const normalizedHeaderLookup = new Map<string, string>();
    for (const key of Object.keys(raw)) {
      normalizedHeaderLookup.set(this.normalizeHeader(key), key);
    }

    const normalized: Record<string, any> = {};

    for (const [field, suggestion] of Object.entries(mapping)) {
      if (!suggestion.columnNormalized) {
        normalized[field] = '';
        continue;
      }
      const sourceHeader = normalizedHeaderLookup.get(
        suggestion.columnNormalized,
      );
      normalized[field] = sourceHeader ? raw[sourceHeader] : '';
    }

    return normalized;
  }

  private validateMappedRow(
    entityType: ImportEntityType,
    row: Record<string, any>,
  ): ValidationIssue[] {
    const errors: ValidationIssue[] = [];

    if (!String(row.name || '').trim()) {
      errors.push({
        code: 'MISSING_REQUIRED',
        field: 'name',
        message: 'Name is required',
      });
    }

    if (entityType === ImportEntityType.INVENTORY) {
      const price = this.toNumber(row.price);
      const stock = this.toNumber(row.stock);
      const gstRate = this.toNumber(row.gstRate);

      if (
        row.price !== '' &&
        row.price !== null &&
        row.price !== undefined &&
        price === null
      ) {
        errors.push({
          code: 'INVALID_FORMAT',
          field: 'price',
          message: 'Price must be a valid number',
        });
      }
      if (
        row.stock !== '' &&
        row.stock !== null &&
        row.stock !== undefined &&
        stock === null
      ) {
        errors.push({
          code: 'INVALID_FORMAT',
          field: 'stock',
          message: 'Quantity must be a valid number',
        });
      }
      if (
        row.gstRate !== '' &&
        row.gstRate !== null &&
        row.gstRate !== undefined &&
        (gstRate === null || gstRate < 0 || gstRate > 100)
      ) {
        errors.push({
          code: 'INVALID_GST',
          field: 'gstRate',
          message: 'GST % must be between 0 and 100',
        });
      }
    }

    if (
      entityType === ImportEntityType.CUSTOMERS ||
      entityType === ImportEntityType.SUPPLIERS
    ) {
      const email = String(row.email || '').trim();
      if (email && !EMAIL_REGEX.test(email)) {
        errors.push({
          code: 'INVALID_FORMAT',
          field: 'email',
          message: 'Email format is invalid',
        });
      }

      const phone = this.normalizePhone(row.phone);
      if (phone && !PHONE_REGEX.test(phone)) {
        errors.push({
          code: 'INVALID_FORMAT',
          field: 'phone',
          message: 'Phone must be a 10 digit number',
        });
      }

      const gstin = this.normalizeGstin(row.gstin);
      if (gstin && !GSTIN_REGEX.test(gstin)) {
        errors.push({
          code: 'INVALID_GST',
          field: 'gstin',
          message: 'GSTIN format is invalid',
        });
      }
    }

    return errors;
  }

  private buildPreviewRows(
    headers: string[],
    dataRows: any[][],
    mapping: Record<string, ColumnSuggestion>,
    entityType: ImportEntityType,
    maxPreviewRows = 200,
  ) {
    const preview: PreviewRow[] = [];
    let validRows = 0;
    let invalidRows = 0;

    for (
      let index = 0;
      index < Math.min(maxPreviewRows, dataRows.length);
      index += 1
    ) {
      const raw = this.toRawRowObject(headers, dataRows[index] || []);
      const normalized = this.applyMappingToRow(raw, mapping);
      const errors = this.validateMappedRow(entityType, normalized);

      if (errors.length > 0) invalidRows += 1;
      else validRows += 1;

      preview.push({
        rowNumber: index + 1,
        status: errors.length > 0 ? 'invalid' : 'valid',
        raw,
        normalized,
        errors,
      });
    }

    const requiredFieldIssues = Object.values(mapping).filter(
      (suggestion) => suggestion.required && suggestion.status !== 'mapped',
    ).length;

    return {
      preview,
      summary: {
        totalRows: dataRows.length,
        validRows,
        invalidRows,
        requiredFieldIssues,
      },
    };
  }

  private parseImportOptions(input: any): ImportOptions {
    const importModeRaw = String(input?.importMode || 'MERGE')
      .trim()
      .toUpperCase();
    const importMode: ImportMode =
      importModeRaw === 'CREATE_ONLY' ||
      importModeRaw === 'UPDATE_ONLY' ||
      importModeRaw === 'MERGE'
        ? importModeRaw
        : 'MERGE';

    const stockModeRaw = String(input?.stockMode || 'SET')
      .trim()
      .toUpperCase();
    const stockMode: StockMode =
      stockModeRaw === 'INCREMENT' ? 'INCREMENT' : 'SET';

    const headerRowIndex =
      Number.isFinite(Number(input?.headerRowIndex)) &&
      Number(input?.headerRowIndex) >= 0
        ? Number(input?.headerRowIndex)
        : undefined;

    const sheetName = this.normalizeString(input?.sheetName) || undefined;

    return {
      importMode,
      stockMode,
      headerRowIndex,
      sheetName,
    };
  }

  async analyzeImport(params: {
    entityTypeRaw: string;
    file: Express.Multer.File;
    tenantId: string;
    userId?: string;
    requestedSheetName?: string;
  }): Promise<AnalyzeResult> {
    if (!params.file) {
      throw new BadRequestException('Import file is required.');
    }
    if (!params.file?.buffer?.length) {
      throw new BadRequestException(
        'Uploaded file content is empty or unavailable.',
      );
    }

    const entityType = this.parseEntityType(params.entityTypeRaw);
    const parsed = this.parseTabularBuffer(
      params.file.buffer,
      params.file.originalname,
      entityType,
      params.requestedSheetName,
    );
    const { Readable } = require('stream');
    const safeTenantId = String(params.tenantId || '').replace(/[^a-zA-Z0-9_-]/g, '') || 'common';
    const storedAsset = await this.storageService.upload({
      tenantId: safeTenantId,
      product: 'VMBILLX',
      category: 'IMPORTS_SOURCE',
      stream: Readable.from(params.file.buffer as Buffer),
      originalFilename: params.file.originalname,
      mimeType: params.file.mimetype || 'application/octet-stream',
      sizeBytes: params.file.size,
    });

    const mapping = this.buildColumnMapping(parsed.headers, entityType);
    const previewData = this.buildPreviewRows(
      parsed.headers,
      parsed.dataRows,
      mapping,
      entityType,
    );

    const options = this.parseImportOptions({
      sheetName: parsed.activeSheet,
      headerRowIndex: parsed.headerRowIndex,
    });

    const created = await this.prisma.importLog.create({
      data: {
        tenantId: params.tenantId,
        entityType,
        fileName: params.file.originalname,
        filePath: storedAsset.id,
        fileAssetId: storedAsset.id,
        sheetName: parsed.activeSheet,
        status: ImportStatus.READY,
        totalRows: parsed.dataRows.length,
        progress: 0,
        mapping: mapping,
        options: options,
        summary: previewData.summary,
        createdById: params.userId || null,
      },
    });

    return {
      importId: created.id,
      entityType,
      sheetNames: parsed.sheetNames,
      activeSheet: parsed.activeSheet,
      headerRowIndex: parsed.headerRowIndex,
      headers: parsed.headers,
      mapping,
      preview: previewData.preview,
      previewSummary: previewData.summary,
    };
  }

  async startImport(params: {
    importId: string;
    tenantId: string;
    userId?: string;
    mappingOverrides?: Record<string, any>;
    options?: Record<string, any>;
  }) {
    const importLog = await this.prisma.importLog.findFirst({
      where: {
        id: params.importId,
        tenantId: params.tenantId,
      },
    });

    if (!importLog) {
      throw new NotFoundException('Import log not found');
    }

    if (importLog.status === ImportStatus.PROCESSING) {
      throw new BadRequestException('Import job is already in progress.');
    }

    if (!importLog.filePath) {
      throw new BadRequestException(
        'Original import file is no longer available.',
      );
    }
    try {
      const stream = await this.storageService.downloadStream(
        importLog.filePath,
        importLog.tenantId,
        'VMBILLX',
      );
    } catch {
      throw new BadRequestException(
        'Original import file is no longer available.',
      );
    }

    const existingMapping =
      importLog.mapping && typeof importLog.mapping === 'object'
        ? (importLog.mapping as unknown as Record<string, ColumnSuggestion>)
        : {};
    const mergedMapping = this.mergeMapping(
      existingMapping,
      params.mappingOverrides,
    );

    const existingOptions =
      importLog.options && typeof importLog.options === 'object'
        ? (importLog.options as unknown as Record<string, any>)
        : {};
    const mergedOptions = this.parseImportOptions({
      ...existingOptions,
      ...(params.options || {}),
    });

    await this.prisma.importLog.update({
      where: { id: importLog.id },
      data: {
        mapping: mergedMapping,
        options: mergedOptions,
        status: ImportStatus.PROCESSING,
        startedAt: new Date(),
        completedAt: null,
        progress: 0,
        processedRows: 0,
        successRows: 0,
        errorRows: 0,
      },
    });

    this.scheduleImportWorker(importLog.id);

    return {
      importId: importLog.id,
      status: ImportStatus.PROCESSING,
      chunkSize: CHUNK_SIZE,
    };
  }

  private scheduleImportWorker(importId: string) {
    if (this.runningImports.has(importId)) return;

    this.runningImports.add(importId);
    setTimeout(() => {
      void this.processImport(importId)
        .catch((error) => {
          this.logger.error(
            `Import job ${importId} failed`,
            error?.stack || error,
          );
        })
        .finally(() => {
          this.runningImports.delete(importId);
        });
    }, 0);
  }

  private async resolveInventoryTaxRate(
    row: Record<string, any>,
    tenantDefaultGstRate: number,
    hsnRateCache: Map<string, number>,
  ) {
    const explicitRate = this.toNumber(row.gstRate);
    if (explicitRate !== null) return explicitRate;

    const hsnCode = String(row.hsnCode || '').trim();
    if (hsnCode) {
      const cacheHit = hsnRateCache.get(hsnCode);
      if (cacheHit !== undefined) return cacheHit;

      const hsn = await this.prisma.hSNMaster.findUnique({
        where: { code: hsnCode },
        select: { gstRate: true },
      });
      const hsnRate = Number(hsn?.gstRate || tenantDefaultGstRate);
      hsnRateCache.set(hsnCode, hsnRate);
      return hsnRate;
    }

    return tenantDefaultGstRate;
  }

  private async findInventoryDuplicate(
    tenantId: string,
    row: Record<string, any>,
  ) {
    const sku = String(row.sku || '').trim();
    const barcode = String(row.barcode || '').trim();
    const hsnCode = String(row.hsnCode || '').trim();
    const name = String(row.name || '').trim();

    if (sku) {
      const bySku = await this.prisma.item.findFirst({
        where: { tenantId, sku },
      });
      if (bySku) return bySku;
    }

    if (barcode) {
      const byBarcode = await this.prisma.item.findFirst({
        where: { tenantId, barcode },
      });
      if (byBarcode) return byBarcode;
    }

    if (name && hsnCode) {
      const byNameHsn = await this.prisma.item.findFirst({
        where: {
          tenantId,
          hsnCode,
          name: {
            equals: name,
            mode: 'insensitive',
          },
        },
      });
      if (byNameHsn) return byNameHsn;
    }

    if (name) {
      return this.prisma.item.findFirst({
        where: {
          tenantId,
          name: {
            equals: name,
            mode: 'insensitive',
          },
        },
      });
    }

    return null;
  }

  private async findCustomerDuplicate(
    tenantId: string,
    row: Record<string, any>,
  ) {
    const gstin = this.normalizeGstin(row.gstin);
    if (gstin) {
      const byGstin = await this.prisma.customer.findFirst({
        where: { tenantId, gstin },
      });
      if (byGstin) return byGstin;
    }

    const phone = this.normalizePhone(row.phone);
    if (phone) {
      const byPhone = await this.prisma.customer.findFirst({
        where: { tenantId, phone },
      });
      if (byPhone) return byPhone;
    }

    const name = String(row.name || '').trim();
    if (!name) return null;

    return this.prisma.customer.findFirst({
      where: {
        tenantId,
        name: {
          equals: name,
          mode: 'insensitive',
        },
      },
    });
  }

  private async findSupplierDuplicate(
    tenantId: string,
    row: Record<string, any>,
  ) {
    const gstin = this.normalizeGstin(row.gstin);
    if (gstin) {
      const byGstin = await this.prisma.supplier.findFirst({
        where: { tenantId, gstin },
      });
      if (byGstin) return byGstin;
    }

    const phone = this.normalizePhone(row.phone);
    if (phone) {
      const byPhone = await this.prisma.supplier.findFirst({
        where: { tenantId, phone },
      });
      if (byPhone) return byPhone;
    }

    const name = String(row.name || '').trim();
    if (!name) return null;

    return this.prisma.supplier.findFirst({
      where: {
        tenantId,
        name: {
          equals: name,
          mode: 'insensitive',
        },
      },
    });
  }

  private normalizeInventoryPayload(row: Record<string, any>) {
    return {
      name: String(row.name || '').trim(),
      sku: this.normalizeString(row.sku),
      barcode: this.normalizeString(row.barcode),
      hsnCode: this.normalizeString(row.hsnCode),
      price: this.toNumber(row.price),
      stock: this.toNumber(row.stock),
      unit: this.normalizeString(row.unit) || 'PCS',
      branchCode: this.normalizeString(row.branchCode),
      branchName: this.normalizeString(row.branchName),
      gstRate: this.toNumber(row.gstRate),
    };
  }

  private normalizeCustomerPayload(row: Record<string, any>) {
    return {
      name: String(row.name || '').trim(),
      customerCode: this.normalizeString(row.customerCode),
      phone: this.normalizePhone(row.phone) || null,
      email: this.normalizeString(row.email)?.toLowerCase() || null,
      billing: this.normalizeString(row.billing),
      delivery: this.normalizeString(row.delivery),
      gstin: this.normalizeGstin(row.gstin) || null,
      pan: this.normalizeString(row.pan)?.toUpperCase() || null,
      stateCode: this.normalizeString(row.stateCode),
      stateName: this.normalizeString(row.stateName),
      creditLimit: this.toNumber(row.creditLimit),
      paymentDays: this.toNumber(row.paymentDays),
      isActive: this.toBoolean(row.isActive, true),
      contactPerson: this.normalizeString(row.contactPerson),
      bankName: this.normalizeString(row.bankName),
      accountNumber: this.normalizeString(row.accountNumber),
      ifscCode: this.normalizeString(row.ifscCode)?.toUpperCase() || null,
    };
  }

  private normalizeSupplierPayload(row: Record<string, any>) {
    return {
      name: String(row.name || '').trim(),
      phone: this.normalizePhone(row.phone) || null,
      email: this.normalizeString(row.email)?.toLowerCase() || null,
      address: this.normalizeString(row.address),
      gstin: this.normalizeGstin(row.gstin) || null,
      pan: this.normalizeString(row.pan)?.toUpperCase() || null,
      stateCode: this.normalizeString(row.stateCode),
      stateName: this.normalizeString(row.stateName),
      contactPerson: this.normalizeString(row.contactPerson),
      bankName: this.normalizeString(row.bankName),
      accountNumber: this.normalizeString(row.accountNumber),
      ifscCode: this.normalizeString(row.ifscCode)?.toUpperCase() || null,
      paymentDays: this.toNumber(row.paymentDays),
      isActive: this.toBoolean(row.isActive, true),
    };
  }

  private async resolveBranch(
    tenantId: string,
    branchCode: string | null,
    branchName: string | null,
    branchCache: {
      byCode: Map<string, { id: string; name: string; code: string }>;
      byName: Map<string, { id: string; name: string; code: string }>;
    },
  ) {
    if (branchCode) {
      const cached = branchCache.byCode.get(String(branchCode).toUpperCase());
      if (cached) return cached;
    }
    if (branchName) {
      const cached = branchCache.byName.get(this.normalizeName(branchName));
      if (cached) return cached;
    }

    if (!branchCode && !branchName) return null;

    const branch = await this.prisma.branch.findFirst({
      where: {
        tenantId,
        OR: [
          ...(branchCode ? [{ code: String(branchCode).toUpperCase() }] : []),
          ...(branchName
            ? [
                {
                  name: {
                    equals: String(branchName),
                    mode: 'insensitive' as const,
                  },
                },
              ]
            : []),
        ],
      },
      select: { id: true, name: true, code: true },
    });

    if (!branch) return null;

    branchCache.byCode.set(branch.code.toUpperCase(), branch);
    branchCache.byName.set(this.normalizeName(branch.name), branch);
    return branch;
  }

  private async processInventoryRow(params: {
    tenantId: string;
    importId: string;
    normalizedRow: Record<string, any>;
    options: ImportOptions;
    tenantDefaultGstRate: number;
    hsnRateCache: Map<string, number>;
    branchCache: {
      byCode: Map<string, { id: string; name: string; code: string }>;
      byName: Map<string, { id: string; name: string; code: string }>;
    };
    discoveredGstRates: Set<number>;
  }): Promise<ProcessResult> {
    const normalized = this.normalizeInventoryPayload(params.normalizedRow);
    const duplicate = await this.findInventoryDuplicate(
      params.tenantId,
      normalized,
    );

    if (duplicate && params.options.importMode === 'CREATE_ONLY') {
      return {
        action: ImportRowAction.SKIPPED,
        entityId: duplicate.id,
        warning: 'Duplicate item skipped due to CREATE_ONLY mode',
      };
    }

    if (!duplicate && params.options.importMode === 'UPDATE_ONLY') {
      throw new BadRequestException({
        code: 'DUPLICATE_NOT_FOUND',
        message: 'No existing item matched for UPDATE_ONLY mode',
      });
    }

    const taxRate = await this.resolveInventoryTaxRate(
      normalized,
      params.tenantDefaultGstRate,
      params.hsnRateCache,
    );
    params.discoveredGstRates.add(Number(taxRate));

    const itemPayload: Prisma.ItemUncheckedCreateInput = {
      tenantId: params.tenantId,
      name: normalized.name,
      sku: normalized.sku,
      barcode: normalized.barcode,
      hsnCode: normalized.hsnCode,
      price: Number(normalized.price ?? 0),
      stock: Number(normalized.stock ?? 0),
      taxRate: Number(taxRate),
      unit: normalized.unit,
      importBatchId: params.importId,
    };

    let itemId = duplicate?.id || '';
    let beforeData: any = null;

    if (duplicate) {
      beforeData = {
        item: {
          id: duplicate.id,
          name: duplicate.name,
          sku: duplicate.sku,
          barcode: (duplicate as any).barcode || null,
          hsnCode: duplicate.hsnCode,
          price: Number(duplicate.price || 0),
          stock: Number(duplicate.stock || 0),
          taxRate: Number(duplicate.taxRate || 0),
          unit: duplicate.unit,
        },
      };

      const updated = await this.prisma.item.update({
        where: { id: duplicate.id },
        data: {
          name: itemPayload.name,
          sku: itemPayload.sku,
          barcode: itemPayload.barcode,
          hsnCode: itemPayload.hsnCode,
          price: itemPayload.price,
          taxRate: itemPayload.taxRate,
          unit: itemPayload.unit,
          ...(normalized.stock !== null
            ? { stock: Number(normalized.stock) }
            : {}),
        },
      });
      itemId = updated.id;
    } else {
      const created = await this.prisma.item.create({
        data: {
          ...itemPayload,
        },
      });
      itemId = created.id;
    }

    const branch = await this.resolveBranch(
      params.tenantId,
      normalized.branchCode,
      normalized.branchName,
      params.branchCache,
    );

    if ((normalized.branchCode || normalized.branchName) && !branch) {
      throw new BadRequestException({
        code: 'INVALID_BRANCH',
        message: `Branch not found for '${normalized.branchCode || normalized.branchName}'`,
      });
    }

    if (branch && normalized.stock !== null) {
      const existingBalance =
        await this.prisma.branchInventoryBalance.findUnique({
          where: {
            tenantId_branchId_itemId: {
              tenantId: params.tenantId,
              branchId: branch.id,
              itemId,
            },
          },
        });

      const previousQty = existingBalance
        ? Number(existingBalance.quantity || 0)
        : null;
      const nextQty =
        params.options.stockMode === 'INCREMENT'
          ? Number((previousQty || 0) + Number(normalized.stock || 0))
          : Number(normalized.stock || 0);
      const delta = Number(nextQty - Number(previousQty || 0));

      await this.prisma.branchInventoryBalance.upsert({
        where: {
          tenantId_branchId_itemId: {
            tenantId: params.tenantId,
            branchId: branch.id,
            itemId,
          },
        },
        update: {
          quantity: nextQty,
        },
        create: {
          tenantId: params.tenantId,
          branchId: branch.id,
          itemId,
          quantity: nextQty,
        },
      });

      if (Math.abs(delta) > 0.000001) {
        await this.prisma.inventoryLedger.create({
          data: {
            tenantId: params.tenantId,
            branchId: branch.id,
            itemId,
            txnType:
              delta >= 0
                ? InventoryTxnType.ADJUSTMENT_IN
                : InventoryTxnType.ADJUSTMENT_OUT,
            quantity: delta,
            referenceType: 'IMPORT_BATCH',
            referenceId: params.importId,
            metadata: {
              branchCode: branch.code,
              stockMode: params.options.stockMode,
            },
          },
        });
      }

      const aggregate = await this.prisma.branchInventoryBalance.aggregate({
        where: {
          tenantId: params.tenantId,
          itemId,
        },
        _sum: {
          quantity: true,
        },
      });

      const totalStock = Number(aggregate._sum.quantity || 0);
      await this.prisma.item.update({
        where: { id: itemId },
        data: { stock: totalStock },
      });

      beforeData = {
        ...(beforeData || {}),
        branchBalance: {
          branchId: branch.id,
          branchCode: branch.code,
          previousQty,
        },
      };
    }

    const afterItem = await this.prisma.item.findFirst({
      where: { id: itemId, tenantId: params.tenantId },
      select: {
        id: true,
        name: true,
        sku: true,
        barcode: true,
        hsnCode: true,
        price: true,
        stock: true,
        taxRate: true,
        unit: true,
      },
    });

    return {
      action: duplicate ? ImportRowAction.UPDATED : ImportRowAction.CREATED,
      entityId: itemId,
      beforeData: beforeData || undefined,
      afterData: afterItem
        ? {
            ...afterItem,
            price: Number(afterItem.price || 0),
            stock: Number(afterItem.stock || 0),
            taxRate: Number(afterItem.taxRate || 0),
          }
        : undefined,
    };
  }

  private async processCustomerRow(params: {
    tenantId: string;
    importId: string;
    normalizedRow: Record<string, any>;
    options: ImportOptions;
  }): Promise<ProcessResult> {
    const normalized = this.normalizeCustomerPayload(params.normalizedRow);
    const duplicate = await this.findCustomerDuplicate(
      params.tenantId,
      normalized,
    );

    if (duplicate && params.options.importMode === 'CREATE_ONLY') {
      return {
        action: ImportRowAction.SKIPPED,
        entityId: duplicate.id,
        warning: 'Duplicate customer skipped due to CREATE_ONLY mode',
      };
    }

    if (!duplicate && params.options.importMode === 'UPDATE_ONLY') {
      throw new BadRequestException({
        code: 'DUPLICATE_NOT_FOUND',
        message: 'No existing customer matched for UPDATE_ONLY mode',
      });
    }

    const payload: Prisma.CustomerUncheckedCreateInput = {
      tenantId: params.tenantId,
      name: normalized.name,
      customerCode: normalized.customerCode,
      phone: normalized.phone,
      email: normalized.email,
      billing: normalized.billing,
      delivery: normalized.delivery,
      gstin: normalized.gstin,
      pan: normalized.pan,
      stateCode: normalized.stateCode,
      stateName: normalized.stateName,
      creditLimit: normalized.creditLimit,
      paymentDays: normalized.paymentDays
        ? Math.max(0, Math.floor(normalized.paymentDays))
        : null,
      isActive: normalized.isActive,
      contactPerson: normalized.contactPerson,
      bankName: normalized.bankName,
      accountNumber: normalized.accountNumber,
      ifscCode: normalized.ifscCode,
      importBatchId: params.importId,
    };

    if (duplicate) {
      const beforeData = {
        id: duplicate.id,
        name: duplicate.name,
        phone: duplicate.phone,
        gstin: duplicate.gstin,
        email: duplicate.email,
      };

      const updated = await this.prisma.customer.update({
        where: { id: duplicate.id },
        data: {
          name: payload.name,
          customerCode: payload.customerCode,
          phone: payload.phone,
          email: payload.email,
          billing: payload.billing,
          delivery: payload.delivery,
          gstin: payload.gstin,
          pan: payload.pan,
          stateCode: payload.stateCode,
          stateName: payload.stateName,
          creditLimit: payload.creditLimit,
          paymentDays: payload.paymentDays,
          isActive: payload.isActive,
          contactPerson: payload.contactPerson,
          bankName: payload.bankName,
          accountNumber: payload.accountNumber,
          ifscCode: payload.ifscCode,
        },
      });

      return {
        action: ImportRowAction.UPDATED,
        entityId: updated.id,
        beforeData: beforeData as Prisma.JsonValue,
        afterData: updated as unknown as Prisma.JsonValue,
      };
    }

    const created = await this.prisma.customer.create({
      data: payload,
    });

    return {
      action: ImportRowAction.CREATED,
      entityId: created.id,
      afterData: created as unknown as Prisma.JsonValue,
    };
  }

  private async processSupplierRow(params: {
    tenantId: string;
    importId: string;
    normalizedRow: Record<string, any>;
    options: ImportOptions;
  }): Promise<ProcessResult> {
    const normalized = this.normalizeSupplierPayload(params.normalizedRow);
    const duplicate = await this.findSupplierDuplicate(
      params.tenantId,
      normalized,
    );

    if (duplicate && params.options.importMode === 'CREATE_ONLY') {
      return {
        action: ImportRowAction.SKIPPED,
        entityId: duplicate.id,
        warning: 'Duplicate supplier skipped due to CREATE_ONLY mode',
      };
    }

    if (!duplicate && params.options.importMode === 'UPDATE_ONLY') {
      throw new BadRequestException({
        code: 'DUPLICATE_NOT_FOUND',
        message: 'No existing supplier matched for UPDATE_ONLY mode',
      });
    }

    const payload: Prisma.SupplierUncheckedCreateInput = {
      tenantId: params.tenantId,
      name: normalized.name,
      phone: normalized.phone,
      email: normalized.email,
      address: normalized.address,
      gstin: normalized.gstin,
      pan: normalized.pan,
      stateCode: normalized.stateCode,
      stateName: normalized.stateName,
      contactPerson: normalized.contactPerson,
      bankName: normalized.bankName,
      accountNumber: normalized.accountNumber,
      ifscCode: normalized.ifscCode,
      paymentDays: normalized.paymentDays
        ? Math.max(0, Math.floor(normalized.paymentDays))
        : null,
      isActive: normalized.isActive,
      importBatchId: params.importId,
    };

    if (duplicate) {
      const beforeData = {
        id: duplicate.id,
        name: duplicate.name,
        phone: duplicate.phone,
        gstin: duplicate.gstin,
        email: duplicate.email,
      };

      const updated = await this.prisma.supplier.update({
        where: { id: duplicate.id },
        data: {
          name: payload.name,
          phone: payload.phone,
          email: payload.email,
          address: payload.address,
          gstin: payload.gstin,
          pan: payload.pan,
          stateCode: payload.stateCode,
          stateName: payload.stateName,
          contactPerson: payload.contactPerson,
          bankName: payload.bankName,
          accountNumber: payload.accountNumber,
          ifscCode: payload.ifscCode,
          paymentDays: payload.paymentDays,
          isActive: payload.isActive,
        },
      });

      return {
        action: ImportRowAction.UPDATED,
        entityId: updated.id,
        beforeData: beforeData as Prisma.JsonValue,
        afterData: updated as unknown as Prisma.JsonValue,
      };
    }

    const created = await this.prisma.supplier.create({
      data: payload,
    });

    return {
      action: ImportRowAction.CREATED,
      entityId: created.id,
      afterData: created as unknown as Prisma.JsonValue,
    };
  }

  private toErrorPayload(error: any): { code: string; message: string } {
    if (error instanceof BadRequestException) {
      const response = error.getResponse() as any;
      const code =
        String(response?.code || '') ||
        (typeof response?.message === 'string'
          ? response.message
          : 'BAD_REQUEST');
      const message = Array.isArray(response?.message)
        ? response.message.join(', ')
        : String(response?.message || error.message || 'Bad request');
      return { code, message };
    }

    return {
      code: 'UNEXPECTED_ERROR',
      message: String(error?.message || 'Unexpected import error'),
    };
  }

  private async processImport(importId: string) {
    const importLog = await this.prisma.importLog.findUnique({
      where: { id: importId },
    });

    if (!importLog) return;
    if (importLog.status !== ImportStatus.PROCESSING) return;

    try {
      const entityType = importLog.entityType;
      const mapping =
        importLog.mapping && typeof importLog.mapping === 'object'
          ? (importLog.mapping as unknown as Record<string, ColumnSuggestion>)
          : {};
      const options = this.parseImportOptions(importLog.options || {});

      const stream = await this.storageService.downloadStream(
        String(importLog.filePath || ''),
        importLog.tenantId,
        'VMBILLX',
      );
      
      const chunks: Buffer[] = [];
      for await (const chunk of stream) {
        chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
      }
      const sourceFileBuffer = Buffer.concat(chunks);
      
      const parsed = this.parseTabularBuffer(
        sourceFileBuffer,
        importLog.fileName,
        entityType,
        options.sheetName || importLog.sheetName || undefined,
        typeof options.headerRowIndex === 'number'
          ? options.headerRowIndex
          : undefined,
      );

      let processedRows = 0;
      let successRows = 0;
      let errorRows = 0;

      const tenant = await this.prisma.tenant.findUnique({
        where: { id: importLog.tenantId },
        select: { businessConfig: true },
      });
      const tenantBusinessConfig =
        tenant?.businessConfig && typeof tenant.businessConfig === 'object'
          ? ({ ...(tenant.businessConfig as Record<string, any>) } as Record<
              string,
              any
            >)
          : {};
      const tenantDefaultGstRate =
        this.toNumber(tenantBusinessConfig.defaultGstRate) ?? 18;
      const discoveredGstRates = new Set<number>(
        Array.isArray(tenantBusinessConfig.gstRates)
          ? tenantBusinessConfig.gstRates
              .map((rate: any) => this.toNumber(rate))
              .filter((rate: number | null): rate is number => rate !== null)
          : [],
      );

      const hsnRateCache = new Map<string, number>();
      const branches = await this.prisma.branch.findMany({
        where: { tenantId: importLog.tenantId },
        select: { id: true, name: true, code: true },
      });
      const branchCache = {
        byCode: new Map(
          branches.map((branch) => [branch.code.toUpperCase(), branch]),
        ),
        byName: new Map(
          branches.map((branch) => [this.normalizeName(branch.name), branch]),
        ),
      };

      for (
        let offset = 0;
        offset < parsed.dataRows.length;
        offset += CHUNK_SIZE
      ) {
        const chunk = parsed.dataRows.slice(offset, offset + CHUNK_SIZE);

        for (let index = 0; index < chunk.length; index += 1) {
          const row = chunk[index] || [];
          const rowNumber = offset + index + 1;
          const raw = this.toRawRowObject(parsed.headers, row);
          const normalized = this.applyMappingToRow(raw, mapping);
          const validationErrors = this.validateMappedRow(
            entityType,
            normalized,
          );

          if (validationErrors.length > 0) {
            await this.prisma.importRowLog.create({
              data: {
                importLogId: importLog.id,
                tenantId: importLog.tenantId,
                entityType,
                rowNumber,
                action: ImportRowAction.ERROR,
                errorCode: validationErrors[0].code,
                errorMessage: validationErrors.map((e) => e.message).join('; '),
                rawData: raw,
                normalizedData: normalized,
              },
            });
            errorRows += 1;
            processedRows += 1;
            continue;
          }

          try {
            let result: ProcessResult;

            if (entityType === ImportEntityType.INVENTORY) {
              result = await this.processInventoryRow({
                tenantId: importLog.tenantId,
                importId: importLog.id,
                normalizedRow: normalized,
                options,
                tenantDefaultGstRate,
                hsnRateCache,
                branchCache,
                discoveredGstRates,
              });
            } else if (entityType === ImportEntityType.CUSTOMERS) {
              result = await this.processCustomerRow({
                tenantId: importLog.tenantId,
                importId: importLog.id,
                normalizedRow: normalized,
                options,
              });
            } else {
              result = await this.processSupplierRow({
                tenantId: importLog.tenantId,
                importId: importLog.id,
                normalizedRow: normalized,
                options,
              });
            }

            await this.prisma.importRowLog.create({
              data: {
                importLogId: importLog.id,
                tenantId: importLog.tenantId,
                entityType,
                rowNumber,
                action: result.action,
                errorCode:
                  result.action === ImportRowAction.SKIPPED
                    ? 'DUPLICATE_SKIPPED'
                    : null,
                errorMessage: result.warning || null,
                entityId: result.entityId || null,
                rawData: raw,
                normalizedData: normalized,
                beforeData: result.beforeData as Prisma.InputJsonValue,
                afterData: result.afterData as Prisma.InputJsonValue,
              },
            });

            if (result.action === ImportRowAction.ERROR) {
              errorRows += 1;
            } else if (result.action === ImportRowAction.SKIPPED) {
              successRows += 1;
            } else {
              successRows += 1;
            }
          } catch (error) {
            const err = this.toErrorPayload(error);
            await this.prisma.importRowLog.create({
              data: {
                importLogId: importLog.id,
                tenantId: importLog.tenantId,
                entityType,
                rowNumber,
                action: ImportRowAction.ERROR,
                errorCode: err.code,
                errorMessage: err.message,
                rawData: raw,
                normalizedData: normalized,
              },
            });
            errorRows += 1;
          }

          processedRows += 1;
        }

        const progress =
          parsed.dataRows.length > 0
            ? Math.min(
                99,
                Math.round((processedRows / parsed.dataRows.length) * 100),
              )
            : 100;

        await this.prisma.importLog.update({
          where: { id: importLog.id },
          data: {
            totalRows: parsed.dataRows.length,
            processedRows,
            successRows,
            errorRows,
            progress,
            summary: {
              ...(importLog.summary as any),
              chunkSize: CHUNK_SIZE,
            } as Prisma.InputJsonValue,
          },
        });
      }

      if (entityType === ImportEntityType.INVENTORY) {
        const sortedRates = Array.from(discoveredGstRates)
          .filter((rate) => Number.isFinite(rate) && rate >= 0)
          .sort((a, b) => a - b);
        if (sortedRates.length > 0) {
          tenantBusinessConfig.gstRates = sortedRates;
          await this.prisma.tenant.update({
            where: { id: importLog.tenantId },
            data: {
              businessConfig: tenantBusinessConfig as Prisma.InputJsonValue,
            },
          });
        }
      }

      await this.prisma.importLog.update({
        where: { id: importLog.id },
        data: {
          status: ImportStatus.COMPLETED,
          completedAt: new Date(),
          progress: 100,
          totalRows: parsed.dataRows.length,
          processedRows,
          successRows,
          errorRows,
          summary: {
            ...(importLog.summary as any),
            completed: true,
            chunkSize: CHUNK_SIZE,
            completedAt: new Date().toISOString(),
          } as Prisma.InputJsonValue,
        },
      });
    } catch (error) {
      const err = this.toErrorPayload(error);
      await this.prisma.importLog.update({
        where: { id: importLog.id },
        data: {
          status: ImportStatus.FAILED,
          completedAt: new Date(),
          summary: {
            ...(importLog.summary as any),
            completed: false,
            errorCode: err.code,
            errorMessage: err.message,
          } as Prisma.InputJsonValue,
        },
      });
      throw error;
    }
  }

  async getImportLog(importId: string, tenantId: string) {
    const log = await this.prisma.importLog.findFirst({
      where: { id: importId, tenantId },
      include: {
        rows: {
          where: {
            action: ImportRowAction.ERROR,
          },
          orderBy: { rowNumber: 'asc' },
          take: 100,
          select: {
            rowNumber: true,
            errorCode: true,
            errorMessage: true,
            normalizedData: true,
          },
        },
      },
    });

    if (!log) throw new NotFoundException('Import log not found');
    return log;
  }

  async listImportLogs(
    tenantId: string,
    query?: {
      entityType?: string;
      status?: string;
      page?: number;
      limit?: number;
    },
  ) {
    const page = Number(query?.page || 1);
    const limit = Math.min(100, Math.max(10, Number(query?.limit || 20)));
    const skip = (page - 1) * limit;

    const where: Prisma.ImportLogWhereInput = {
      tenantId,
    };

    if (query?.entityType) {
      where.entityType = this.parseEntityType(query.entityType);
    }

    if (query?.status) {
      const normalizedStatus = String(query.status || '')
        .trim()
        .toUpperCase();
      if (
        (Object.values(ImportStatus) as string[]).includes(normalizedStatus)
      ) {
        where.status = normalizedStatus as ImportStatus;
      }
    }

    const [total, items] = await Promise.all([
      this.prisma.importLog.count({ where }),
      this.prisma.importLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
        select: {
          id: true,
          entityType: true,
          fileName: true,
          status: true,
          totalRows: true,
          processedRows: true,
          successRows: true,
          errorRows: true,
          progress: true,
          createdAt: true,
          startedAt: true,
          completedAt: true,
          rolledBackAt: true,
        },
      }),
    ]);

    return {
      page,
      limit,
      total,
      hasMore: skip + items.length < total,
      items,
    };
  }

  async listImportErrors(
    importId: string,
    tenantId: string,
    limitRaw?: number,
  ) {
    const limit = Math.min(1000, Math.max(10, Number(limitRaw || 200)));

    const importLog = await this.prisma.importLog.findFirst({
      where: { id: importId, tenantId },
      select: { id: true },
    });
    if (!importLog) throw new NotFoundException('Import log not found');

    return this.prisma.importRowLog.findMany({
      where: {
        importLogId: importId,
        action: ImportRowAction.ERROR,
      },
      orderBy: { rowNumber: 'asc' },
      take: limit,
      select: {
        rowNumber: true,
        errorCode: true,
        errorMessage: true,
        rawData: true,
        normalizedData: true,
      },
    });
  }

  private async rollbackInventoryRow(
    row: {
      action: ImportRowAction;
      entityId: string | null;
      beforeData: Prisma.JsonValue | null;
    },
    tenantId: string,
  ) {
    if (!row.entityId) return;

    if (row.action === ImportRowAction.CREATED) {
      await this.prisma.item.deleteMany({
        where: { id: row.entityId, tenantId },
      });
      return;
    }

    if (row.action !== ImportRowAction.UPDATED || !row.beforeData) return;

    const before = row.beforeData as any;
    const itemBefore = before?.item || before;
    if (!itemBefore?.id) return;

    await this.prisma.item.update({
      where: { id: itemBefore.id },
      data: {
        name: itemBefore.name,
        sku: itemBefore.sku,
        barcode: itemBefore.barcode,
        hsnCode: itemBefore.hsnCode,
        price: this.toNumber(itemBefore.price) ?? 0,
        stock: this.toNumber(itemBefore.stock) ?? 0,
        taxRate: this.toNumber(itemBefore.taxRate) ?? 0,
        unit: itemBefore.unit,
      },
    });

    const branchBalance = before?.branchBalance;
    if (branchBalance?.branchId) {
      if (
        branchBalance.previousQty === null ||
        branchBalance.previousQty === undefined
      ) {
        await this.prisma.branchInventoryBalance.deleteMany({
          where: {
            tenantId,
            itemId: itemBefore.id,
            branchId: branchBalance.branchId,
          },
        });
      } else {
        await this.prisma.branchInventoryBalance.upsert({
          where: {
            tenantId_branchId_itemId: {
              tenantId,
              branchId: branchBalance.branchId,
              itemId: itemBefore.id,
            },
          },
          update: {
            quantity: Number(branchBalance.previousQty || 0),
          },
          create: {
            tenantId,
            branchId: branchBalance.branchId,
            itemId: itemBefore.id,
            quantity: Number(branchBalance.previousQty || 0),
          },
        });
      }
    }
  }

  private async rollbackCustomerRow(
    row: {
      action: ImportRowAction;
      entityId: string | null;
      beforeData: Prisma.JsonValue | null;
    },
    tenantId: string,
  ) {
    if (!row.entityId) return;

    if (row.action === ImportRowAction.CREATED) {
      await this.prisma.customer.deleteMany({
        where: { id: row.entityId, tenantId },
      });
      return;
    }

    if (row.action !== ImportRowAction.UPDATED || !row.beforeData) return;
    const before = row.beforeData as any;

    await this.prisma.customer.update({
      where: { id: row.entityId },
      data: {
        name: before.name,
        phone: before.phone,
        gstin: before.gstin,
        email: before.email,
      },
    });
  }

  private async rollbackSupplierRow(
    row: {
      action: ImportRowAction;
      entityId: string | null;
      beforeData: Prisma.JsonValue | null;
    },
    tenantId: string,
  ) {
    if (!row.entityId) return;

    if (row.action === ImportRowAction.CREATED) {
      await this.prisma.supplier.deleteMany({
        where: { id: row.entityId, tenantId },
      });
      return;
    }

    if (row.action !== ImportRowAction.UPDATED || !row.beforeData) return;
    const before = row.beforeData as any;

    await this.prisma.supplier.update({
      where: { id: row.entityId },
      data: {
        name: before.name,
        phone: before.phone,
        gstin: before.gstin,
        email: before.email,
      },
    });
  }

  async rollbackImport(params: {
    importId: string;
    tenantId: string;
    rollbackById?: string;
  }) {
    const importLog = await this.prisma.importLog.findFirst({
      where: {
        id: params.importId,
        tenantId: params.tenantId,
      },
      select: {
        id: true,
        entityType: true,
        status: true,
        rolledBackAt: true,
      },
    });

    if (!importLog) throw new NotFoundException('Import log not found');

    if (importLog.status !== ImportStatus.COMPLETED) {
      throw new BadRequestException(
        'Only completed imports can be rolled back.',
      );
    }

    if (importLog.rolledBackAt) {
      throw new BadRequestException('Import already rolled back.');
    }

    const rollbackRows = await this.prisma.importRowLog.findMany({
      where: {
        importLogId: importLog.id,
        action: {
          in: [ImportRowAction.CREATED, ImportRowAction.UPDATED],
        },
      },
      orderBy: { rowNumber: 'desc' },
      select: {
        action: true,
        entityId: true,
        beforeData: true,
      },
    });

    let reverted = 0;

    await this.prisma.$transaction(async () => {
      for (const row of rollbackRows) {
        if (importLog.entityType === ImportEntityType.INVENTORY) {
          await this.rollbackInventoryRow(row, params.tenantId);
        } else if (importLog.entityType === ImportEntityType.CUSTOMERS) {
          await this.rollbackCustomerRow(row, params.tenantId);
        } else {
          await this.rollbackSupplierRow(row, params.tenantId);
        }
        reverted += 1;
      }

      if (importLog.entityType === ImportEntityType.INVENTORY) {
        await this.prisma.inventoryLedger.deleteMany({
          where: {
            tenantId: params.tenantId,
            referenceType: 'IMPORT_BATCH',
            referenceId: importLog.id,
          },
        });
      }

      await this.prisma.importLog.update({
        where: { id: importLog.id },
        data: {
          status: ImportStatus.ROLLED_BACK,
          rolledBackAt: new Date(),
          rollbackById: params.rollbackById || null,
          summary: {
            rolledBack: true,
            revertedRows: reverted,
            rolledBackAt: new Date().toISOString(),
          },
        },
      });
    });

    return {
      importId: importLog.id,
      status: ImportStatus.ROLLED_BACK,
      revertedRows: reverted,
    };
  }

  getTemplate(entityTypeRaw: string) {
    const entityType = this.parseEntityType(entityTypeRaw);
    const config = this.getEntityConfig(entityType);

    const headers = config.fields.map((field) => field.label);
    const sample = config.fields.map((field) => field.sample);

    const csv = [
      headers.join(','),
      sample.map((cell) => this.toCsvValue(cell)).join(','),
    ].join('\n');

    return {
      entityType,
      fileName: `${String(entityType).toLowerCase()}_import_template.csv`,
      csv,
    };
  }
}
