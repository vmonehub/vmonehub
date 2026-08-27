import { describe, it, expect } from 'vitest';
import {
  normalizeGstRate,
  normalizeGstRates,
  resolveDefaultGstRate,
  buildGstRateOptions,
} from '../gstRates';

describe('normalizeGstRate', () => {
  it('returns null for null/undefined', () => {
    expect(normalizeGstRate(null)).toBeNull();
    expect(normalizeGstRate(undefined)).toBeNull();
  });

  it('returns null for empty string', () => {
    expect(normalizeGstRate('')).toBeNull();
  });

  it('returns null for negative values', () => {
    expect(normalizeGstRate(-5)).toBeNull();
  });

  it('returns null for values exceeding 100', () => {
    expect(normalizeGstRate(150)).toBeNull();
  });

  it('returns null for non-numeric strings', () => {
    expect(normalizeGstRate('abc')).toBeNull();
  });

  it('normalizes valid numeric rates', () => {
    expect(normalizeGstRate(18)).toBe(18);
    expect(normalizeGstRate(5)).toBe(5);
    expect(normalizeGstRate(0)).toBe(0);
  });

  it('handles string values with percentage sign', () => {
    expect(normalizeGstRate('18%')).toBe(18);
    expect(normalizeGstRate('5 %')).toBe(5);
  });

  it('handles decimal rates', () => {
    expect(normalizeGstRate('12.5')).toBe(12.5);
    expect(normalizeGstRate(14.5)).toBe(14.5);
  });

  it('accepts 100 as valid', () => {
    expect(normalizeGstRate(100)).toBe(100);
  });
});

describe('normalizeGstRates', () => {
  it('returns empty array when input is null and no fallback', () => {
    expect(normalizeGstRates(null)).toEqual([]);
  });

  it('returns fallback when input is invalid', () => {
    expect(normalizeGstRates(null, [5, 12, 18])).toEqual([5, 12, 18]);
  });

  it('normalizes and deduplicates rates', () => {
    expect(normalizeGstRates([18, 5, 18, '12', 5])).toEqual([5, 12, 18]);
  });

  it('returns sorted rates', () => {
    expect(normalizeGstRates([18, 5, 28, 12])).toEqual([5, 12, 18, 28]);
  });

  it('filters out invalid rates', () => {
    expect(normalizeGstRates([18, -5, 200, 'abc', 5])).toEqual([5, 18]);
  });

  it('returns fallback when all rates are invalid', () => {
    expect(normalizeGstRates([-1, 200, 'abc'], [0, 18])).toEqual([0, 18]);
  });
});

describe('resolveDefaultGstRate', () => {
  it('returns preferred rate when it exists in rates', () => {
    expect(resolveDefaultGstRate([5, 12, 18], 12)).toBe(12);
  });

  it('returns highest rate when preferred is not in rates', () => {
    expect(resolveDefaultGstRate([5, 12, 18], 28)).toBe(18);
  });

  it('returns highest rate when preferred is not provided', () => {
    expect(resolveDefaultGstRate([5, 12, 18])).toBe(18);
  });

  it('returns 0 for empty rates array', () => {
    expect(resolveDefaultGstRate([])).toBe(0);
  });

  it('handles single rate', () => {
    expect(resolveDefaultGstRate([18])).toBe(18);
  });
});

describe('buildGstRateOptions', () => {
  it('returns rates when current is already included', () => {
    expect(buildGstRateOptions([5, 12, 18], 12)).toEqual([5, 12, 18]);
  });

  it('adds current rate to options when not included', () => {
    expect(buildGstRateOptions([5, 18], 12)).toEqual([5, 12, 18]);
  });

  it('returns rates when current is null', () => {
    expect(buildGstRateOptions([5, 18], null)).toEqual([5, 18]);
  });

  it('returns rates when current is undefined', () => {
    expect(buildGstRateOptions([5, 18])).toEqual([5, 18]);
  });

  it('returns sorted result with added rate', () => {
    expect(buildGstRateOptions([5, 28], 18)).toEqual([5, 18, 28]);
  });
});
