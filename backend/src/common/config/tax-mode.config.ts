import { NonGstBillingMode, TaxMode } from '@prisma/client';

export const GST_INVOICE_FIELDS = [
  'placeOfSupply',
  'supplyType',
  'stateCode',
  'taxBreakdown',
  'cgstTotal',
  'sgstTotal',
  'igstTotal',
  'taxTotal',
] as const;

export type TaxModeContext = {
  tenantDefaultTaxMode: TaxMode;
  branchTaxModeOverride: TaxMode | null;
  effectiveTaxMode: TaxMode;
  nonGstBillingMode: NonGstBillingMode;
};

const asRecord = (value: unknown): Record<string, unknown> =>
  value && typeof value === 'object' ? (value as Record<string, unknown>) : {};

export const normalizeTaxMode = (
  value: unknown,
  fallback: TaxMode = TaxMode.GST,
): TaxMode => {
  const normalized = String(value || '')
    .trim()
    .toUpperCase();
  if (normalized === TaxMode.NON_GST) return TaxMode.NON_GST;
  if (normalized === TaxMode.GST) return TaxMode.GST;
  return fallback;
};

export const normalizeNonGstBillingMode = (
  value: unknown,
  fallback: NonGstBillingMode = NonGstBillingMode.CUSTOMER_OPTIONAL,
): NonGstBillingMode => {
  const normalized = String(value || '')
    .trim()
    .toUpperCase();
  if (normalized === NonGstBillingMode.CUSTOMER_DISABLED) {
    return NonGstBillingMode.CUSTOMER_DISABLED;
  }
  if (normalized === NonGstBillingMode.CUSTOMER_OPTIONAL) {
    return NonGstBillingMode.CUSTOMER_OPTIONAL;
  }
  return fallback;
};

export const resolveTenantDefaultTaxMode = (tenant: {
  defaultTaxMode?: TaxMode | null;
  businessConfig?: unknown;
}) => {
  if (tenant?.defaultTaxMode) {
    return normalizeTaxMode(tenant.defaultTaxMode, TaxMode.GST);
  }

  const config = asRecord(tenant?.businessConfig);
  return normalizeTaxMode(config.defaultTaxMode, TaxMode.GST);
};

export const resolveTaxModeContext = (params: {
  tenant: {
    defaultTaxMode?: TaxMode | null;
    businessConfig?: unknown;
  };
  branch?: {
    taxMode?: TaxMode | null;
    nonGstBillingMode?: NonGstBillingMode | null;
  } | null;
}): TaxModeContext => {
  const tenantDefaultTaxMode = resolveTenantDefaultTaxMode(params.tenant);
  const branchTaxModeOverride = params.branch?.taxMode
    ? normalizeTaxMode(params.branch.taxMode, tenantDefaultTaxMode)
    : null;
  const effectiveTaxMode = branchTaxModeOverride || tenantDefaultTaxMode;
  const nonGstBillingMode = normalizeNonGstBillingMode(
    params.branch?.nonGstBillingMode,
    NonGstBillingMode.CUSTOMER_OPTIONAL,
  );

  return {
    tenantDefaultTaxMode,
    branchTaxModeOverride,
    effectiveTaxMode,
    nonGstBillingMode,
  };
};

export const sanitizeInvoicePayloadByTaxMode = (
  taxMode: TaxMode,
  payload: unknown,
) => {
  const data = asRecord(payload);
  const sanitized: Record<string, unknown> = {
    ...data,
  };

  if (taxMode !== TaxMode.NON_GST) {
    return sanitized;
  }

  GST_INVOICE_FIELDS.forEach((field) => {
    delete sanitized[field];
  });

  sanitized.placeOfSupply = null;

  const items = Array.isArray(data.items) ? data.items : [];
  sanitized.items = items.map((raw) => {
    const item = asRecord(raw);
    return {
      ...item,
      taxRate: 0,
      cgst: 0,
      sgst: 0,
      igst: 0,
    };
  });

  return sanitized;
};
