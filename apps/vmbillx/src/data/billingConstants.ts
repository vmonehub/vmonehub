export type InvoiceStatusFilter = 'ALL' | 'PAID' | 'UNPAID' | 'CANCELLED';
export type SalesDocumentFilter = 'ALL' | 'INV' | 'QUO' | 'PROFORMA' | 'DN';
export type DatePreset = 'ALL_TIME' | 'TODAY' | 'LAST_7_DAYS' | 'THIS_MONTH' | 'CUSTOM';

export const BILLING_INVOICE_PRINT_ROOT_ID = 'billing-invoice-print-root';
export const BILLING_BULK_PRINT_ROOT_ID = 'billing-bulk-print-root';

export const INVOICE_COPY_VARIANTS = [
    { key: 'original', label: 'ORIGINAL FOR RECIPIENT' },
    { key: 'duplicate', label: 'DUPLICATE' },
    { key: 'triplicate', label: 'TRIPLICATE' },
] as const;

export const getActiveInvoiceCopies = (shopDetails?: { printDuplicateCopy?: boolean; printTriplicateCopy?: boolean }) => {
    return INVOICE_COPY_VARIANTS.filter(copy => {
        if (copy.key === 'duplicate' && shopDetails?.printDuplicateCopy === false) return false;
        if (copy.key === 'triplicate' && shopDetails?.printTriplicateCopy === false) return false;
        return true;
    });
};

export const INVOICE_COPY_PAGE_BREAK_STYLE = `
    @media print {
        .invoice-copy-page-break {
            page-break-after: always;
            break-after: page;
        }
        .invoice-copy-page-break:last-child {
            page-break-after: auto;
            break-after: auto;
        }
    }
`;

export const STATUS_FILTERS: Array<{ id: InvoiceStatusFilter; label: string }> = [
    { id: 'ALL', label: 'All' },
    { id: 'PAID', label: 'Paid' },
    { id: 'UNPAID', label: 'Unpaid' },
    { id: 'CANCELLED', label: 'Cancelled' },
];

export const DOCUMENT_FILTERS: Array<{ id: SalesDocumentFilter; label: string }> = [
    { id: 'ALL', label: 'All Documents' },
    { id: 'INV', label: 'Invoices' },
    { id: 'QUO', label: 'Quotations' },
    { id: 'PROFORMA', label: 'Proforma' },
    { id: 'DN', label: 'Delivery Challans' },
];

export const DATE_PRESETS: Array<{ id: DatePreset; label: string }> = [
    { id: 'ALL_TIME', label: 'All Time' },
    { id: 'TODAY', label: 'Today' },
    { id: 'LAST_7_DAYS', label: 'Last 7 Days' },
    { id: 'THIS_MONTH', label: 'This Month' },
    { id: 'CUSTOM', label: 'Custom Range' },
];
