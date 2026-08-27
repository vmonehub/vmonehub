import { DatePreset, SalesDocumentFilter } from '@/data/billingConstants';

export const normalizeReminderPhone = (value: unknown) => {
    const digits = String(value ?? '').replace(/\D/g, '');
    if (!digits) return '';
    return digits.length > 10 ? digits.slice(-10) : digits;
};

export const formatCurrency = (value: unknown) =>
    `₹ ${Number(value || 0).toLocaleString('en-IN', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    })}`;

export const fmt = formatCurrency;
export const toNumber = (v: any) => Number(v || 0);

export const toDateInputValue = (date: Date) => {
    const offset = date.getTimezoneOffset() * 60000;
    return new Date(date.getTime() - offset).toISOString().split('T')[0];
};

export const getDateRangeForPreset = (preset: DatePreset) => {
    const today = new Date();
    if (preset === 'TODAY') {
        const value = toDateInputValue(today);
        return { start: value, end: value };
    }
    if (preset === 'LAST_7_DAYS') {
        const start = new Date(today);
        start.setDate(today.getDate() - 6);
        return { start: toDateInputValue(start), end: toDateInputValue(today) };
    }
    if (preset === 'THIS_MONTH') {
        const start = new Date(today.getFullYear(), today.getMonth(), 1);
        return { start: toDateInputValue(start), end: toDateInputValue(today) };
    }
    return { start: '', end: '' };
};

export const formatDateFilterLabel = (
    preset: DatePreset,
    range: { start: string; end: string },
    datePresets: Array<{ id: DatePreset; label: string }>
) => {
    if (!range.start && !range.end) return 'All Time';

    if (preset !== 'CUSTOM') {
        return datePresets.find((option) => option.id === preset)?.label || 'Filtered Dates';
    }

    const format = (value: string) => {
        const parsed = new Date(value);
        if (Number.isNaN(parsed.getTime())) return value;
        return parsed.toLocaleDateString('en-IN', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
        });
    };

    if (range.start && range.end) {
        return `${format(range.start)} - ${format(range.end)}`;
    }
    if (range.start) {
        return `From ${format(range.start)}`;
    }
    return `Until ${format(range.end)}`;
};

export const resolveSalesDocumentType = (invoice: any): Exclude<SalesDocumentFilter, 'ALL'> => {
    const type = String(invoice?.documentType || '').trim().toUpperCase();
    if (type === 'PROFORMA') return 'PROFORMA';
    if (type === 'DN') return 'DN';
    if (type === 'QUO') return 'QUO';
    if (String(invoice?.status || '').toUpperCase() === 'QUOTATION') return 'QUO';
    return 'INV';
};

export const getSalesDocumentLabel = (invoice: any) => {
    const type = resolveSalesDocumentType(invoice);
    if (type === 'PROFORMA') return 'Proforma Invoice';
    if (type === 'DN') return 'Delivery Challan';
    if (type === 'QUO') return 'Quotation';
    return 'Sales Invoice';
};

export const getSalesDocumentBadgeClass = (type: Exclude<SalesDocumentFilter, 'ALL'>) => {
    if (type === 'PROFORMA') return 'bg-sky-50 text-sky-700 border-sky-100';
    if (type === 'DN') return 'bg-amber-50 text-amber-700 border-amber-100';
    if (type === 'QUO') return 'bg-violet-50 text-violet-700 border-violet-100';
    return 'bg-success/10 text-emerald-700 border-emerald-100';
};

export const isConvertibleSalesDocument = (invoice: any) =>
    String(invoice?.status || '').toUpperCase() === 'QUOTATION'
    && ['QUO', 'PROFORMA', 'DN'].includes(resolveSalesDocumentType(invoice));

export const isConvertedFromDeliveryChallan = (invoice: any) =>
    String(invoice?.convertedFromDocumentType || '').toUpperCase() === 'DN';

export const isOpenDeliveryChallan = (invoice: any) =>
    resolveSalesDocumentType(invoice) === 'DN'
    && String(invoice?.status || '').toUpperCase() === 'QUOTATION';

export const buildInvoiceWhatsappMessage = (invoice: any, invoiceLink: string) => {
    const invoiceDate = new Date(invoice?.date || '');
    const dateLabel = Number.isNaN(invoiceDate.getTime())
        ? '-'
        : invoiceDate.toLocaleDateString('en-IN');
    const documentLabel = getSalesDocumentLabel(invoice);
    return [
        `Dear ${invoice?.customer?.name || invoice?.customerName || invoice?.customer || 'Customer'},`,
        `Please find your ${documentLabel.toLowerCase()} ${invoice?.number || ''} dated ${dateLabel}.`,
        `Document Amount: ${formatCurrency(invoice?.amount || invoice?.grandTotal)}`,
        `Paid: ${formatCurrency(invoice?.amountPaid)}`,
        `Balance Due: ${formatCurrency(invoice?.balanceDue)}`,
        `Download Document PDF: ${invoiceLink}`,
        'Thank you.',
    ].join('\n');
};

export const getApiErrorMessage = (payload: any, fallbackMessage: string) => {
    const message = Array.isArray(payload?.message)
        ? payload.message.join(', ')
        : payload?.message;
    return String(message || fallbackMessage);
};

export type ComplianceStatus = 'NOT_GENERATED' | 'GENERATED' | 'CANCELLED';

export const emptyComplianceMeta = () => ({
    mode: null as string | null,
    provider: null as string | null,
    irnStatus: null as ComplianceStatus | null,
    ackDate: null as string | null,
    ewayStatus: null as ComplianceStatus | null,
    ewayBillDate: null as string | null,
    ewayBillValidUpto: null as string | null,
    notes: null as string | null,
});

export const parseSalesRegisterComplianceMeta = (invoice: any) => {
    if (invoice?.compliance && typeof invoice.compliance === 'object') {
        return {
            ...emptyComplianceMeta(),
            ...invoice.compliance,
        };
    }
    const raw = typeof invoice?.paymentTerms === 'string' ? invoice.paymentTerms.trim() : '';
    if (!raw) return emptyComplianceMeta();
    try {
        const parsed = JSON.parse(raw);
        const compliance =
            parsed &&
            typeof parsed === 'object' &&
                parsed.compliance &&
                typeof parsed.compliance === 'object' &&
                !Array.isArray(parsed.compliance)
                ? parsed.compliance
                : null;
        if (!compliance) return emptyComplianceMeta();
        return {
            ...emptyComplianceMeta(),
            ...compliance,
        };
    } catch {
        return emptyComplianceMeta();
    }
};

export const toDateTimeLocalValue = (value: unknown) => {
    const raw = String(value || '').trim();
    if (!raw) return '';
    const parsed = new Date(raw);
    if (Number.isNaN(parsed.getTime())) return '';
    const offsetMs = parsed.getTimezoneOffset() * 60000;
    return new Date(parsed.getTime() - offsetMs).toISOString().slice(0, 16);
};

export const createComplianceFormState = (invoice: any) => {
    const complianceMeta = parseSalesRegisterComplianceMeta(invoice);
    return {
        provider: String(complianceMeta.provider || 'NIC').toUpperCase(),
        irn: String(invoice?.irn || '').trim(),
        ackNo: String(invoice?.ackNo || '').trim(),
        irnStatus: String(
            complianceMeta.irnStatus
            || ((invoice?.irn || invoice?.ackNo) ? 'GENERATED' : 'NOT_GENERATED'),
        ).toUpperCase(),
        ackDate: toDateTimeLocalValue(complianceMeta.ackDate),
        ewayBillNo: String(invoice?.ewayBillNo || '').trim(),
        ewayStatus: String(
            complianceMeta.ewayStatus
            || (invoice?.ewayBillNo ? 'GENERATED' : 'NOT_GENERATED'),
        ).toUpperCase(),
        ewayBillDate: toDateTimeLocalValue(complianceMeta.ewayBillDate),
        ewayBillValidUpto: toDateTimeLocalValue(complianceMeta.ewayBillValidUpto),
        notes: String(complianceMeta.notes || '').trim(),
    };
};

export const parseSalesRegisterWorkflowMeta = (paymentTerms: unknown) => {
    const raw = typeof paymentTerms === 'string' ? paymentTerms.trim() : '';
    if (!raw) {
        return {
            convertedFromDocumentType: null,
            convertedFromDocumentNumber: null,
            inventoryPostedByDocumentType: null,
        };
    }

    try {
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
            return {
                convertedFromDocumentType: null,
                convertedFromDocumentNumber: null,
                inventoryPostedByDocumentType: null,
            };
        }

        const payload = parsed as Record<string, unknown>;
        return {
            convertedFromDocumentType:
                typeof payload.convertedFromDocumentType === 'string'
                    ? payload.convertedFromDocumentType.trim().toUpperCase() || null
                    : null,
            convertedFromDocumentNumber:
                typeof payload.convertedFromDocumentNumber === 'string'
                    ? payload.convertedFromDocumentNumber.trim() || null
                    : null,
            inventoryPostedByDocumentType:
                typeof payload.inventoryPostedByDocumentType === 'string'
                    ? payload.inventoryPostedByDocumentType.trim().toUpperCase() || null
                    : null,
        };
    } catch {
        return {
            convertedFromDocumentType: null,
            convertedFromDocumentNumber: null,
            inventoryPostedByDocumentType: null,
        };
    }
};

export const mapInvoiceRowToSalesRegisterRow = (invoice: any) => {
    const workflowMeta = parseSalesRegisterWorkflowMeta(invoice?.paymentTerms);
    const status = String(invoice?.status || '').trim().toUpperCase();
    const subtotal = Number(invoice?.subtotal || 0);
    const taxTotal = Number(invoice?.taxTotal || 0);
    const storedGrandTotal = Number(invoice?.grandTotal || 0);
    const grandTotal = storedGrandTotal > 0 ? storedGrandTotal : subtotal + taxTotal;
    const documentType =
        String(invoice?.documentType || '').trim().toUpperCase()
        || (status === 'QUOTATION' ? 'QUO' : 'INV');
    const balanceDue = Number(invoice?.balanceDue || 0);
    const amountPaid = Number(invoice?.amountPaid || 0);
    const paymentStatus =
        String(invoice?.paymentStatus || '').trim().toUpperCase()
        || (status === 'QUOTATION'
            ? 'QUOTATION'
            : balanceDue > 0
                ? amountPaid > 0
                    ? 'PARTIALLY_PAID'
                    : 'UNPAID'
                : 'PAID');

    return {
        ...invoice,
        customer: invoice?.customer?.name || invoice?.customerName || 'Walk-in',
        customerEmail: invoice?.customer?.email || null,
        customerPhone: invoice?.customer?.phone || null,
        invoiceNote: invoice?.deliveryNote || null,
        grandTotal,
        amount: grandTotal,
        balanceDue,
        amountPaid,
        paymentStatus,
        status,
        documentType,
        ewayBillNo: invoice?.ewayBillNo || null,
        compliance: parseSalesRegisterComplianceMeta(invoice),
        hasIssuedCreditNote: false,
        isRefunded: false,
        refundedAmount: 0,
        convertedFromDocumentType: workflowMeta.convertedFromDocumentType,
        convertedFromDocumentNumber: workflowMeta.convertedFromDocumentNumber,
        inventoryPostedByDocumentType: workflowMeta.inventoryPostedByDocumentType,
    };
};
