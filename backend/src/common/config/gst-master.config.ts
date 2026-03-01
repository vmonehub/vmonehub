export interface AdminGstMasterConfig {
  rates: number[];
  defaultPrimary: number | null;
  defaultSecondary: number | null;
}

const MAX_GST_RATE = 100;

export const EMPTY_ADMIN_GST_MASTER: AdminGstMasterConfig = {
  rates: [],
  defaultPrimary: null,
  defaultSecondary: null,
};

export const ADMIN_GST_MASTER_SECTION = 'gst-master';

export function normalizeGstRate(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  const raw = String(value).trim().replace('%', '');
  if (!raw) return null;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed < 0 || parsed > MAX_GST_RATE) {
    return null;
  }
  return Math.round((parsed + Number.EPSILON) * 100) / 100;
}

export function normalizeGstRates(
  value: unknown,
  fallback: number[] = [],
): number[] {
  const source = Array.isArray(value) ? value : fallback;
  const normalized = source
    .map((rate) => normalizeGstRate(rate))
    .filter((rate): rate is number => rate !== null);
  const unique = Array.from(new Set(normalized)).sort((a, b) => a - b);
  return unique.length > 0 ? unique : [...fallback].sort((a, b) => a - b);
}

export function resolvePrimaryGstRate(
  rates: number[],
  preferred: unknown,
): number {
  const parsedPreferred = normalizeGstRate(preferred);
  if (parsedPreferred !== null && rates.includes(parsedPreferred)) {
    return parsedPreferred;
  }
  return rates[rates.length - 1] ?? 0;
}

export function resolveOptionalPrimaryGstRate(
  rates: number[],
  preferred: unknown,
): number | null {
  const parsedPreferred = normalizeGstRate(preferred);
  if (parsedPreferred !== null && rates.includes(parsedPreferred)) {
    return parsedPreferred;
  }
  return null;
}

export function resolveSecondaryGstRate(
  rates: number[],
  preferred: unknown,
  primary: number,
): number | null {
  const parsedPreferred = normalizeGstRate(preferred);
  if (
    parsedPreferred !== null &&
    parsedPreferred !== primary &&
    rates.includes(parsedPreferred)
  ) {
    return parsedPreferred;
  }
  return null;
}

export function normalizeAdminGstMasterConfig(
  data: unknown,
  fallback: AdminGstMasterConfig = EMPTY_ADMIN_GST_MASTER,
): AdminGstMasterConfig {
  const source =
    data && typeof data === 'object'
      ? (data as Record<string, unknown>)
      : ({} as Record<string, unknown>);

  const rates = normalizeGstRates(source.rates, fallback.rates);
  const defaultPrimary = resolveOptionalPrimaryGstRate(
    rates,
    source.defaultPrimary ?? source.defaultGstRate ?? fallback.defaultPrimary,
  );
  const defaultSecondary =
    defaultPrimary === null
      ? null
      : resolveSecondaryGstRate(
          rates,
          source.defaultSecondary ??
            source.defaultGstRateSecondary ??
            fallback.defaultSecondary,
          defaultPrimary,
        );

  return {
    rates,
    defaultPrimary,
    defaultSecondary,
  };
}

export function resolveTenantDefaultsFromGlobal(
  globalConfig: AdminGstMasterConfig,
  preferredPrimary: unknown,
  preferredSecondary: unknown,
) {
  const primary =
    resolveOptionalPrimaryGstRate(globalConfig.rates, preferredPrimary) ??
    resolvePrimaryGstRate(globalConfig.rates, globalConfig.defaultPrimary);

  const secondary =
    resolveSecondaryGstRate(globalConfig.rates, preferredSecondary, primary) ??
    resolveSecondaryGstRate(
      globalConfig.rates,
      globalConfig.defaultSecondary,
      primary,
    );

  return { primary, secondary };
}
