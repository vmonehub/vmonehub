'use client';
import { GlassCard } from '@/components/ui/GlassCard';
import { GlassTable } from '@/components/ui/GlassTable';
import { Button } from '@/components/ui/Button';
import { useState, useEffect } from 'react';
import { useSystemState } from '@/context/SystemStateContext';
import { Eye, Download, Search, Filter, X, Mail, MessageCircle, Wallet, Ban, Plus, Edit2, Printer, ArrowUpRight, ArrowDownRight } from 'lucide-react';
import { PortalModal } from '@/components/ui/PortalModal';
import { ErrorState } from '@/components/system-states/ErrorState';
import { EmptyState } from '@/components/system-states/EmptyState';
import { printElementById } from '@/utils/print';
import { OriginalInvoiceDocument } from '@/components/invoices/OriginalInvoiceDocument';
import { appConfirm, appNotify, appPrompt } from '@/lib/appDialog';
import { RecordPaymentModal } from '@/components/billing/modals/RecordPaymentModal';
import { IssueDebitNoteModal } from '@/components/billing/modals/IssueDebitNoteModal';
import { EditInvoiceModal } from '@/components/billing/modals/EditInvoiceModal';
import { useShop } from '@/context/ShopContext';
import { getAuthClaimsFromStorage } from '@/lib/auth/token';

const BILLING_INVOICE_PRINT_ROOT_ID = 'billing-invoice-print-root';
const BILLING_BULK_PRINT_ROOT_ID = 'billing-bulk-print-root';
const INVOICE_COPY_VARIANTS = [
    { key: 'original', label: 'ORIGINAL FOR RECIPIENT' },
    { key: 'duplicate', label: 'DUPLICATE' },
    { key: 'triplicate', label: 'TRIPLICATE' },
] as const;
const INVOICE_COPY_PAGE_BREAK_STYLE = `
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
type InvoiceStatusFilter = 'ALL' | 'PAID' | 'UNPAID' | 'CANCELLED';
const STATUS_FILTERS: Array<{ id: InvoiceStatusFilter; label: string }> = [
    { id: 'ALL', label: 'All' },
    { id: 'PAID', label: 'Paid' },
    { id: 'UNPAID', label: 'Unpaid' },
    { id: 'CANCELLED', label: 'Cancelled' },
];

const normalizeReminderPhone = (value: unknown) => {
    const digits = String(value ?? '').replace(/\D/g, '');
    if (!digits) return '';
    return digits.length > 10 ? digits.slice(-10) : digits;
};

const formatCurrency = (value: unknown) =>
    `₹ ${Number(value || 0).toLocaleString('en-IN', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    })}`;

const fmt = formatCurrency;
const toNumber = (v: any) => Number(v || 0);

const buildInvoiceWhatsappMessage = (invoice: any, invoiceLink: string) => {
    const invoiceDate = new Date(invoice?.date || '');
    const dateLabel = Number.isNaN(invoiceDate.getTime())
        ? '-'
        : invoiceDate.toLocaleDateString('en-IN');
    return [
        `Dear ${invoice?.customer || 'Customer'},`,
        `Please find your sales invoice ${invoice?.number || ''} dated ${dateLabel}.`,
        `Invoice Amount: ${formatCurrency(invoice?.amount)}`,
        `Paid: ${formatCurrency(invoice?.amountPaid)}`,
        `Balance Due: ${formatCurrency(invoice?.balanceDue)}`,
        `Download Invoice PDF: ${invoiceLink}`,
        'Thank you.',
    ].join('\n');
};

const getApiErrorMessage = (payload: any, fallbackMessage: string) => {
    const message = Array.isArray(payload?.message)
        ? payload.message.join(', ')
        : payload?.message;
    return String(message || fallbackMessage);
};

const renderInvoiceCopies = (
    invoice: any,
    options?: { hideExtraCopiesOnScreen?: boolean; keyPrefix?: string },
) =>
    INVOICE_COPY_VARIANTS.map((copy, index) => {
        const shouldHideOnScreen = Boolean(
            options?.hideExtraCopiesOnScreen && index > 0,
        );
        const hasPageBreak = index < INVOICE_COPY_VARIANTS.length - 1;
        const className = [
            shouldHideOnScreen ? 'hidden print:block' : '',
            hasPageBreak ? 'invoice-copy-page-break' : '',
        ]
            .filter(Boolean)
            .join(' ');

        return (
            <div
                key={`${options?.keyPrefix || invoice?.id || 'invoice'}-${copy.key}`}
                className={className}
            >
                <OriginalInvoiceDocument invoice={invoice} copyLabel={copy.label} />
            </div>
        );
    });

export default function SalesInvoiceList() {
    const { state, showServerError, resetState } = useSystemState();
    const { shopDetails } = useShop();
    const [salesData, setSalesData] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState<InvoiceStatusFilter>('ALL');
    const [dateRange, setDateRange] = useState({ start: '', end: '' });
    const [draftDateRange, setDraftDateRange] = useState({ start: '', end: '' });
    const [selectedInvoice, setSelectedInvoice] = useState<any>(null);
    const [showInvoiceModal, setShowInvoiceModal] = useState(false);
    const [sharingInvoiceId, setSharingInvoiceId] = useState<string>('');
    const [actionInvoiceId, setActionInvoiceId] = useState<string>('');
    const [showPaymentModal, setShowPaymentModal] = useState(false);
    const [paymentInvoice, setPaymentInvoice] = useState<any>(null);
    const [showDebitNoteModal, setShowDebitNoteModal] = useState(false);
    const [debitNoteInvoice, setDebitNoteInvoice] = useState<any>(null);
    const [showEditModal, setShowEditModal] = useState(false);
    const [editInvoice, setEditInvoice] = useState<any>(null);
    const [isBulkPrinting, setIsBulkPrinting] = useState(false);
    const [bulkPrintInvoices, setBulkPrintInvoices] = useState<any[]>([]);
    const role = getAuthClaimsFromStorage()?.role;
    const isCAAccount = role === 'TENANT_CA';
    
    const isTrialExpired = Boolean(
        shopDetails?.isTrial &&
        shopDetails?.trialEndDate &&
        new Date(shopDetails.trialEndDate).getTime() < new Date().getTime(),
    );
    const isReadOnly = isTrialExpired || isCAAccount;

    const API_URL = process.env.NEXT_PUBLIC_API_URL || '/api';

    const fetchInvoices = async () => {
        const token = localStorage.getItem('token');
        if (!token) return;
        try {
            setLoading(true);
            const query = new URLSearchParams({
                startDate: dateRange.start,
                endDate: dateRange.end
            }).toString();
            const res = await fetch(`${API_URL}/reports/sales?${query}`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (res.ok) {
                const data = await res.json();
                setSalesData(data || []);
            } else {
                showServerError('Failed to fetch invoices.');
            }
        } catch (e) {
            console.error(e);
            showServerError();
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchInvoices();
    }, [dateRange]);

    const applyFilters = () => {
        setDateRange({ ...draftDateRange });
    };

    const clearFilters = () => {
        setSearch('');
        setStatusFilter('ALL');
        const cleared = { start: '', end: '' };
        setDraftDateRange(cleared);
        setDateRange(cleared);
    };

    const fetchInvoiceDetails = async (invoiceId: string) => {
        const token = localStorage.getItem('token');
        try {
            const res = await fetch(`${API_URL}/reports/invoice-view/${invoiceId}`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (res.ok) {
                return await res.json();
            }
            return null;
        } catch (e) {
            console.error(e);
            return null;
        }
    };

    const handleViewInvoice = async (invoiceId: string) => {
        const data = await fetchInvoiceDetails(invoiceId);
        if (data) {
            setSelectedInvoice(data);
            setShowInvoiceModal(true);
        }
        return data;
    };

    const handleBulkPrint = async () => {
        if (!filteredData || filteredData.length === 0) {
            appNotify('No invoices available to print.', 'info');
            return;
        }

        if (filteredData.length > 50) {
            const confirmed = await appConfirm(`You are about to process ${filteredData.length} invoices. This might take a while. Do you want to continue?`, {
                title: 'High Volume Print',
                confirmLabel: 'Yes, Continue',
            });
            if (!confirmed) return;
        }

        setIsBulkPrinting(true);
        appNotify(`Preparing ${filteredData.length} invoices...`, 'info');

        try {
            const fullInvoices = [];
            const batchSize = 10;
            for (let i = 0; i < filteredData.length; i += batchSize) {
                const batch = filteredData.slice(i, i + batchSize);
                const batchPromises = batch.map(inv => fetchInvoiceDetails(inv.id).then(res => res || inv).catch(() => inv));
                const batchResults = await Promise.all(batchPromises);
                fullInvoices.push(...batchResults);
            }

            setBulkPrintInvoices(fullInvoices);

            setTimeout(() => {
                const printed = printElementById(BILLING_BULK_PRINT_ROOT_ID, {
                    title: `Bulk_Sales_Invoices_${new Date().toISOString().split('T')[0]}`,
                });
                if (!printed) {
                    appNotify('Unable to generate print preview. Please retry.', 'error');
                }
                setIsBulkPrinting(false);
                setBulkPrintInvoices([]);
            }, 1500);
        } catch (error) {
            console.error('Bulk print error:', error);
            appNotify('Failed to prepare invoices.', 'error');
            setIsBulkPrinting(false);
            setBulkPrintInvoices([]);
        }
    };

    const handlePrintInvoice = async (invoiceId: string) => {
        if (!invoiceId) return;

        const isAlreadyOpen =
            showInvoiceModal &&
            selectedInvoice &&
            String(selectedInvoice.id || '') === String(invoiceId);

        if (!isAlreadyOpen) {
            const invoiceData = await handleViewInvoice(invoiceId);
            if (!invoiceData) {
                alert('Unable to load invoice for printing.');
                return;
            }
            setTimeout(() => {
                const printed = printElementById(BILLING_INVOICE_PRINT_ROOT_ID, {
                    title: `Invoice ${invoiceData.number || invoiceId}`,
                });
                if (!printed) {
                    alert('Unable to generate print preview. Please retry.');
                }
            }, 200);
            return;
        }

        const printed = printElementById(BILLING_INVOICE_PRINT_ROOT_ID, {
            title: `Invoice ${selectedInvoice?.number || invoiceId}`,
        });
        if (!printed) {
            alert('Unable to generate print preview. Please retry.');
        }
    };

    const handlePrintSelectedInvoice = () => {
        if (!selectedInvoice) {
            alert('Open an invoice before printing.');
            return;
        }
        const printed = printElementById(BILLING_INVOICE_PRINT_ROOT_ID, {
            title: `Invoice ${selectedInvoice?.number || ''}`,
        });
        if (!printed) {
            alert('Unable to generate print preview. Please retry.');
        }
    };

    const handleShareInvoice = async (invoice: any, channel: 'EMAIL' | 'WHATSAPP') => {
        const token = localStorage.getItem('token');
        if (!token) {
            showServerError('Authentication required. Please login again.');
            return;
        }

        if (channel === 'WHATSAPP') {
            const phone = normalizeReminderPhone(invoice?.customerPhone);
            if (!phone) {
                appNotify(`No valid phone number found for ${invoice?.customer || 'this customer'}.`, 'error');
                return;
            }

            setSharingInvoiceId(invoice.id);
            try {
                const linkRes = await fetch(`${API_URL}/invoices/${invoice.id}/share-link`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${token}`
                    },
                });
                const linkPayload = await linkRes.json().catch(() => ({}));
                if (!linkRes.ok) {
                    const msg = Array.isArray(linkPayload?.message)
                        ? linkPayload.message.join(', ')
                        : linkPayload?.message || 'Unable to generate invoice share link';
                    throw new Error(msg);
                }
                const invoiceLink =
                    linkPayload?.publicUrl ||
                    `${window.location.origin}${linkPayload?.publicPath || `/invoice/shared/${linkPayload?.token}`}`;
                const message = buildInvoiceWhatsappMessage(invoice, invoiceLink);
                const url = `https://wa.me/91${phone}?text=${encodeURIComponent(message)}`;
                const opened = window.open(url, '_blank', 'noopener,noreferrer');
                if (!opened) {
                    appNotify('Unable to open WhatsApp. Please allow pop-ups and retry.', 'error');
                    return;
                }
                appNotify(`Opening invoice share for ${invoice?.customer || 'customer'}.`, 'info');
            } catch (error: any) {
                appNotify(String(error?.message || 'Failed to create share link.'), 'error');
            } finally {
                setSharingInvoiceId('');
            }
            return;
        }

        const defaultTarget = String(invoice.customerEmail || '').trim();
        let target = defaultTarget;
        if (!target) {
            const userInput = await appPrompt('Enter customer email', '', {
                title: 'Share Invoice',
                placeholder: 'Enter email',
                confirmLabel: 'Continue',
                required: true,
            });
            if (userInput === null) return;
            target = userInput.trim();
        }

        if (!target) {
            appNotify('Customer email is required to share invoice.', 'error');
            return;
        }

        setSharingInvoiceId(invoice.id);
        try {
            const body: any = {
                channels: [channel],
            };
            if (channel === 'EMAIL') body.customerEmail = target;

            const res = await fetch(`${API_URL}/invoices/${invoice.id}/share`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify(body),
            });

            const payload = await res.json().catch(() => ({}));
            if (!res.ok) {
                const msg = Array.isArray(payload?.message)
                    ? payload.message.join(', ')
                    : payload?.message || `Failed to share via ${channel}`;
                throw new Error(msg);
            }

            const successCount = Number(payload?.successCount || 0);
            const failureCount = Number(payload?.failureCount || 0);
            const skippedCount = Number(payload?.skippedCount || 0);
            alert(
                `Share result (${channel}): success ${successCount}, failed ${failureCount}, skipped ${skippedCount}`,
            );
        } catch (error: any) {
            alert(error?.message || `Failed to share via ${channel}`);
        } finally {
            setSharingInvoiceId('');
        }
    };

    const handleRecordPayment = async (invoice: any) => {
        const pending = Number(invoice.balanceDue || 0);
        if (!(pending > 0)) {
            appNotify('This invoice has no pending balance.', 'info');
            return;
        }
        setPaymentInvoice(invoice);
        setShowPaymentModal(true);
    };

    const submitPayment = async (data: { amount: number; method: string; reference?: string }) => {
        if (!paymentInvoice) return;
        const token = localStorage.getItem('token');
        if (!token) throw new Error('Authentication required.');

        const res = await fetch(`${API_URL}/invoices/${paymentInvoice.id}/payments`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`,
            },
            body: JSON.stringify(data),
        });

        const payload = await res.json().catch(() => ({}));
        if (!res.ok) {
            throw new Error(payload?.message || 'Failed to record payment.');
        }

        appNotify(`Payment of ${formatCurrency(data.amount)} recorded successfully.`, 'success');
        fetchInvoices();
    };

    const normalizeInvoiceStatus = (status: unknown) => String(status || '').toUpperCase();
    const getDisplayStatus = (invoice: any) =>
        String(invoice?.displayStatus || invoice?.status || '').toUpperCase();
    const getDisplayStatusLabel = (invoice: any) => {
        const displayStatus = getDisplayStatus(invoice);
        if (displayStatus === 'CN_ADJUSTED') return 'ADJUSTED DUE';
        if (displayStatus === 'CN_PARTIAL') return 'PARTIAL DUE';
        if (displayStatus === 'CN_CREDIT') return 'CREDIT';
        return displayStatus;
    };
    const isRefundedInvoice = (invoice: any) =>
        Boolean(invoice?.isRefunded) || getDisplayStatus(invoice) === 'REFUNDED';

    const cancelInvoiceRequest = async (invoice: any, token: string, reason?: string) => {
        setActionInvoiceId(invoice.id);
        try {
            const res = await fetch(`${API_URL}/invoices/${invoice.id}/cancel`, {
                method: 'PATCH',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`,
                },
                body: JSON.stringify({
                    reason: reason && reason.trim() ? reason.trim() : undefined,
                }),
            });

            const payload = await res.json().catch(() => ({}));
            if (!res.ok) {
                throw new Error(getApiErrorMessage(payload, 'Failed to cancel invoice.'));
            }
            return payload;
        } finally {
            setActionInvoiceId('');
        }
    };

    const updatePaidToCreditRequest = async (
        invoice: any,
        token: string,
        nextAmount: number,
    ) => {
        setActionInvoiceId(invoice.id);
        try {
            const res = await fetch(`${API_URL}/invoices/${invoice.id}/paid-to-credit`, {
                method: 'PATCH',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`,
                },
                body: JSON.stringify({
                    amountPaid: nextAmount,
                }),
            });

            const payload = await res.json().catch(() => ({}));
            if (!res.ok) {
                throw new Error(getApiErrorMessage(payload, 'Failed to update paid-to-credit.'));
            }
            return payload;
        } finally {
            setActionInvoiceId('');
        }
    };

    const promptPaidToCreditAmount = async (invoice: any) => {
        const invoiceTotal = Number(invoice?.amount ?? invoice?.grandTotal ?? 0);
        if (!Number.isFinite(invoiceTotal) || invoiceTotal < 0) {
            appNotify('Invalid invoice total.', 'error');
            return null;
        }

        const currentPaidToCredit = Number(invoice?.amountPaid || 0);
        const amountInput = await appPrompt(
            `Enter amount to keep as customer credit (0 to clear).\nMax ₹${invoiceTotal.toFixed(2)}`,
            currentPaidToCredit > 0
                ? currentPaidToCredit.toFixed(2)
                : invoiceTotal.toFixed(2),
            {
                title: 'Set Paid To Credit',
                placeholder: 'Amount',
                confirmLabel: 'Continue',
                required: true,
            },
        );
        if (amountInput === null) return null;

        const nextAmount = Number(amountInput);
        if (!Number.isFinite(nextAmount) || nextAmount < 0) {
            appNotify('Enter a valid amount.', 'error');
            return null;
        }
        if (nextAmount > invoiceTotal + 0.009) {
            appNotify(`Amount cannot exceed invoice total ₹${invoiceTotal.toFixed(2)}.`, 'error');
            return null;
        }
        return nextAmount;
    };

    const handleSetPaidToCredit = async (invoice: any, tokenOverride?: string) => {
        const token = tokenOverride || localStorage.getItem('token');
        if (!token) return;

        if (normalizeInvoiceStatus(invoice?.status) !== 'CANCELLED') {
            appNotify('Paid-to-credit can be updated only for cancelled invoices.', 'info');
            return;
        }

        const nextAmount = await promptPaidToCreditAmount(invoice);
        if (nextAmount === null) return;

        const confirmed = await appConfirm(
            `Update paid-to-credit for ${invoice.number} to ₹${nextAmount.toFixed(2)}?`,
            {
                title: 'Confirm Update',
                confirmLabel: 'Save',
            },
        );
        if (!confirmed) return;

        try {
            await updatePaidToCreditRequest(invoice, token, nextAmount);
            await fetchInvoices();
            appNotify('Paid-to-credit updated successfully.', 'success');
        } catch (error: any) {
            appNotify(String(error?.message || 'Failed to update paid-to-credit.'), 'error');
        }
    };

    const handleCreditNoteSettlement = async (
        invoice: any,
        preselectedType?: 'REFUND' | 'ADJUST' | 'PARTIAL' | 'CREDIT',
    ) => {
        const token = localStorage.getItem('token');
        if (!token) return;

        const displayStatus = String(invoice?.displayStatus || '').toUpperCase();
        if (Boolean(invoice?.isRefunded) || displayStatus === 'REFUNDED') {
            appNotify('This invoice is already fully refunded.', 'info');
            return;
        }

        const status = normalizeInvoiceStatus(invoice?.status);
        const amountPaid = Number(invoice?.amountPaid || 0);
        const balanceDue = Number(invoice?.balanceDue || 0);

        if (['QUOTATION', 'DRAFT', 'CANCELLED', 'CREDIT_NOTE'].includes(status)) {
            appNotify('Credit note settlement is not allowed for this invoice status.', 'info');
            return;
        }

        let settlementType = String(preselectedType || '').trim().toUpperCase();
        if (!settlementType) {
            const settlementChoice = await appPrompt(
                'Select credit note settlement type',
                'REFUND',
                {
                    title: 'Credit Note Settlement',
                    confirmLabel: 'Continue',
                    required: true,
                    options: [
                        { label: 'Refund', value: 'REFUND' },
                        { label: 'Adjust Due', value: 'ADJUST' },
                        { label: 'Partial Due + Credit', value: 'PARTIAL' },
                        { label: 'Carry as Credit', value: 'CREDIT' },
                    ],
                },
            );
            if (settlementChoice === null) return;
            settlementType = String(settlementChoice || '').trim().toUpperCase();
        }

        if (!['REFUND', 'ADJUST', 'PARTIAL', 'CREDIT'].includes(settlementType)) {
            appNotify('Invalid settlement type selected.', 'error');
            return;
        }

        if (settlementType === 'REFUND' && !(amountPaid > 0 && balanceDue <= 0.009)) {
            appNotify('Refund is allowed only for fully paid invoices.', 'error');
            return;
        }

        if ((settlementType === 'ADJUST' || settlementType === 'PARTIAL') && balanceDue <= 0.009) {
            const continueForOtherDues = await appConfirm(
                'Selected invoice has no due. Adjustment will be attempted against other outstanding invoices of this customer. Continue?',
                {
                    title: 'No Due On Selected Invoice',
                    confirmLabel: 'Continue',
                },
            );
            if (!continueForOtherDues) return;
        }

        const defaultReason =
            settlementType === 'REFUND'
                ? `Refund for invoice ${invoice.number}`
                : settlementType === 'ADJUST'
                    ? `Adjustment against dues for invoice ${invoice.number}`
                    : settlementType === 'PARTIAL'
                        ? `Partial adjustment for invoice ${invoice.number}`
                        : `Carry-forward credit for invoice ${invoice.number}`;
        setActionInvoiceId(invoice.id);
        try {
            const issuedRes = await fetch(`${API_URL}/credit-note/issued/${invoice.id}`, {
                headers: {
                    'Authorization': `Bearer ${token}`,
                },
            });
            const issuedPayload = await issuedRes.json().catch(() => null);
            if (!issuedRes.ok) {
                throw new Error(
                    getApiErrorMessage(
                        issuedPayload,
                        'Failed to check existing credit note state.',
                    ),
                );
            }

            const issuedCreditNote =
                issuedPayload && typeof issuedPayload === 'object' && issuedPayload.id
                    ? issuedPayload
                    : null;

            let creditNoteId = '';
            let creditNoteTotal = 0;

            if (issuedCreditNote) {
                const continueIssued = await appConfirm(
                    `An existing ISSUED credit note is pending for ${invoice.number}. Resume settlement now?`,
                    {
                        title: 'Resume Credit Note Settlement',
                        confirmLabel: 'Resume',
                    },
                );
                if (!continueIssued) {
                    appNotify(
                        'Existing credit note remains ISSUED. You can settle it later from this action.',
                        'info',
                    );
                    return;
                }

                creditNoteId = String(issuedCreditNote.id || '').trim();
                creditNoteTotal = Number(issuedCreditNote.totalAmount || 0);
            } else {
                const confirmed = await appConfirm(
                    `Create credit note for ${invoice.number} with ${settlementType} settlement?`,
                    {
                        title: 'Create Credit Note',
                        confirmLabel: 'Create & Continue',
                    },
                );
                if (!confirmed) return;

                const reasonInput = await appPrompt(
                    'Credit note reason',
                    defaultReason,
                    {
                        title: 'Credit Note Reason',
                        placeholder: 'Enter reason',
                        confirmLabel: 'Continue',
                        required: true,
                    },
                );
                if (reasonInput === null) return;

                const reason = reasonInput.trim();
                if (!reason) {
                    appNotify('Reason is required.', 'error');
                    return;
                }

                const createRes = await fetch(`${API_URL}/credit-note/create`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${token}`,
                    },
                    body: JSON.stringify({
                        invoice_id: invoice.id,
                        reason,
                        full_cancel: true,
                    }),
                });

                const createPayload = await createRes.json().catch(() => ({}));
                if (!createRes.ok) {
                    throw new Error(
                        getApiErrorMessage(createPayload, 'Failed to create credit note.'),
                    );
                }

                creditNoteId = String(createPayload?.id || '').trim();
                creditNoteTotal = Number(createPayload?.totalAmount || 0);
                if (!creditNoteId) {
                    throw new Error('Credit note created but ID not returned.');
                }
            }

            if (!Number.isFinite(creditNoteTotal) || creditNoteTotal <= 0) {
                throw new Error('Invalid credit note total amount.');
            }

            let settleBody: Record<string, any> = {
                credit_note_id: creditNoteId,
                settlement_type: settlementType.toLowerCase(),
            };

            if (settlementType === 'REFUND') {
                const refundModeInput = await appPrompt(
                    'Select refund mode',
                    'Bank',
                    {
                        title: 'Refund Mode',
                        confirmLabel: 'Submit',
                        required: true,
                        options: ['Bank', 'Cash', 'UPI', 'Card', 'Cheque'],
                    },
                );
                if (refundModeInput === null) {
                    appNotify('Credit note created as ISSUED. Settlement was cancelled.', 'info');
                    return;
                }
                const refundMode = String(refundModeInput || '').trim() || 'Bank';
                settleBody = { ...settleBody, mode: refundMode };
            }

            if (settlementType === 'PARTIAL') {
                const defaultAdjust = Math.min(Math.max(balanceDue, 0), creditNoteTotal);
                const initialAdjust =
                    defaultAdjust > 0.009
                        ? defaultAdjust
                        : Math.max(0.01, creditNoteTotal / 2);
                const adjustInput = await appPrompt(
                    `Enter adjust amount (> 0 and < ₹${creditNoteTotal.toFixed(2)}). Remaining amount will be carried as customer credit.`,
                    initialAdjust.toFixed(2),
                    {
                        title: 'Partial Adjustment Amount',
                        placeholder: 'Amount',
                        confirmLabel: 'Submit',
                        required: true,
                    },
                );
                if (adjustInput === null) {
                    appNotify('Credit note created as ISSUED. Settlement was cancelled.', 'info');
                    return;
                }

                const adjustAmount = Number(adjustInput);
                if (!Number.isFinite(adjustAmount) || adjustAmount <= 0) {
                    throw new Error('Adjust amount must be greater than zero.');
                }
                if (adjustAmount >= creditNoteTotal - 0.009) {
                    throw new Error(
                        `Adjust amount must be less than credit note total ₹${creditNoteTotal.toFixed(2)} for partial settlement.`,
                    );
                }
                settleBody = { ...settleBody, adjust_amount: adjustAmount };
            }

            const settleRes = await fetch(`${API_URL}/credit-note/settle`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`,
                },
                body: JSON.stringify(settleBody),
            });

            const settlePayload = await settleRes.json().catch(() => ({}));
            if (!settleRes.ok) {
                throw new Error(getApiErrorMessage(settlePayload, 'Failed to settle credit note.'));
            }

            await fetchInvoices();
            const successText =
                settlementType === 'REFUND'
                    ? 'Credit note settled as refund.'
                    : settlementType === 'ADJUST'
                        ? 'Credit note settled by adjusting due.'
                        : settlementType === 'PARTIAL'
                            ? 'Credit note settled with partial due adjustment and credit.'
                            : 'Credit note settled as customer credit.';
            appNotify(successText, 'success');
        } catch (error: any) {
            appNotify(String(error?.message || 'Failed to process credit note settlement.'), 'error');
        } finally {
            setActionInvoiceId('');
        }
    };

    const handleCancelSettlementAction = async (invoice: any) => {
        const token = localStorage.getItem('token');
        if (!token) return;

        const status = normalizeInvoiceStatus(invoice?.status);
        if (isRefundedInvoice(invoice)) {
            appNotify('This invoice is already fully refunded.', 'info');
            return;
        }
        if (['QUOTATION', 'DRAFT', 'CREDIT_NOTE'].includes(status)) {
            appNotify('Cancellation/settlement is not allowed for this invoice status.', 'info');
            return;
        }

        if (Boolean(invoice?.hasIssuedCreditNote)) {
            await handleCreditNoteSettlement(invoice);
            return;
        }

        if (status === 'CANCELLED') {
            await handleSetPaidToCredit(invoice, token);
            return;
        }

        let canDirectCancel = false;
        let gstr1Status = 'UNKNOWN';
        let directCancelBlockReason = '';
        try {
            const checkRes = await fetch(
                `${API_URL}/invoices/${invoice.id}/cancel-settlement-check`,
                {
                    headers: { 'Authorization': `Bearer ${token}` },
                },
            );
            const checkPayload = await checkRes.json().catch(() => ({}));
            if (!checkRes.ok) {
                throw new Error(getApiErrorMessage(checkPayload, 'Failed to verify cancellation policy.'));
            }
            canDirectCancel = Boolean(checkPayload?.canDirectCancel);
            gstr1Status = String(checkPayload?.gstr1Status || 'UNKNOWN').toUpperCase();
            directCancelBlockReason = String(checkPayload?.directCancelBlockReason || '').trim();
        } catch (error: any) {
            appNotify(
                String(
                    error?.message ||
                    'Unable to verify GSTR-1 state. For safety, direct cancel is disabled in this action.',
                ),
                'info',
            );
        }

        if (gstr1Status === 'FILED') {
            appNotify('GSTR-1 is already filed for this invoice. Direct cancel is disabled; use credit note settlement.', 'info');
        } else if (!canDirectCancel && directCancelBlockReason) {
            appNotify(`${directCancelBlockReason}. Use credit note settlement.`, 'info');
        }

        const actionOptions = [
            { label: 'Refund', value: 'REFUND' },
            { label: 'Adjust To Dues', value: 'ADJUST' },
            { label: 'Adjust + Credit', value: 'PARTIAL' },
            { label: 'Carry As Credit', value: 'CREDIT' },
        ];
        if (canDirectCancel) {
            actionOptions.splice(1, 0, {
                label: 'Paid To Credit (Direct Cancel)',
                value: 'PAID_TO_CREDIT',
            });
        }

        const actionChoice = await appPrompt(
            'Choose settlement action',
            'REFUND',
            {
                title: `Cancel Invoice ${invoice.number}`,
                confirmLabel: 'Continue',
                required: true,
                options: actionOptions,
            },
        );
        if (actionChoice === null) return;

        const actionType = String(actionChoice || '').trim().toUpperCase();
        if (actionType === 'PAID_TO_CREDIT') {
            const amountPaid = Number(invoice?.amountPaid || 0);
            const paidWarning =
                amountPaid > 0
                    ? `\n\nPaid amount ₹${amountPaid.toLocaleString('en-IN', {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                    })} will be kept as customer credit.`
                    : '';
            const confirmed = await appConfirm(
                `Direct cancel invoice ${invoice.number}?${paidWarning}`,
                {
                    title: 'Direct Cancel',
                    confirmLabel: 'Cancel Invoice',
                    intent: 'danger',
                },
            );
            if (!confirmed) return;

            const reasonInput = await appPrompt('Cancellation reason (optional)', '', {
                title: 'Cancellation Reason',
                placeholder: 'Optional reason',
                confirmLabel: 'Continue',
            });
            if (reasonInput === null) return;

            try {
                await cancelInvoiceRequest(invoice, token, reasonInput.trim());
                await fetchInvoices();
            } catch (error: any) {
                const message = String(error?.message || '');
                if (
                    message.includes('Use credit note flow instead of cancellation') ||
                    message.includes('before e-invoice/IRN generation')
                ) {
                    const continueWithCreditNote = await appConfirm(
                        'Direct cancellation is not allowed for this invoice. Continue with Credit Note carry-credit settlement?',
                        {
                            title: 'Credit Note Required',
                            confirmLabel: 'Use Credit Note',
                        },
                    );
                    if (!continueWithCreditNote) return;
                    await handleCreditNoteSettlement(invoice, 'CREDIT');
                    return;
                }
                appNotify(message || 'Failed to cancel invoice.', 'error');
                return;
            }

            const nextAmount = await promptPaidToCreditAmount(invoice);
            if (nextAmount === null) {
                appNotify('Invoice cancelled. Paid-to-credit was not updated.', 'info');
                return;
            }

            const confirmCredit = await appConfirm(
                `Set paid-to-credit to ₹${nextAmount.toFixed(2)}?`,
                {
                    title: 'Confirm Paid To Credit',
                    confirmLabel: 'Save',
                },
            );
            if (!confirmCredit) {
                appNotify('Invoice cancelled. Paid-to-credit was not updated.', 'info');
                return;
            }

            try {
                await updatePaidToCreditRequest(invoice, token, nextAmount);
                await fetchInvoices();
                appNotify('Invoice cancelled and paid amount moved to customer credit.', 'success');
            } catch (error: any) {
                appNotify(String(error?.message || 'Failed to update paid-to-credit.'), 'error');
            }
            return;
        }

        if (!['REFUND', 'ADJUST', 'PARTIAL', 'CREDIT'].includes(actionType)) {
            appNotify('Invalid settlement action selected.', 'error');
            return;
        }

        await handleCreditNoteSettlement(
            invoice,
            actionType as 'REFUND' | 'ADJUST' | 'PARTIAL' | 'CREDIT',
        );
    };

    const isCancelSettlementActionEligible = (invoice: any) => {
        const status = normalizeInvoiceStatus(invoice?.status);
        const displayStatus = getDisplayStatus(invoice);
        if (isRefundedInvoice(invoice)) return false;
        if (['CN_ADJUSTED', 'CN_PARTIAL', 'CN_CREDIT'].includes(displayStatus)) {
            return false;
        }
        if (['QUOTATION', 'DRAFT', 'CREDIT_NOTE'].includes(status)) return false;
        if (status === 'CANCELLED' && Number(invoice?.amountPaid || 0) > 0.009) return false;
        return true;
    };

    const isUnpaidInvoice = (invoice: any) => {
        const status = normalizeInvoiceStatus(invoice?.status);
        if (['PAID', 'CANCELLED', 'CREDIT_NOTE', 'DRAFT', 'QUOTATION'].includes(status)) {
            return false;
        }
        const balanceDue = Number(invoice?.balanceDue || 0);
        return balanceDue > 0 || ['UNPAID', 'DUE', 'PARTIAL'].includes(status);
    };

    const statusCounts = salesData.reduce(
        (acc, invoice) => {
            const status = normalizeInvoiceStatus(invoice?.status);
            acc.ALL += 1;
            if (status === 'PAID') acc.PAID += 1;
            if (status === 'CANCELLED') acc.CANCELLED += 1;
            if (isUnpaidInvoice(invoice)) acc.UNPAID += 1;
            return acc;
        },
        { ALL: 0, PAID: 0, UNPAID: 0, CANCELLED: 0 } as Record<InvoiceStatusFilter, number>,
    );

    const filteredData = salesData.filter((invoice) => {
        const invoiceNumber = String(invoice?.number || '').toLowerCase();
        const customerName = String(invoice?.customer || '').toLowerCase();
        const invoiceNote = String(invoice?.invoiceNote || '').toLowerCase();
        const searchTerm = search.trim().toLowerCase();
        const matchesSearch =
            searchTerm.length === 0 ||
            invoiceNumber.includes(searchTerm) ||
            customerName.includes(searchTerm) ||
            invoiceNote.includes(searchTerm);

        const status = normalizeInvoiceStatus(invoice?.status);
        const matchesStatus =
            statusFilter === 'ALL'
                ? true
                : statusFilter === 'PAID'
                    ? status === 'PAID'
                    : statusFilter === 'CANCELLED'
                        ? status === 'CANCELLED'
                        : isUnpaidInvoice(invoice);

        return matchesSearch && matchesStatus;
    }).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

    const fmt = (val: number) => `₹ ${(val || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    const toNumber = (val: unknown) => Number(val || 0);
    const parseInvoiceAttachments = (value: unknown) => {
        if (Array.isArray(value)) return value;
        if (typeof value === 'string' && value.trim()) {
            try {
                const parsed = JSON.parse(value);
                if (Array.isArray(parsed)) return parsed;
                if (
                    parsed &&
                    typeof parsed === 'object' &&
                    Array.isArray((parsed as any).invoiceAttachments)
                ) {
                    return (parsed as any).invoiceAttachments;
                }
            } catch {
                return [];
            }
        }
        return [];
    };
    const truncateText = (value: unknown, max = 40) => {
        const normalized = String(value || '').trim();
        if (!normalized) return '-';
        if (normalized.length <= max) return normalized;
        return `${normalized.slice(0, max)}...`;
    };
    const fmtProfit = (val: number) => {
        const normalized = toNumber(val);
        const prefix = normalized >= 0 ? '+ ' : '- ';
        return `${prefix}${fmt(Math.abs(normalized))}`;
    };
    const getProfitColor = (val: number) => (toNumber(val) >= 0 ? 'text-emerald-600' : 'text-red-600');

    if (state === 'ERROR') {
        return (
            <div className="flex items-center justify-center min-h-[400px]">
                <ErrorState onRetry={() => { resetState(); fetchInvoices(); }} />
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <div className="rounded-2xl border p-5 md:p-6 admin-card-hover" style={{ borderColor: 'var(--card-border)', backgroundColor: 'var(--card-bg)' }}>
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                    <div>
                        <h1 className="text-2xl font-bold admin-section-title" style={{ color: 'var(--primary)' }}>Sales Invoices</h1>
                        <p className="text-sm admin-section-subtitle">Manage and view your generated sales invoices.</p>
                    </div>

                    <div className="flex gap-2 w-full sm:w-auto items-center">
                        <select
                            defaultValue="CUSTOM"
                            className="bg-[var(--input-bg)] border border-[var(--input-border)] text-sm p-2 rounded-lg outline-none focus:ring-1 focus:ring-[var(--primary)] text-[var(--text-primary)]"
                            onChange={(e) => {
                                const val = e.target.value;
                                let start = '';
                                let end = '';
                                const today = new Date();
                                const format = (d: Date) => {
                                    const offset = d.getTimezoneOffset() * 60000;
                                    return new Date(d.getTime() - offset).toISOString().split('T')[0];
                                };

                                if (val === 'TODAY') {
                                    start = format(today);
                                    end = format(today);
                                } else if (val === 'ONE_WEEK') {
                                    const last7 = new Date(today);
                                    last7.setDate(today.getDate() - 7);
                                    start = format(last7);
                                    end = format(today);
                                } else if (val === 'LAST_WEEK') {
                                    const lastWeekStart = new Date(today);
                                    lastWeekStart.setDate(today.getDate() - today.getDay() - 7);
                                    const lastWeekEnd = new Date(lastWeekStart);
                                    lastWeekEnd.setDate(lastWeekStart.getDate() + 6);
                                    start = format(lastWeekStart);
                                    end = format(lastWeekEnd);
                                }

                                setDraftDateRange({ start, end });
                                if (val !== 'CUSTOM') {
                                    setDateRange({ start, end });
                                }
                            }}
                        >
                            <option value="CUSTOM">Date Filter</option>
                            <option value="TODAY">Today</option>
                            <option value="ONE_WEEK">Last 7 Days</option>
                            <option value="LAST_WEEK">Last Week</option>
                            <option value="CUSTOM">Custom Dates</option>
                        </select>
                        <input
                            type="date"
                            className="bg-[var(--input-bg)] border border-[var(--input-border)] text-sm p-2 rounded-lg outline-none focus:ring-1 focus:ring-[var(--primary)] text-[var(--text-primary)]"
                            value={draftDateRange.start || ''}
                            onChange={e => setDraftDateRange(prev => ({ ...prev, start: e.target.value }))}
                        />
                        <input
                            type="date"
                            className="bg-[var(--input-bg)] border border-[var(--input-border)] text-sm p-2 rounded-lg outline-none focus:ring-1 focus:ring-[var(--primary)] text-[var(--text-primary)]"
                            value={draftDateRange.end || ''}
                            onChange={e => setDraftDateRange(prev => ({ ...prev, end: e.target.value }))}
                        />
                    </div>
                </div>
            </div>

            <div className="flex flex-col lg:flex-row lg:items-center gap-3 bg-[var(--card-bg)] p-3 rounded-xl border border-[var(--card-border)]">
                <div className="relative w-full lg:flex-1 lg:max-w-md">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" size={18} />
                    <input
                        type="text"
                        placeholder="Search by invoice # or customer..."
                        className="w-full pl-12 pr-4 py-2 bg-[var(--bg-secondary)] border-none rounded-lg text-sm focus:ring-2 focus:ring-[var(--primary)] outline-none text-[var(--text-primary)]"
                        value={search}
                        onChange={e => setSearch(e.target.value)}
                    />
                </div>
                <div className="flex items-center gap-2 w-full lg:w-auto lg:ml-auto lg:justify-end">
                    <Button variant="ghost" onClick={clearFilters} className="w-full lg:w-auto">Clear</Button>
                    <Button
                        variant="fresh"
                        leftIcon={<Filter size={16} />}
                        onClick={applyFilters}
                        className="w-full lg:w-auto lg:justify-center"
                        disabled={false}
                    >
                        Apply Filters
                    </Button>
                    <Button
                        variant="ghost"
                        leftIcon={<Printer size={16} />}
                        onClick={handleBulkPrint}
                        className="w-full lg:w-auto lg:justify-center border border-[var(--card-border)] bg-[var(--card-bg)] hover:bg-[var(--bg-secondary)]"
                        disabled={filteredData.length === 0 || isBulkPrinting}
                    >
                        {isBulkPrinting ? 'Prepping...' : 'Download / Print All'}
                    </Button>
                </div>
            </div>

            <div className="flex flex-wrap gap-2">
                {STATUS_FILTERS.map((option) => {
                    const isActive = statusFilter === option.id;
                    return (
                        <button
                            key={option.id}
                            type="button"
                            onClick={() => setStatusFilter(option.id)}
                            className={`px-3 py-1.5 rounded-lg border text-xs font-bold transition-colors ${isActive
                                ? 'bg-[var(--primary)] border-[var(--primary)] text-white'
                                : 'bg-[var(--card-bg)] border-[var(--card-border)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--input-border)]'
                                }`}
                        >
                            {option.label} ({statusCounts[option.id] || 0})
                        </button>
                    );
                })}
            </div>

            <GlassCard className="overflow-auto">
                {loading ? (
                    <div className="p-20 flex justify-center">
                        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-[var(--primary)]"></div>
                    </div>
                ) : filteredData.length === 0 ? (
                    <div className="p-20">
                        <EmptyState
                            title="No Invoices Found"
                            message={search || dateRange.start || dateRange.end || statusFilter !== 'ALL'
                                ? 'No invoices match your filters.'
                                : "You haven't generated any invoices yet."}
                        />
                    </div>
                ) : (
                    <GlassTable
                        data={filteredData}
                        isLoading={loading}
                        columns={[
                            {
                                header: 'Date', render: (r) => (
                                    <span className="text-xs font-semibold text-[var(--text-secondary)]">
                                        {new Date(r.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                                    </span>
                                )
                            },
                            {
                                header: 'Invoice #',
                                className: 'font-mono font-bold',
                                render: (r) => (
                                    <div className="flex flex-col gap-0.5">
                                        <span
                                            className="font-bold text-emerald-400 cursor-pointer hover:underline underline-offset-4 decoration-emerald-400/30"
                                            onClick={() => handleViewInvoice(r.id)}
                                        >
                                            {r.number}
                                        </span>
                                        {r.isRefunded && (
                                            <span className="text-[10px] font-bold tracking-widest bg-red-500/10 text-red-400 px-1.5 py-0.5 rounded-full w-fit uppercase border border-red-500/20">
                                                Refunded
                                            </span>
                                        )}
                                    </div>
                                )
                            },
                            {
                                header: 'Customer',
                                render: (r) => (
                                    <div className="flex flex-col">
                                        <span className="font-bold text-[var(--text-primary)]">{r.customer}</span>
                                        {r.customerPhone && <span className="text-[10px] text-[var(--text-muted)]">{r.customerPhone}</span>}
                                    </div>
                                )
                            },
                            {
                                header: 'Payment Status',
                                render: (r) => {
                                    const status = String(r.paymentStatus || 'UNPAID').toUpperCase();
                                    const isPaid = status === 'PAID';
                                    const isPartial = status === 'PARTIAL';
                                    const isUnpaid = status === 'UNPAID' || status === 'DUE';

                                    const badgeClass = isPaid
                                        ? 'bg-emerald-50 text-emerald-700 border-emerald-100'
                                        : isPartial
                                            ? 'bg-amber-50 text-amber-700 border-amber-100'
                                            : 'bg-rose-50 text-rose-700 border-rose-100';

                                    return (
                                        <div className="flex flex-col gap-1">
                                            <span className={`px-2 py-1 rounded-md text-[10px] font-bold border ${badgeClass}`}>
                                                {status}
                                            </span>
                                            {Number(r.balanceDue || 0) > 0 && (
                                                <span className="text-[9px] font-medium text-rose-500 text-center">
                                                    Due: {fmt(toNumber(r.balanceDue))}
                                                </span>
                                            )}
                                        </div>
                                    );
                                }
                            },
                            {
                                header: 'Amount',
                                className: 'text-right font-bold',
                                render: (r) => (
                                    <div className="text-right">
                                        <div className="text-[var(--text-primary)]">
                                            {fmt(toNumber(r.grandTotal || r.amount))}
                                        </div>
                                        {toNumber(r.amountPaid) > 0 && (
                                            <div className="text-[9px] text-emerald-600 font-medium">
                                                Paid: {fmt(toNumber(r.amountPaid))}
                                            </div>
                                        )}
                                    </div>
                                )
                            },
                            {
                                header: 'Profit (Est.)',
                                className: 'text-right',
                                render: (r) => {
                                    const profitVal = toNumber(r.profitAmount);
                                    const isPositive = profitVal >= 0;
                                    const marginVal = toNumber(r.profitMarginPercent);

                                    return (
                                        <div className="text-right flex flex-col items-end">
                                            <div className={`font-bold text-sm flex items-center gap-1 ${getProfitColor(profitVal)}`}>
                                                <span>{isPositive ? '▲' : '▼'}</span>
                                                {fmt(profitVal)}
                                            </div>
                                            <div className="flex items-center gap-1.5 mt-0.5">
                                                <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded border ${isPositive
                                                        ? 'bg-emerald-50 text-emerald-600 border-emerald-100'
                                                        : 'bg-rose-50 text-rose-600 border-rose-100'
                                                    }`}>
                                                    {marginVal.toFixed(1)}% margin
                                                </span>
                                                {toNumber(r.profitCostCoveragePercent) < 100 && (
                                                    <span className="text-[10px] font-medium bg-amber-50 text-amber-600 px-1.5 py-0.5 rounded border border-amber-100" title="Based on partial cost data">
                                                        {toNumber(r.profitCostCoveragePercent).toFixed(0)}% coverage
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                    );
                                }
                            },
                            {
                                header: 'Actions',
                                className: 'text-right',
                                render: (r) => (
                                    <div className="flex justify-end gap-1.5">
                                        {!isReadOnly && !r.gstr1Filed && String(r.status || '').toUpperCase() !== 'CANCELLED' && (
                                            <button
                                                onClick={async () => {
                                                    const fullInvoice = await fetchInvoiceDetails(r.id);
                                                    if (fullInvoice) {
                                                        setEditInvoice(fullInvoice);
                                                        setShowEditModal(true);
                                                    }
                                                }}
                                                className="p-2 hover:bg-amber-100 text-amber-600 rounded-lg transition-all"
                                                title="Edit Invoice"
                                            >
                                                <Edit2 size={16} />
                                            </button>
                                        )}
                                        <button
                                            onClick={() => handlePrintInvoice(r.id)}
                                            className="p-2 hover:bg-blue-100 text-blue-600 rounded-lg transition-all"
                                            title="Print / Download"
                                        >
                                            <Download size={16} />
                                        </button>
                                        <button
                                            onClick={() => handleShareInvoice(r, 'EMAIL')}
                                            disabled={sharingInvoiceId === r.id}
                                            className="p-2 hover:bg-cyan-100 text-cyan-600 rounded-lg transition-all disabled:opacity-50"
                                            title="Share via Email"
                                        >
                                            <Mail size={16} />
                                        </button>
                                        <button
                                            onClick={() => handleShareInvoice(r, 'WHATSAPP')}
                                            disabled={sharingInvoiceId === r.id}
                                            className="p-2 hover:bg-emerald-100 text-emerald-600 rounded-lg transition-all disabled:opacity-50"
                                            title="Share via WhatsApp"
                                        >
                                            <MessageCircle size={16} />
                                        </button>
                                        {!isReadOnly &&
                                            Number(r.balanceDue || 0) > 0 &&
                                            !['QUOTATION', 'DRAFT', 'CANCELLED', 'CREDIT_NOTE'].includes(String(r.status || '').toUpperCase()) && (
                                                <button
                                                    onClick={() => handleRecordPayment(r)}
                                                    disabled={actionInvoiceId === r.id}
                                                    className="p-2 hover:bg-violet-100 text-violet-600 rounded-lg transition-all disabled:opacity-50"
                                                    title="Record payment"
                                                >
                                                    <Wallet size={16} />
                                                </button>
                                            )}
                                        {!isReadOnly && isCancelSettlementActionEligible(r) && (
                                            <button
                                                onClick={() => handleCancelSettlementAction(r)}
                                                disabled={actionInvoiceId === r.id}
                                                className="p-2 hover:bg-rose-100 text-rose-600 rounded-lg transition-all disabled:opacity-50"
                                                title={
                                                    r?.hasIssuedCreditNote
                                                        ? 'Resume issued credit note settlement'
                                                        : 'Cancel / refund / adjust / customer credit'
                                                }
                                            >
                                                <Ban size={16} />
                                            </button>
                                        )}
                                        {!isReadOnly &&
                                            Number(r.amount || 0) > 0 &&
                                            String(r.status || '').toUpperCase() !== 'CANCELLED' && (
                                            <button
                                                onClick={() => {
                                                    setDebitNoteInvoice(r);
                                                    setShowDebitNoteModal(true);
                                                }}
                                                className="p-2 hover:bg-orange-100 text-orange-600 rounded-lg transition-all disabled:opacity-50"
                                                title="Issue Debit Note (Price increase / Extra charges)"
                                            >
                                                <Plus size={16} />
                                            </button>
                                        )}
                                    </div>
                                )
                            }
                        ]}
                    />
                )}
            </GlassCard>

            <PortalModal isOpen={showInvoiceModal} onClose={() => setShowInvoiceModal(false)}>
                <div className="relative w-full md:max-w-4xl my-auto p-4 sm:p-6">
                    <GlassCard variant="fresh" className="shadow-2xl border-none overflow-auto flex flex-col max-h-[90vh]">
                        <div className="px-6 py-4 border-b border-[var(--border-primary)] flex justify-between items-center bg-[var(--bg-secondary)]">
                            <div>
                                <h2 className="font-bold text-lg text-[var(--text-primary)]">Invoice Details</h2>
                                <p className="text-[10px] text-[var(--text-secondary)] font-mono tracking-wider uppercase">{selectedInvoice?.number}</p>
                            </div>
                            <button onClick={() => setShowInvoiceModal(false)} className="text-[var(--text-muted)] hover:text-red-500 transition-colors">
                                <X size={20} />
                            </button>
                        </div>

                        <div
                            id={BILLING_INVOICE_PRINT_ROOT_ID}
                            className="p-6 overflow-y-auto custom-scrollbar flex-1 space-y-6"
                        >
                            <style
                                dangerouslySetInnerHTML={{
                                    __html: INVOICE_COPY_PAGE_BREAK_STYLE,
                                }}
                            />
                            {selectedInvoice &&
                                renderInvoiceCopies(selectedInvoice, {
                                    hideExtraCopiesOnScreen: true,
                                    keyPrefix: 'selected',
                                })}
                        </div>

                        <div className="px-6 py-4 bg-[var(--bg-secondary)] border-t border-[var(--card-border)] flex justify-end gap-3">
                            <button
                                onClick={() => setShowInvoiceModal(false)}
                                className="px-6 py-2 text-sm font-bold text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
                            >
                                Close
                            </button>
                            <Button
                                variant="cosmos"
                                className="px-8 shadow-lg shadow-blue-100"
                                leftIcon={<Download size={16} />}
                                onClick={handlePrintSelectedInvoice}
                            >
                                Print / Download
                            </Button>
                        </div>
                    </GlassCard>
                </div>
            </PortalModal>

            <RecordPaymentModal
                isOpen={showPaymentModal}
                onClose={() => setShowPaymentModal(false)}
                invoice={paymentInvoice}
                onRecord={submitPayment}
            />

            <IssueDebitNoteModal
                isOpen={showDebitNoteModal}
                onClose={() => setShowDebitNoteModal(false)}
                invoice={debitNoteInvoice}
                onSuccess={fetchInvoices}
            />

            <EditInvoiceModal
                isOpen={showEditModal}
                onClose={() => setShowEditModal(false)}
                invoice={editInvoice}
                onUpdate={fetchInvoices}
            />

            {/* Hidden container for bulk print rendering */}
            {bulkPrintInvoices.length > 0 && (
                <div className="hidden print:block print:w-full print:m-0 print:p-0 absolute top-0 left-0 -z-50 opacity-0 bg-white min-h-screen pointer-events-none">
                    <div id={BILLING_BULK_PRINT_ROOT_ID} className="flex flex-col bg-white">
                        <style dangerouslySetInnerHTML={{
                            __html: `
                            @media print {
                                body * {
                                    visibility: hidden;
                                }
                                #${BILLING_BULK_PRINT_ROOT_ID}, #${BILLING_BULK_PRINT_ROOT_ID} * {
                                    visibility: visible;
                                }
                                #${BILLING_BULK_PRINT_ROOT_ID} {
                                    position: absolute;
                                    left: 0;
                                    top: 0;
                                    width: 100%;
                                }
                                .print-page-break {
                                    page-break-after: always;
                                }
                                .print-page-break:last-child {
                                    page-break-after: auto;
                                }
                                .invoice-copy-page-break {
                                    page-break-after: always;
                                    break-after: page;
                                }
                                .invoice-copy-page-break:last-child {
                                    page-break-after: auto;
                                    break-after: auto;
                                }
                            }
                        `}} />
                        {bulkPrintInvoices.map((bulkInv, idx) => (
                            <div key={bulkInv.id || idx} className="print-page-break print:w-full bg-white mb-0 print:mb-0">
                                {renderInvoiceCopies(bulkInv, {
                                    hideExtraCopiesOnScreen: false,
                                    keyPrefix: `bulk-${bulkInv.id || idx}`,
                                })}
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}
