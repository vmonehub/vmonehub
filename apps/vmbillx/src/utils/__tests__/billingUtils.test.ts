import { describe, it, expect } from 'vitest';
import { 
    resolveSalesDocumentType, 
    getSalesDocumentLabel, 
    formatCurrency, 
    normalizeReminderPhone,
    mapInvoiceRowToSalesRegisterRow
} from '../billingUtils';

describe('billingUtils', () => {
    describe('resolveSalesDocumentType', () => {
        it('should resolve PROFORMA correctly', () => {
            expect(resolveSalesDocumentType({ documentType: 'PROFORMA' })).toBe('PROFORMA');
        });

        it('should resolve DN correctly', () => {
            expect(resolveSalesDocumentType({ documentType: 'DN' })).toBe('DN');
        });

        it('should resolve QUO correctly', () => {
            expect(resolveSalesDocumentType({ documentType: 'QUO' })).toBe('QUO');
            expect(resolveSalesDocumentType({ status: 'QUOTATION' })).toBe('QUO');
        });

        it('should default to INV', () => {
            expect(resolveSalesDocumentType({})).toBe('INV');
            expect(resolveSalesDocumentType({ documentType: 'RANDOM' })).toBe('INV');
        });
    });

    describe('getSalesDocumentLabel', () => {
        it('should return correct labels', () => {
            expect(getSalesDocumentLabel({ documentType: 'PROFORMA' })).toBe('Proforma Invoice');
            expect(getSalesDocumentLabel({ documentType: 'DN' })).toBe('Delivery Challan');
            expect(getSalesDocumentLabel({ documentType: 'QUO' })).toBe('Quotation');
            expect(getSalesDocumentLabel({ documentType: 'INV' })).toBe('Sales Invoice');
        });
    });

    describe('formatCurrency', () => {
        it('should format numbers correctly in INR', () => {
            // Using a simple check to avoid locale-specific failures in different environments
            // though we specified 'en-IN'
            const result = formatCurrency(1234.5);
            expect(result).toContain('₹');
            expect(result).toContain('1,234.50');
        });

        it('should handle null/undefined', () => {
            expect(formatCurrency(null)).toContain('0.00');
            expect(formatCurrency(undefined)).toContain('0.00');
        });
    });

    describe('normalizeReminderPhone', () => {
        it('should extract last 10 digits', () => {
            expect(normalizeReminderPhone('+91 9876543210')).toBe('9876543210');
            expect(normalizeReminderPhone('09876543210')).toBe('9876543210');
            expect(normalizeReminderPhone('9876543210')).toBe('9876543210');
        });

        it('should handle empty input', () => {
            expect(normalizeReminderPhone('')).toBe('');
            expect(normalizeReminderPhone(null)).toBe('');
        });
    });

    describe('mapInvoiceRowToSalesRegisterRow', () => {
        it('should map a basic invoice correctly', () => {
            const rawInvoice = {
                id: '123',
                customer: { name: 'Test Customer' },
                subtotal: 100,
                taxTotal: 18,
                status: 'PAID',
                paymentTerms: JSON.stringify({
                    compliance: { irnStatus: 'GENERATED' }
                })
            };

            const result = mapInvoiceRowToSalesRegisterRow(rawInvoice);

            expect(result.customer).toBe('Test Customer');
            expect(result.grandTotal).toBe(118);
            expect(result.paymentStatus).toBe('PAID');
            expect(result.compliance.irnStatus).toBe('GENERATED');
        });

        it('should handle Walk-in customer', () => {
            const result = mapInvoiceRowToSalesRegisterRow({});
            expect(result.customer).toBe('Walk-in');
        });
    });
});
