import { describe, it, expect } from 'vitest';
import {
  normalizeStateCode,
  extractStateCodeFromGstin,
  extractStateCodeFromPlaceOfSupply,
  resolveStateCodeFromStateName,
} from '../gstState';

describe('normalizeStateCode', () => {
  it('returns empty string for null/undefined', () => {
    expect(normalizeStateCode(null)).toBe('');
    expect(normalizeStateCode(undefined)).toBe('');
  });

  it('pads single digit codes with leading zero', () => {
    expect(normalizeStateCode('1')).toBe('01');
    expect(normalizeStateCode('9')).toBe('09');
  });

  it('returns two digit codes as-is', () => {
    expect(normalizeStateCode('33')).toBe('33');
    expect(normalizeStateCode('01')).toBe('01');
  });

  it('trims to first 2 digits', () => {
    expect(normalizeStateCode('33001')).toBe('33');
  });

  it('strips non-digit characters', () => {
    expect(normalizeStateCode('33A')).toBe('33');
    expect(normalizeStateCode('A33')).toBe('33');
  });

  it('handles empty string', () => {
    expect(normalizeStateCode('')).toBe('');
  });
});

describe('extractStateCodeFromGstin', () => {
  it('extracts first 2 digits from valid GSTIN', () => {
    expect(extractStateCodeFromGstin('33AABCU9603R1ZM')).toBe('33');
    expect(extractStateCodeFromGstin('27AABCU9603R1ZM')).toBe('27');
  });

  it('returns empty for GSTIN shorter than 2 chars', () => {
    expect(extractStateCodeFromGstin('3')).toBe('');
    expect(extractStateCodeFromGstin('')).toBe('');
  });

  it('returns empty for null/undefined', () => {
    expect(extractStateCodeFromGstin(null)).toBe('');
    expect(extractStateCodeFromGstin(undefined)).toBe('');
  });

  it('handles lowercase GSTIN', () => {
    expect(extractStateCodeFromGstin('33aabcu9603r1zm')).toBe('33');
  });
});

describe('extractStateCodeFromPlaceOfSupply', () => {
  it('extracts state code from "33 - Tamil Nadu" format', () => {
    expect(extractStateCodeFromPlaceOfSupply('33 - Tamil Nadu')).toBe('33');
  });

  it('extracts state code from just the number', () => {
    expect(extractStateCodeFromPlaceOfSupply('27')).toBe('27');
  });

  it('extracts state code from "State: 33" format', () => {
    expect(extractStateCodeFromPlaceOfSupply('State: 33')).toBe('33');
  });

  it('returns empty for null/undefined', () => {
    expect(extractStateCodeFromPlaceOfSupply(null)).toBe('');
    expect(extractStateCodeFromPlaceOfSupply(undefined)).toBe('');
  });

  it('returns empty for empty string', () => {
    expect(extractStateCodeFromPlaceOfSupply('')).toBe('');
  });
});

describe('resolveStateCodeFromStateName', () => {
  it('resolves "Tamil Nadu" to 33', () => {
    expect(resolveStateCodeFromStateName('Tamil Nadu')).toBe('33');
  });

  it('resolves case-insensitively', () => {
    expect(resolveStateCodeFromStateName('tamil nadu')).toBe('33');
  });

  it('resolves alias "Andhra Pradesh" to 37', () => {
    expect(resolveStateCodeFromStateName('Andhra Pradesh')).toBe('37');
  });

  it('resolves alias "Odisha" to 21', () => {
    expect(resolveStateCodeFromStateName('Odisha')).toBe('21');
  });

  it('returns empty for null/undefined', () => {
    expect(resolveStateCodeFromStateName(null)).toBe('');
    expect(resolveStateCodeFromStateName(undefined)).toBe('');
  });

  it('returns empty for unknown state name', () => {
    expect(resolveStateCodeFromStateName('Fake State')).toBe('');
  });
});
