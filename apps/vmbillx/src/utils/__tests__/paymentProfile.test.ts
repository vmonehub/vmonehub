import { describe, it, expect } from 'vitest';
import {
  isValidUpiId,
  normalizeUpiId,
  normalizePaymentBankDetails,
  isBankDetailsComplete,
} from '../paymentProfile';

describe('normalizeUpiId', () => {
  it('normalizes to lowercase', () => {
    expect(normalizeUpiId('USER@UPI')).toBe('user@upi');
  });

  it('removes whitespace', () => {
    expect(normalizeUpiId('user @ upi')).toBe('user@upi');
  });

  it('returns empty for null/undefined', () => {
    expect(normalizeUpiId(null)).toBe('');
    expect(normalizeUpiId(undefined)).toBe('');
  });
});

describe('isValidUpiId', () => {
  it('validates correct UPI IDs', () => {
    expect(isValidUpiId('user@upi')).toBe(true);
    expect(isValidUpiId('merchant@ybl')).toBe(true);
    expect(isValidUpiId('user@okaxis')).toBe(true);
  });

  it('rejects UPI IDs without @', () => {
    expect(isValidUpiId('userupi')).toBe(false);
  });

  it('rejects empty UPI IDs', () => {
    expect(isValidUpiId('')).toBe(false);
    expect(isValidUpiId(null)).toBe(false);
    expect(isValidUpiId(undefined)).toBe(false);
  });

  it('rejects UPI IDs with only @ and no handle', () => {
    expect(isValidUpiId('@upi')).toBe(false);
  });

  it('rejects UPI IDs with only @ and no provider', () => {
    expect(isValidUpiId('user@')).toBe(false);
  });

  it('normalizes case before validation', () => {
    expect(isValidUpiId('USER@UPI')).toBe(true);
  });
});

describe('normalizePaymentBankDetails', () => {
  it('normalizes bank details from standard fields', () => {
    const result = normalizePaymentBankDetails({
      bankAccountName: 'John Doe',
      bankAccountNumber: '1234567890',
      bankIFSC: 'sbin0001234',
      bankName: 'SBI',
      bankBranch: 'Chennai',
    });

    expect(result.bankAccountName).toBe('John Doe');
    expect(result.bankAccountNumber).toBe('1234567890');
    expect(result.bankIFSC).toBe('SBIN0001234');
    expect(result.bankName).toBe('SBI');
    expect(result.bankBranch).toBe('Chennai');
  });

  it('normalizes from legacy field names', () => {
    const result = normalizePaymentBankDetails({
      accountName: 'John Doe',
      accountNumber: '1234567890',
      ifscCode: 'sbin0001234',
      bankName: 'SBI',
      branchName: 'Chennai',
    });

    expect(result.bankAccountName).toBe('John Doe');
    expect(result.bankIFSC).toBe('SBIN0001234');
  });

  it('returns empty strings for null input', () => {
    const result = normalizePaymentBankDetails(null);
    expect(result.bankAccountName).toBe('');
    expect(result.bankAccountNumber).toBe('');
    expect(result.bankIFSC).toBe('');
  });

  it('uppercases IFSC code', () => {
    const result = normalizePaymentBankDetails({
      bankIFSC: 'hdfc0001234',
    });
    expect(result.bankIFSC).toBe('HDFC0001234');
  });
});

describe('isBankDetailsComplete', () => {
  it('returns true when all fields are filled', () => {
    expect(
      isBankDetailsComplete({
        bankAccountName: 'John',
        bankAccountNumber: '123',
        bankIFSC: 'SBIN0001',
        bankName: 'SBI',
        bankBranch: 'Chennai',
      }),
    ).toBe(true);
  });

  it('returns false when any field is empty', () => {
    expect(
      isBankDetailsComplete({
        bankAccountName: '',
        bankAccountNumber: '123',
        bankIFSC: 'SBIN0001',
        bankName: 'SBI',
        bankBranch: 'Chennai',
      }),
    ).toBe(false);

    expect(
      isBankDetailsComplete({
        bankAccountName: 'John',
        bankAccountNumber: '123',
        bankIFSC: '',
        bankName: 'SBI',
        bankBranch: 'Chennai',
      }),
    ).toBe(false);
  });

  it('returns false for all empty fields', () => {
    expect(
      isBankDetailsComplete({
        bankAccountName: '',
        bankAccountNumber: '',
        bankIFSC: '',
        bankName: '',
        bankBranch: '',
      }),
    ).toBe(false);
  });
});
