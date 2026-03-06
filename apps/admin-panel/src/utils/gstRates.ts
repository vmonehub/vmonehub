const MAX_GST_RATE = 100;

function roundRate(rate: number): number {
  return Math.round((rate + Number.EPSILON) * 100) / 100;
}

export function normalizeGstRate(value: unknown): number | null {
  if (value === null || value === undefined) return null;

  const raw = String(value).trim().replace('%', '');
  if (!raw) return null;

  const rate = Number(raw);
  if (!Number.isFinite(rate) || rate < 0 || rate > MAX_GST_RATE) return null;
  return roundRate(rate);
}

export function normalizeGstRates(
  value: unknown,
  fallback: number[] = [],
): number[] {
  const source = Array.isArray(value) ? value : fallback;
  const mapped = source
    .map((rate) => normalizeGstRate(rate))
    .filter((rate): rate is number => rate !== null);

  const unique = Array.from(new Set(mapped));
  if (unique.length === 0) return [...fallback];
  return unique.sort((a, b) => a - b);
}

export function resolveDefaultGstRate(
  rates: number[],
  preferred?: unknown,
): number {
  const normalizedRates = normalizeGstRates(rates);
  const parsedPreferred = normalizeGstRate(preferred);
  if (
    parsedPreferred !== null &&
    normalizedRates.includes(parsedPreferred)
  ) {
    return parsedPreferred;
  }
  return normalizedRates[normalizedRates.length - 1] ?? 0;
}

export function buildGstRateOptions(
  rates: number[],
  currentRate?: unknown,
): number[] {
  const normalizedRates = normalizeGstRates(rates);
  const parsedCurrent = normalizeGstRate(currentRate);
  if (parsedCurrent === null || normalizedRates.includes(parsedCurrent)) {
    return normalizedRates;
  }
  return [...normalizedRates, parsedCurrent].sort((a, b) => a - b);
}
