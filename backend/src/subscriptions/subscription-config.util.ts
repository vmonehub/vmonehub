import { Plan } from '@prisma/client';

export type CapabilitySource = 'plan' | 'addon' | 'override' | 'none';

export type ModuleName =
  | 'contacts'
  | 'inventory'
  | 'purchases'
  | 'expenses'
  | 'reports'
  | 'billing'
  | 'einvoice'
  | 'eway';

export interface ModuleConfig {
  basic?: boolean;
  advanced?: boolean;
  bulk?: boolean;
  api?: boolean;
  enabled?: boolean;
  monthlyLimit?: number;
}

export interface PlanConfigShape {
  code?: string;
  modules: Record<ModuleName, ModuleConfig>;
  limits: {
    users: number;
    usersUnlimited?: boolean;
    branches: number;
    branchesUnlimited?: boolean;
    invoicesPerYear: number;
    invoicesPerYearUnlimited?: boolean;
    products?: number;
    productsUnlimited?: boolean;
    customers?: number;
    customersUnlimited?: boolean;
    suppliers?: number;
    suppliersUnlimited?: boolean;
    importRows?: number;
    importRowsUnlimited?: boolean;
    exportRows?: number;
    exportRowsUnlimited?: boolean;
  };
  pricing: {
    yearlyBasePrice: number;
    currency: string;
    monthlyEnabled: boolean;
    terms: Array<{ years: number; discountPercent: number }>;
  };
}

const DEFAULT_TERMS = [
  { years: 1, discountPercent: 0 },
  { years: 2, discountPercent: 10 },
  { years: 3, discountPercent: 18 },
];

const DEFAULT_LIMITS: PlanConfigShape['limits'] = {
  users: 1,
  usersUnlimited: false,
  branches: 1,
  branchesUnlimited: false,
  invoicesPerYear: 1200,
  invoicesPerYearUnlimited: false,
  products: 0,
  productsUnlimited: false,
  customers: 0,
  customersUnlimited: false,
  suppliers: 0,
  suppliersUnlimited: false,
  importRows: 0,
  importRowsUnlimited: false,
  exportRows: 0,
  exportRowsUnlimited: false,
};

export const UNLIMITED_LIMIT = 999999;

const DEFAULT_MODULES: Record<ModuleName, ModuleConfig> = {
  contacts: { basic: false, advanced: false, bulk: false, api: false },
  inventory: { basic: false, advanced: false, bulk: false, api: false },
  purchases: { basic: false, advanced: false, bulk: false, api: false },
  expenses: { basic: false, advanced: false, bulk: false, api: false },
  reports: { basic: false, advanced: false, bulk: false, api: false },
  billing: { basic: true, advanced: false, bulk: false, api: false },
  einvoice: { enabled: false, advanced: false, monthlyLimit: 0 },
  eway: { enabled: false, advanced: false, monthlyLimit: 0 },
};

const LEGACY_FEATURE_ALIASES: Record<string, string> = {
  basic_customer: 'contacts_basic',
  advanced_supplier: 'contacts_advanced',
  basic_purchase: 'purchases_basic',
  advanced_purchase: 'purchases_advanced',
  expense_management: 'expenses_basic',
  basic_inventory: 'inventory_basic',
  advanced_inventory: 'inventory_advanced',
  basic_reports: 'reports_basic',
  advanced_reports: 'reports_advanced',
};

const MODULE_CAPABILITY_MAP: Array<{
  module: ModuleName;
  field: keyof ModuleConfig;
  capability: string;
}> = [
  { module: 'contacts', field: 'basic', capability: 'contacts_basic' },
  { module: 'contacts', field: 'advanced', capability: 'contacts_advanced' },
  { module: 'contacts', field: 'bulk', capability: 'contacts_bulk_import' },
  { module: 'inventory', field: 'basic', capability: 'inventory_basic' },
  { module: 'inventory', field: 'advanced', capability: 'inventory_advanced' },
  { module: 'inventory', field: 'bulk', capability: 'inventory_bulk_import' },
  { module: 'purchases', field: 'basic', capability: 'purchases_basic' },
  { module: 'purchases', field: 'advanced', capability: 'purchases_advanced' },
  { module: 'expenses', field: 'basic', capability: 'expenses_basic' },
  { module: 'expenses', field: 'advanced', capability: 'expenses_advanced' },
  { module: 'reports', field: 'basic', capability: 'reports_basic' },
  { module: 'reports', field: 'advanced', capability: 'reports_advanced' },
  { module: 'billing', field: 'basic', capability: 'billing_basic' },
  { module: 'billing', field: 'advanced', capability: 'billing_advanced' },
  { module: 'einvoice', field: 'enabled', capability: 'einvoice_basic' },
  { module: 'einvoice', field: 'advanced', capability: 'einvoice_advanced' },
  { module: 'eway', field: 'enabled', capability: 'eway_basic' },
  { module: 'eway', field: 'advanced', capability: 'eway_advanced' },
];

export const DEFAULT_CAPABILITY_KEYS = Array.from(
  new Set(MODULE_CAPABILITY_MAP.map((row) => row.capability)),
);

const toFiniteNumber = (value: unknown, fallback: number) => {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
};

const clampPercent = (value: unknown) => {
  const n = toFiniteNumber(value, 0);
  if (n < 0) return 0;
  if (n > 100) return 100;
  return n;
};

const normalizeTerms = (terms: unknown) => {
  if (!Array.isArray(terms)) return [...DEFAULT_TERMS];

  const normalized = terms
    .map((entry) => {
      const years = Math.max(1, Math.floor(toFiniteNumber((entry as any)?.years, 1)));
      const discountPercent = clampPercent((entry as any)?.discountPercent);
      return { years, discountPercent };
    })
    .filter((entry) => entry.years > 0);

  if (!normalized.length) return [...DEFAULT_TERMS];

  const byYears = new Map<number, { years: number; discountPercent: number }>();
  for (const row of normalized) {
    byYears.set(row.years, row);
  }

  return Array.from(byYears.values()).sort((a, b) => a.years - b.years);
};

const normalizeModuleConfig = (value: unknown, fallback: ModuleConfig): ModuleConfig => {
  const raw = value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
  return {
    basic:
      raw.basic === undefined
        ? Boolean(fallback.basic)
        : Boolean(raw.basic),
    advanced:
      raw.advanced === undefined
        ? Boolean(fallback.advanced)
        : Boolean(raw.advanced),
    bulk:
      raw.bulk === undefined
        ? Boolean(fallback.bulk)
        : Boolean(raw.bulk),
    api:
      raw.api === undefined
        ? Boolean(fallback.api)
        : Boolean(raw.api),
    enabled:
      raw.enabled === undefined
        ? Boolean(fallback.enabled)
        : Boolean(raw.enabled),
    monthlyLimit: Math.max(0, Math.floor(toFiniteNumber(raw.monthlyLimit, Number(fallback.monthlyLimit || 0)))),
  };
};

const getNormalizedLegacyKey = (featureKey: string) => {
  const key = String(featureKey || '').trim();
  return LEGACY_FEATURE_ALIASES[key] || key;
};

const normalizeLimitWithUnlimited = (
  rawLimits: Record<string, unknown>,
  key: keyof PlanConfigShape['limits'],
  fallback: number,
  min: number,
) => {
  const unlimitedKey = `${String(key)}Unlimited` as keyof PlanConfigShape['limits'];
  const explicitUnlimited = Boolean(rawLimits[unlimitedKey as string]);
  const normalizedValue = Math.max(
    min,
    Math.floor(toFiniteNumber(rawLimits[String(key)], fallback)),
  );
  const inferredUnlimited = normalizedValue >= UNLIMITED_LIMIT;
  const isUnlimited = explicitUnlimited || inferredUnlimited;

  return {
    value: isUnlimited ? UNLIMITED_LIMIT : normalizedValue,
    unlimited: isUnlimited,
  };
};

export const buildLegacyModuleConfigFromFeatures = (
  featureKeys: string[],
  planName?: string,
): Record<ModuleName, ModuleConfig> => {
  const modules: Record<ModuleName, ModuleConfig> = JSON.parse(
    JSON.stringify(DEFAULT_MODULES),
  );

  for (const inputKey of featureKeys || []) {
    const key = getNormalizedLegacyKey(inputKey);

    if (key === 'contacts_basic') modules.contacts.basic = true;
    if (key === 'contacts_advanced') {
      modules.contacts.advanced = true;
      modules.contacts.basic = true;
      modules.contacts.bulk = true;
    }
    if (key === 'contacts_bulk_import') modules.contacts.bulk = true;

    if (key === 'inventory_basic') modules.inventory.basic = true;
    if (key === 'inventory_advanced') {
      modules.inventory.advanced = true;
      modules.inventory.basic = true;
      modules.inventory.bulk = true;
    }
    if (key === 'inventory_bulk_import') modules.inventory.bulk = true;

    if (key === 'purchases_basic') modules.purchases.basic = true;
    if (key === 'purchases_advanced') {
      modules.purchases.advanced = true;
      modules.purchases.basic = true;
    }

    if (key === 'expenses_basic') modules.expenses.basic = true;
    if (key === 'expenses_advanced') {
      modules.expenses.advanced = true;
      modules.expenses.basic = true;
    }

    if (key === 'reports_basic') modules.reports.basic = true;
    if (key === 'reports_advanced') {
      modules.reports.advanced = true;
      modules.reports.basic = true;
    }

    if (key === 'einvoice_basic') modules.einvoice.enabled = true;
    if (key === 'einvoice_advanced') {
      modules.einvoice.enabled = true;
      modules.einvoice.advanced = true;
    }
    if (key === 'eway_basic') modules.eway.enabled = true;
    if (key === 'eway_advanced') {
      modules.eway.enabled = true;
      modules.eway.advanced = true;
    }
  }

  const normalizedPlanName = String(planName || '').trim().toLowerCase();
  if (normalizedPlanName.includes('starter')) {
    modules.contacts.basic = true;
    modules.inventory.basic = true;
    modules.purchases.basic = true;
    modules.expenses.basic = true;
    modules.reports.basic = true;
    modules.billing.basic = true;
  }
  if (
    normalizedPlanName.includes('standard') ||
    normalizedPlanName.includes('premium') ||
    normalizedPlanName.includes('enterprise')
  ) {
    for (const name of ['contacts', 'inventory', 'purchases', 'expenses', 'reports', 'billing'] as ModuleName[]) {
      modules[name].basic = true;
      modules[name].advanced = true;
      if (name === 'contacts' || name === 'inventory') {
        modules[name].bulk = true;
      }
    }
  }

  return modules;
};

export const normalizePlanConfig = (args: {
  config: unknown;
  plan?: Pick<Plan, 'name' | 'yearlyPrice' | 'monthlyPrice' | 'userLimit' | 'branchLimit' | 'invoiceLimit'>;
  featureKeys?: string[];
}): PlanConfigShape => {
  const raw = args.config && typeof args.config === 'object'
    ? (args.config as Record<string, unknown>)
    : {};

  const rawModules =
    raw.modules && typeof raw.modules === 'object'
      ? (raw.modules as Record<string, unknown>)
      : {};

  const legacyModules = buildLegacyModuleConfigFromFeatures(
    args.featureKeys || [],
    args.plan?.name,
  );

  const modules: Record<ModuleName, ModuleConfig> = {
    contacts: normalizeModuleConfig(rawModules.contacts, legacyModules.contacts),
    inventory: normalizeModuleConfig(rawModules.inventory, legacyModules.inventory),
    purchases: normalizeModuleConfig(rawModules.purchases, legacyModules.purchases),
    expenses: normalizeModuleConfig(rawModules.expenses, legacyModules.expenses),
    reports: normalizeModuleConfig(rawModules.reports, legacyModules.reports),
    billing: normalizeModuleConfig(rawModules.billing, legacyModules.billing),
    einvoice: normalizeModuleConfig(rawModules.einvoice, legacyModules.einvoice),
    eway: normalizeModuleConfig(rawModules.eway, legacyModules.eway),
  };

  if (modules.contacts.advanced) {
    modules.contacts.basic = true;
    modules.contacts.bulk = true;
  }
  if (modules.inventory.advanced) {
    modules.inventory.basic = true;
    modules.inventory.bulk = true;
  }
  if (modules.purchases.advanced) modules.purchases.basic = true;
  if (modules.expenses.advanced) modules.expenses.basic = true;
  if (modules.reports.advanced) modules.reports.basic = true;
  if (modules.billing.advanced) modules.billing.basic = true;
  if (modules.einvoice.advanced) modules.einvoice.enabled = true;
  if (modules.eway.advanced) modules.eway.enabled = true;

  const rawLimits =
    raw.limits && typeof raw.limits === 'object'
      ? (raw.limits as Record<string, unknown>)
      : {};

  const usersLimit = normalizeLimitWithUnlimited(
    rawLimits,
    'users',
    Number(args.plan?.userLimit || DEFAULT_LIMITS.users),
    1,
  );
  const branchesLimit = normalizeLimitWithUnlimited(
    rawLimits,
    'branches',
    Number(args.plan?.branchLimit || DEFAULT_LIMITS.branches),
    1,
  );
  const invoicesLimit = normalizeLimitWithUnlimited(
    rawLimits,
    'invoicesPerYear',
    Number(args.plan?.invoiceLimit || DEFAULT_LIMITS.invoicesPerYear),
    1,
  );
  const productsLimit = normalizeLimitWithUnlimited(
    rawLimits,
    'products',
    DEFAULT_LIMITS.products || 0,
    0,
  );
  const customersLimit = normalizeLimitWithUnlimited(
    rawLimits,
    'customers',
    DEFAULT_LIMITS.customers || 0,
    0,
  );
  const suppliersLimit = normalizeLimitWithUnlimited(
    rawLimits,
    'suppliers',
    DEFAULT_LIMITS.suppliers || 0,
    0,
  );
  const importRowsLimit = normalizeLimitWithUnlimited(
    rawLimits,
    'importRows',
    DEFAULT_LIMITS.importRows || 0,
    0,
  );
  const exportRowsLimit = normalizeLimitWithUnlimited(
    rawLimits,
    'exportRows',
    DEFAULT_LIMITS.exportRows || 0,
    0,
  );

  const limits: PlanConfigShape['limits'] = {
    users: usersLimit.value,
    usersUnlimited: usersLimit.unlimited,
    branches: branchesLimit.value,
    branchesUnlimited: branchesLimit.unlimited,
    invoicesPerYear: invoicesLimit.value,
    invoicesPerYearUnlimited: invoicesLimit.unlimited,
    products: productsLimit.value,
    productsUnlimited: productsLimit.unlimited,
    customers: customersLimit.value,
    customersUnlimited: customersLimit.unlimited,
    suppliers: suppliersLimit.value,
    suppliersUnlimited: suppliersLimit.unlimited,
    importRows: importRowsLimit.value,
    importRowsUnlimited: importRowsLimit.unlimited,
    exportRows: exportRowsLimit.value,
    exportRowsUnlimited: exportRowsLimit.unlimited,
  };

  const rawPricing =
    raw.pricing && typeof raw.pricing === 'object'
      ? (raw.pricing as Record<string, unknown>)
      : {};

  const pricing: PlanConfigShape['pricing'] = {
    yearlyBasePrice: Math.max(
      0,
      toFiniteNumber(rawPricing.yearlyBasePrice, Number(args.plan?.yearlyPrice || 0)),
    ),
    currency: String(rawPricing.currency || 'INR').trim().toUpperCase() || 'INR',
    monthlyEnabled: false,
    terms: normalizeTerms(rawPricing.terms),
  };

  const code = String(raw.code || '').trim().toUpperCase();

  return {
    code: code || undefined,
    modules,
    limits,
    pricing,
  };
};

export const getCapabilityMapFromConfig = (
  config: PlanConfigShape,
  source: CapabilitySource,
) => {
  const features: Record<string, boolean> = {};
  const sources: Record<string, CapabilitySource> = {};

  for (const key of DEFAULT_CAPABILITY_KEYS) {
    features[key] = false;
    sources[key] = 'none';
  }

  for (const mapRow of MODULE_CAPABILITY_MAP) {
    const enabled = Boolean(config.modules[mapRow.module]?.[mapRow.field]);
    features[mapRow.capability] = enabled;
    sources[mapRow.capability] = enabled ? source : 'none';
  }

  return { features, sources };
};

export const resolveSubscriptionPricing = (
  config: PlanConfigShape,
  termYearsInput?: number,
) => {
  const terms = config.pricing.terms.length
    ? config.pricing.terms
    : [...DEFAULT_TERMS];

  const normalizedTermYears = Math.max(1, Math.floor(toFiniteNumber(termYearsInput, 1)));
  const selectedTerm =
    terms.find((term) => term.years === normalizedTermYears) ||
    terms.find((term) => term.years === 1) ||
    terms[0];

  const yearlyBasePrice = Math.max(0, toFiniteNumber(config.pricing.yearlyBasePrice, 0));
  const grossAmount = yearlyBasePrice * selectedTerm.years;
  const discountPercent = clampPercent(selectedTerm.discountPercent);
  const discountAmount = (grossAmount * discountPercent) / 100;
  const netAmount = grossAmount - discountAmount;

  return {
    yearlyBasePrice,
    termYears: selectedTerm.years,
    terms,
    discountPercent,
    grossAmount,
    discountAmount,
    netAmount,
  };
};

export const getDefaultCompactPlanConfig = (
  planCode: 'STARTER' | 'STANDARD' | 'PREMIUM',
): PlanConfigShape => {
  if (planCode === 'STARTER') {
    return {
      code: 'STARTER',
      modules: {
        contacts: { basic: true, advanced: false, bulk: false },
        inventory: { basic: true, advanced: false, bulk: false },
        purchases: { basic: true, advanced: false },
        expenses: { basic: true, advanced: false },
        reports: { basic: true, advanced: false },
        billing: { basic: true, advanced: false },
        einvoice: { enabled: false, advanced: false, monthlyLimit: 0 },
        eway: { enabled: false, advanced: false, monthlyLimit: 0 },
      },
      limits: {
        users: 2,
        branches: 1,
        invoicesPerYear: 1200,
        products: 1000,
        customers: 1000,
        suppliers: 1000,
        importRows: 0,
        exportRows: 1000,
      },
      pricing: {
        yearlyBasePrice: 4999,
        currency: 'INR',
        monthlyEnabled: false,
        terms: [...DEFAULT_TERMS],
      },
    };
  }

  if (planCode === 'STANDARD') {
    return {
      code: 'STANDARD',
      modules: {
        contacts: { basic: true, advanced: true, bulk: true },
        inventory: { basic: true, advanced: true, bulk: true },
        purchases: { basic: true, advanced: true },
        expenses: { basic: true, advanced: true },
        reports: { basic: true, advanced: true },
        billing: { basic: true, advanced: true },
        einvoice: { enabled: true, advanced: false, monthlyLimit: 100 },
        eway: { enabled: true, advanced: false, monthlyLimit: 150 },
      },
      limits: {
        users: 5,
        branches: 2,
        invoicesPerYear: 6000,
        products: 10000,
        customers: 10000,
        suppliers: 10000,
        importRows: 5000,
        exportRows: 5000,
      },
      pricing: {
        yearlyBasePrice: 9999,
        currency: 'INR',
        monthlyEnabled: false,
        terms: [...DEFAULT_TERMS],
      },
    };
  }

  return {
    code: 'PREMIUM',
    modules: {
      contacts: { basic: true, advanced: true, bulk: true },
      inventory: { basic: true, advanced: true, bulk: true },
      purchases: { basic: true, advanced: true },
      expenses: { basic: true, advanced: true },
      reports: { basic: true, advanced: true },
      billing: { basic: true, advanced: true },
      einvoice: { enabled: true, advanced: true, monthlyLimit: 2000 },
      eway: { enabled: true, advanced: true, monthlyLimit: 2500 },
    },
    limits: {
      users: 15,
      branches: 5,
      invoicesPerYear: 25000,
      products: 50000,
      customers: 50000,
      suppliers: 50000,
      importRows: 20000,
      exportRows: 20000,
    },
    pricing: {
      yearlyBasePrice: 19999,
      currency: 'INR',
      monthlyEnabled: false,
      terms: [...DEFAULT_TERMS],
    },
  };
};
