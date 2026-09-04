'use client';
import { GlassCard } from '@/components/ui/GlassCard';
import { GlassTable } from '@/components/ui/GlassTable';
import { Button } from '@/components/ui/Button';
import { useState, useEffect, useMemo } from 'react';
import { Download, Search, X, Mail, MessageCircle, Wallet, Ban, Plus, Edit2, Printer, ArrowUpRight, ShieldCheck, ChevronLeft, ChevronRight, Loader2 } from 'lucide-react';
import { PortalModal } from '@/components/ui/PortalModal';
import { ErrorState } from '@/components/system-states/ErrorState';
import { EmptyState } from '@/components/system-states/EmptyState';
import { useSystemState } from '@/context/SystemStateContext';
import { printElementById } from '@/utils/print';
import { OriginalInvoiceDocument } from '@/components/invoices/OriginalInvoiceDocument';
import { appConfirm, appNotify, appPrompt } from '@/lib/appDialog';
import { RecordPaymentModal } from '@/components/billing/modals/RecordPaymentModal';
import { IssueDebitNoteModal } from '@/components/billing/modals/IssueDebitNoteModal';
import { EditInvoiceModal } from '@/components/billing/modals/EditInvoiceModal';
import { useShop } from '@/context/ShopContext';
import { getAuthClaimsFromStorage } from '@/lib/auth/token';
import { 
    BILLING_INVOICE_PRINT_ROOT_ID, 
    BILLING_BULK_PRINT_ROOT_ID, 
    getActiveInvoiceCopies, 
    INVOICE_COPY_PAGE_BREAK_STYLE,
    STATUS_FILTERS,
    DOCUMENT_FILTERS,
    DATE_PRESETS,
    type InvoiceStatusFilter,
    type SalesDocumentFilter,
    type DatePreset
} from '@/data/billingConstants';
import {
    normalizeReminderPhone,
    formatCurrency,
    toDateInputValue,
    getDateRangeForPreset,
    formatDateFilterLabel,
    resolveSalesDocumentType,
    getSalesDocumentLabel,
    getSalesDocumentBadgeClass,
    isConvertibleSalesDocument,
    isConvertedFromDeliveryChallan,
    isOpenDeliveryChallan,
    buildInvoiceWhatsappMessage,
    getApiErrorMessage,
    parseSalesRegisterComplianceMeta,
    toDateTimeLocalValue,
    createComplianceFormState,
    mapInvoiceRowToSalesRegisterRow,
    fmt,
    toNumber
} from '@/utils/billingUtils';




const renderInvoiceCopies = (
    invoice: any,
    shopDetails: any,
    options?: { hideExtraCopiesOnScreen?: boolean; keyPrefix?: string },
) => {
    const copies = getActiveInvoiceCopies(shopDetails);
    return copies.map((copy, index) => {
        const shouldHideOnScreen = Boolean(
            options?.hideExtraCopiesOnScreen && index > 0,
        );
        const hasPageBreak = index < copies.length - 1;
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
};

export default function SalesInvoiceList() {
    const { state, showServerError, resetState } = useSystemState();
    const { shopDetails } = useShop();
    const [salesData, setSalesData] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [documentFilter, setDocumentFilter] = useState<SalesDocumentFilter>('ALL');
    const [statusFilter, setStatusFilter] = useState<InvoiceStatusFilter>('ALL');
    const [datePreset, setDatePreset] = useState<DatePreset>('ALL_TIME');
    const [dateRange, setDateRange] = useState({ start: '', end: '' });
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
    const [showConvertModal, setShowConvertModal] = useState(false);
    const [convertDocument, setConvertDocument] = useState<any>(null);
    const [converting, setConverting] = useState(false);
    const [showComplianceModal, setShowComplianceModal] = useState(false);
    const [complianceInvoice, setComplianceInvoice] = useState<any>(null);
    const [savingCompliance, setSavingCompliance] = useState(false);
    const [isGeneratingIrn, setIsGeneratingIrn] = useState(false);
    const [isGeneratingEway, setIsGeneratingEway] = useState(false);
    const [complianceForm, setComplianceForm] = useState({
        provider: 'NIC',
        irn: '',
        ackNo: '',
        irnStatus: 'NOT_GENERATED',
        ackDate: '',
        ewayBillNo: '',
        ewayStatus: 'NOT_GENERATED',
        ewayBillDate: '',
        ewayBillValidUpto: '',
        notes: '',
    });
    const [convertPaymentData, setConvertPaymentData] = useState({
        paymentMode: 'Cash',
        amountPaid: '',
        paymentRef: '',
    });
    const [isBulkPrinting, setIsBulkPrinting] = useState(false);
    const [bulkPrintInvoices, setBulkPrintInvoices] = useState<any[]>([]);
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(20);
    const [showGstModal, setShowGstModal] = useState(false);
    const [gstExportMode, setGstExportMode] = useState<'monthly' | 'custom'>('monthly');
    const [gstMonth, setGstMonth] = useState(new Date().getMonth() + 1);
    const [gstYear, setGstYear] = useState(new Date().getFullYear());
    const [gstStartDate, setGstStartDate] = useState('');
    const [gstEndDate, setGstEndDate] = useState('');
    const [isExportingGst, setIsExportingGst] = useState(false);

    const role = getAuthClaimsFromStorage()?.role;
    const isCAAccount = role === 'TENANT_CA';
    
    const isTrialExpired = Boolean(
        shopDetails?.isTrial &&
        shopDetails?.trialEndDate &&
        new Date(shopDetails.trialEndDate).getTime() < new Date().getTime(),
    );
    const isReadOnly = isTrialExpired || isCAAccount;

    const API_URL = process.env.NEXT_PUBLIC_API_URL || '/api';

    const handleGstExport = async () => {
        try {
            if (gstExportMode === 'custom' && (!gstStartDate || !gstEndDate)) {
                appPrompt('Missing Dates', 'Please select both start and end date for custom range');
                return;
            }
            setIsExportingGst(true);
            const token = localStorage.getItem('token');
            const query = new URLSearchParams();
            if (gstExportMode === 'monthly') {
                query.append('month', gstMonth.toString());
                query.append('year', gstYear.toString());
            } else {
                query.append('startDate', gstStartDate);
                query.append('endDate', gstEndDate);
            }
            
            const res = await fetch(`${API_URL}/reports/gst-export?${query.toString()}`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            if (!res.ok) {
                const err = await res.json().catch(() => ({}));
                throw new Error(err.message || 'Failed to export GST data');
            }
            const blob = await res.blob();
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            const filename = gstExportMode === 'monthly' 
                ? `GST_Export_${gstMonth}_${gstYear}.xlsx` 
                : `GST_Export_${gstStartDate}_to_${gstEndDate}.xlsx`;
            a.download = filename;
            document.body.appendChild(a);
            a.click();
            window.URL.revokeObjectURL(url);
            document.body.removeChild(a);
            setShowGstModal(false);
            appNotify('GST Data Exported Successfully');
        } catch (error: any) {
            console.error('GST Export Error:', error);
            appPrompt('Failed to export GST data', error.message || 'An error occurred during export.');
        } finally {
            setIsExportingGst(false);
        }
    };

    const fetchInvoices = async () => {
        const token = localStorage.getItem('token');
        if (!token) return;
        try {
            setLoading(true);
            const query = new URLSearchParams({
                startDate: dateRange.start,
                endDate: dateRange.end,
                includeDraftDocuments: '1',
            }).toString();
            const authHeaders = { 'Authorization': `Bearer ${token}` };
            const res = await fetch(`${API_URL}/reports/sales?${query}`, {
                headers: authHeaders
            });
            if (res.ok) {
                const data = await res.json();
                const normalizedData = Array.isArray(data) ? data : [];
                const hasDraftDocuments = normalizedData.some((row) =>
                    ['QUO', 'PROFORMA', 'DN'].includes(resolveSalesDocumentType(row)),
                );
                if (hasDraftDocuments) {
                    setSalesData(normalizedData);
                    return;
                }
            }

            const fallbackRes = await fetch(`${API_URL}/invoices`, {
                headers: authHeaders
            });
            if (fallbackRes.ok) {
                const fallbackData = await fallbackRes.json();
                const startMs = dateRange.start ? new Date(dateRange.start).getTime() : null;
                const endMs = dateRange.end
                    ? new Date(`${dateRange.end}T23:59:59.999`).getTime()
                    : null;
                const normalizedRows = Array.isArray(fallbackData)
                    ? fallbackData
                        .map(mapInvoiceRowToSalesRegisterRow)
                        .filter((row) => String(row?.documentType || '').toUpperCase() !== 'CN')
                        .filter((row) => {
                            const rowTime = new Date(row?.date || '').getTime();
                            if (Number.isNaN(rowTime)) return true;
                            if (startMs !== null && rowTime < startMs) return false;
                            if (endMs !== null && rowTime > endMs) return false;
                            return true;
                        })
                    : [];
                setSalesData(normalizedRows);
                return;
            }

            const payload = await fallbackRes.json().catch(() => ({}));
            showServerError(getApiErrorMessage(payload, 'Failed to fetch sales documents.'));
        } catch (e) {
            console.error(e);
            showServerError();
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchInvoices();
    }, [dateRange.start, dateRange.end]);

    useEffect(() => {
        if (typeof window !== 'undefined') {
            const params = new URLSearchParams(window.location.search);
            const viewId = params.get('view');
            if (viewId) {
                handleViewInvoice(viewId);
                const url = new URL(window.location.href);
                url.searchParams.delete('view');
                window.history.replaceState({}, '', url.toString());
            }
        }
    }, []);

    const handleDatePresetChange = (preset: DatePreset) => {
        setDatePreset(preset);
        if (preset === 'CUSTOM') return;
        setDateRange(getDateRangeForPreset(preset));
    };

    const clearFilters = () => {
        setSearch('');
        setDocumentFilter('ALL');
        setStatusFilter('ALL');
        setDatePreset('ALL_TIME');
        setDateRange({ start: '', end: '' });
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

    const openComplianceModal = async (invoice: any) => {
        const fullInvoice = await fetchInvoiceDetails(invoice.id);
        const resolvedInvoice = fullInvoice || invoice;
        setComplianceInvoice(resolvedInvoice);
        setComplianceForm(createComplianceFormState(resolvedInvoice));
        setShowComplianceModal(true);
    };

    const handleGenerateIrn = async () => {
        if (!complianceInvoice) return;
        const token = localStorage.getItem('token');
        setIsGeneratingIrn(true);
        try {
            const res = await fetch(`${API_URL}/gst/invoices/${complianceInvoice.id}/generate-irn`, {
                method: 'POST',
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (res.ok) {
                const data = await res.json();
                setComplianceForm(prev => ({
                    ...prev,
                    irn: data.irn,
                    ackNo: data.ackNo,
                    ackDate: new Date().toISOString().slice(0, 16),
                    irnStatus: 'GENERATED'
                }));
                appNotify('IRN Generated Successfully (Simulated)', 'success');
            } else {
                throw new Error('Failed to generate IRN');
            }
        } catch (error: any) {
            appNotify(error.message, 'error');
        } finally {
            setIsGeneratingIrn(false);
        }
    };

    const handleGenerateEway = async () => {
        if (!complianceInvoice) return;
        const token = localStorage.getItem('token');
        setIsGeneratingEway(true);
        try {
            const res = await fetch(`${API_URL}/gst/invoices/${complianceInvoice.id}/generate-ewaybill`, {
                method: 'POST',
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (res.ok) {
                const data = await res.json();
                setComplianceForm(prev => ({
                    ...prev,
                    ewayBillNo: data.ewayBillNo,
                    ewayBillDate: new Date().toISOString().slice(0, 16),
                    ewayStatus: 'GENERATED'
                }));
                appNotify('E-Way Bill Generated Successfully (Simulated)', 'success');
            } else {
                throw new Error('Failed to generate E-Way Bill');
            }
        } catch (error: any) {
            appNotify(error.message, 'error');
        } finally {
            setIsGeneratingEway(false);
        }
    };

    const submitComplianceUpdate = async () => {
        if (!complianceInvoice?.id) return;
        const token = localStorage.getItem('token');
        if (!token) {
            showServerError('Authentication required. Please login again.');
            return;
        }

        const documentType = resolveSalesDocumentType(complianceInvoice);
        const isInvoiceDocument = documentType === 'INV';
        const payload = {
            provider: complianceForm.provider,
            irn: isInvoiceDocument ? complianceForm.irn : '',
            ackNo: isInvoiceDocument ? complianceForm.ackNo : '',
            irnStatus: isInvoiceDocument ? complianceForm.irnStatus : 'NOT_GENERATED',
            ackDate: isInvoiceDocument && complianceForm.ackDate
                ? new Date(complianceForm.ackDate).toISOString()
                : null,
            ewayBillNo: complianceForm.ewayBillNo,
            ewayStatus: complianceForm.ewayStatus,
            ewayBillDate: complianceForm.ewayBillDate
                ? new Date(complianceForm.ewayBillDate).toISOString()
                : null,
            ewayBillValidUpto: complianceForm.ewayBillValidUpto
                ? new Date(complianceForm.ewayBillValidUpto).toISOString()
                : null,
            notes: complianceForm.notes,
        };

        setSavingCompliance(true);
        try {
            const res = await fetch(`${API_URL}/invoices/${complianceInvoice.id}/compliance`, {
                method: 'PATCH',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify(payload),
            });
            const responsePayload = await res.json().catch(() => ({}));
            if (!res.ok) {
                throw new Error(
                    getApiErrorMessage(
                        responsePayload,
                        'Failed to save manual compliance details.',
                    ),
                );
            }

            setShowComplianceModal(false);
            setComplianceInvoice(null);
            appNotify('Manual compliance details saved.', 'success');
            await fetchInvoices();

            if (selectedInvoice?.id === complianceInvoice.id) {
                const refreshed = await fetchInvoiceDetails(complianceInvoice.id);
                if (refreshed) setSelectedInvoice(refreshed);
            }
        } catch (error: any) {
            appNotify(
                String(
                    error?.message || 'Failed to save manual compliance details.',
                ),
                'error',
            );
        } finally {
            setSavingCompliance(false);
        }
    };

    const handleBulkPrint = async () => {
        if (!filteredData || filteredData.length === 0) {
            appNotify('No sales documents available to print.', 'info');
            return;
        }

        if (filteredData.length > 50) {
            const confirmed = await appConfirm(`You are about to process ${filteredData.length} sales documents. This might take a while. Do you want to continue?`, {
                title: 'High Volume Print',
                confirmLabel: 'Yes, Continue',
            });
            if (!confirmed) return;
        }

        setIsBulkPrinting(true);
        appNotify(`Preparing ${filteredData.length} sales documents...`, 'info');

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
                    title: `Sales_Documents_${new Date().toISOString().split('T')[0]}`,
                });
                if (!printed) {
                    appNotify('Unable to generate print preview. Please retry.', 'error');
                }
                setIsBulkPrinting(false);
                setBulkPrintInvoices([]);
            }, 1500);
        } catch (error) {
            console.error('Bulk print error:', error);
            appNotify('Failed to prepare sales documents.', 'error');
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
                alert('Unable to load document for printing.');
                return;
            }
            setTimeout(() => {
                const printed = printElementById(BILLING_INVOICE_PRINT_ROOT_ID, {
                    title: `${getSalesDocumentLabel(invoiceData)} ${invoiceData.number || invoiceId}`,
                });
                if (!printed) {
                    alert('Unable to generate print preview. Please retry.');
                }
            }, 200);
            return;
        }

        const printed = printElementById(BILLING_INVOICE_PRINT_ROOT_ID, {
            title: `${getSalesDocumentLabel(selectedInvoice)} ${selectedInvoice?.number || invoiceId}`,
        });
        if (!printed) {
            alert('Unable to generate print preview. Please retry.');
        }
    };

    const handlePrintSelectedInvoice = () => {
        if (!selectedInvoice) {
            alert('Open a document before printing.');
            return;
        }
        const printed = printElementById(BILLING_INVOICE_PRINT_ROOT_ID, {
            title: `${getSalesDocumentLabel(selectedInvoice)} ${selectedInvoice?.number || ''}`,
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
                appNotify(`Opening document share for ${invoice?.customer || 'customer'}.`, 'info');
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
                title: 'Share Document',
                placeholder: 'Enter email',
                confirmLabel: 'Continue',
                required: true,
            });
            if (userInput === null) return;
            target = userInput.trim();
        }

        if (!target) {
            appNotify('Customer email is required to share the document.', 'error');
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

    const openConvertModal = (invoice: any) => {
        const totalAmount = Number(invoice?.amount ?? invoice?.grandTotal ?? 0);
        setConvertDocument(invoice);
        setConvertPaymentData({
            paymentMode: 'Cash',
            amountPaid: totalAmount > 0 ? totalAmount.toFixed(2) : '',
            paymentRef: '',
        });
        setShowConvertModal(true);
    };

    const handleCancelDeliveryChallan = async (invoice: any) => {
        const token = localStorage.getItem('token');
        if (!token) return;

        const reasonInput = await appPrompt(
            'Reason for cancelling this delivery challan',
            `Cancelled delivery challan ${invoice.number}`,
            {
                title: 'Cancel Delivery Challan',
                placeholder: 'Optional reason',
                confirmLabel: 'Continue',
                required: false,
            },
        );
        if (reasonInput === null) return;

        const confirmed = await appConfirm(
            `Cancel ${invoice.number} and restore stock back to inventory?`,
            {
                title: 'Restore Stock',
                confirmLabel: 'Cancel Challan',
                intent: 'danger',
            },
        );
        if (!confirmed) return;

        try {
            await cancelInvoiceRequest(invoice, token, reasonInput || undefined);
            await fetchInvoices();
            appNotify('Delivery challan cancelled and stock restored.', 'success');
        } catch (error: any) {
            appNotify(String(error?.message || 'Failed to cancel delivery challan.'), 'error');
        }
    };

    const submitConvertToInvoice = async () => {
        if (!convertDocument) return;
        const token = localStorage.getItem('token');
        if (!token) {
            appNotify('Authentication required.', 'error');
            return;
        }

        const paymentMode = convertPaymentData.paymentMode || 'Cash';
        const amountPaid =
            paymentMode === 'Due' ? 0 : Number(convertPaymentData.amountPaid || 0);

        setConverting(true);
        try {
            const res = await fetch(`${API_URL}/invoices/${convertDocument.id}/convert`, {
                method: 'PATCH',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify({
                    paymentMode,
                    amountPaid,
                    paymentRef: convertPaymentData.paymentRef || undefined,
                }),
            });

            const payload = await res.json().catch(() => ({}));
            if (!res.ok) {
                const message = Array.isArray(payload?.message)
                    ? payload.message.join(', ')
                    : payload?.message || 'Failed to convert document.';
                const shortageText =
                    Array.isArray(payload?.shortages) && payload.shortages.length > 0
                        ? payload.shortages
                            .slice(0, 4)
                            .map(
                                (row: any) =>
                                    `${row?.itemName || row?.itemId || 'Item'} (${Number(row?.availableQty || 0).toFixed(2)}/${Number(row?.requiredQty || 0).toFixed(2)})`,
                            )
                            .join('\n')
                        : '';
                throw new Error(shortageText ? `${message}\n${shortageText}` : message);
            }

            appNotify(
                `${getSalesDocumentLabel(convertDocument)} ${convertDocument.number} converted to invoice.`,
                'success',
            );
            setShowConvertModal(false);
            setConvertDocument(null);
            fetchInvoices();
        } catch (error: any) {
            appNotify(String(error?.message || 'Failed to convert document.'), 'error');
        } finally {
            setConverting(false);
        }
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
    const statusFilterEnabled = documentFilter === 'INV';
    const effectiveStatusFilter: InvoiceStatusFilter = statusFilterEnabled
        ? statusFilter
        : 'ALL';

    const searchTerm = search.trim().toLowerCase();
    const {
        documentCounts,
        filteredData,
        filteredGrossAmount,
    } = useMemo(() => {
        const matchesSearch = (invoice: any) => {
            if (!searchTerm) return true;
            const searchableValues = [
                invoice?.number,
                invoice?.customer,
                invoice?.customerPhone,
                invoice?.customerEmail,
                invoice?.invoiceNote,
                getSalesDocumentLabel(invoice),
                invoice?.paymentStatus,
                invoice?.status,
            ];
            return searchableValues.some((value) =>
                String(value || '').toLowerCase().includes(searchTerm),
            );
        };

        const matchesDocument = (
            invoice: any,
            filter: SalesDocumentFilter,
        ) => (filter === 'ALL'
            ? true
            : resolveSalesDocumentType(invoice) === filter);

        const matchesStatus = (
            invoice: any,
            filter: InvoiceStatusFilter,
        ) => {
            const status = normalizeInvoiceStatus(invoice?.status);
            if (filter === 'ALL') return true;
            if (filter === 'PAID') return status === 'PAID';
            if (filter === 'CANCELLED') return status === 'CANCELLED';
            return isUnpaidInvoice(invoice);
        };

        const searchScopedRows = salesData.filter(matchesSearch);

        const nextDocumentCounts = DOCUMENT_FILTERS.reduce(
            (acc, option) => {
                const count = searchScopedRows.filter(
                    (invoice) => matchesDocument(invoice, option.id),
                ).length;
                acc[option.id] = count;
                return acc;
            },
            { ALL: 0, INV: 0, QUO: 0, PROFORMA: 0, DN: 0 } as Record<
                SalesDocumentFilter,
                number
            >,
        );

        const rows = searchScopedRows
            .filter(
                (invoice) =>
                    matchesDocument(invoice, documentFilter)
                    && matchesStatus(invoice, effectiveStatusFilter),
            )
            .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

        const grossAmount = rows.reduce(
            (sum, invoice) => sum + Number(invoice?.grandTotal || invoice?.amount || 0),
            0,
        );

        return {
            documentCounts: nextDocumentCounts,
            filteredData: rows,
            filteredGrossAmount: grossAmount,
        };
    }, [salesData, searchTerm, documentFilter, effectiveStatusFilter]);

    const totalPages = Math.ceil(filteredData.length / pageSize);
    const startIndex = (currentPage - 1) * pageSize;
    const endIndex = startIndex + pageSize;
    const paginatedData = filteredData.slice(startIndex, endIndex);
    const hasActiveFilters = Boolean(
        search.trim()
        || documentFilter !== 'ALL'
        || effectiveStatusFilter !== 'ALL'
        || dateRange.start
        || dateRange.end,
    );
    const dateSummaryLabel = formatDateFilterLabel(datePreset, dateRange, DATE_PRESETS);

    useEffect(() => {
        setCurrentPage(1);
    }, [search, documentFilter, statusFilter, dateRange]);

    useEffect(() => {
        if (!statusFilterEnabled && statusFilter !== 'ALL') {
            setStatusFilter('ALL');
        }
    }, [statusFilterEnabled, statusFilter]);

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
    const getProfitColor = (val: number) => (toNumber(val) >= 0 ? 'text-success' : 'text-danger');

    if (state === 'ERROR') {
        return (
            <div className="flex items-center justify-center min-h-[400px]">
                <ErrorState onRetry={() => { resetState(); fetchInvoices(); }} />
            </div>
        );
    }

    return (
        <div className="space-y-3">
        <div className="bg-[var(--card-bg)] border border-[var(--card-border)] rounded-xl shrink-0 flex flex-col shadow-sm w-full overflow-hidden">
                {/* 1. Top Bar */}
                <div className="px-5 py-4 border-b border-[var(--card-border)] flex flex-wrap items-center justify-between gap-4 bg-[var(--bg-secondary)]/30">
                    <div className="flex items-center gap-4 flex-wrap">
                        <h1 className="text-lg font-black text-[var(--text-primary)] leading-tight tracking-tight">Sales Register</h1>
                        <div className="h-5 w-[1px] bg-[var(--card-border)] hidden sm:block"></div>
                        <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--primary)] bg-[var(--primary)]/10 px-3 py-1 rounded-full border border-[var(--primary)]/20">
                            {loading ? 'Refreshing...' : `${filteredData.length} records • ${fmt(filteredGrossAmount)}`}
                        </div>
                    </div>
                    
                    <div className="flex items-center gap-2">
                        <button
                            onClick={clearFilters}
                            className="flex items-center gap-1.5 h-[32px] rounded-lg border border-[var(--card-border)] bg-[var(--card-bg)] px-3 text-xs font-semibold text-[var(--text-muted)] hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200 transition-colors"
                        >
                            <X size={14} /> Clear
                        </button>
                        <button
                            onClick={handleBulkPrint}
                            disabled={filteredData.length === 0 || isBulkPrinting}
                            className="flex items-center gap-1.5 h-[32px] rounded-lg border border-[var(--card-border)] bg-[var(--card-bg)] px-3 text-xs font-semibold text-[var(--text-muted)] hover:bg-[var(--primary)]/10 hover:text-[var(--primary)] hover:border-[var(--primary)]/30 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            <Printer size={14} /> {isBulkPrinting ? 'Wait...' : 'Print'}
                        </button>
                        <button
                            onClick={() => setShowGstModal(true)}
                            className="flex items-center gap-1.5 h-[32px] rounded-lg border border-[var(--card-border)] bg-[var(--card-bg)] px-3 text-xs font-semibold text-[var(--text-muted)] hover:bg-teal-50 hover:text-teal-600 hover:border-teal-200 transition-colors"
                        >
                            <Download size={14} /> GST Export
                        </button>
                    </div>
                </div>

                {/* 2. Unified Filter Bar & Tabs */}
                <div className="px-5 py-3 flex flex-col xl:flex-row xl:items-center justify-between gap-4 bg-[var(--card-bg)]">
                    
                    <div className="flex flex-wrap md:flex-nowrap items-center gap-3 w-full xl:w-auto">
                        <div className="relative w-full md:w-[260px] shrink-0">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" size={14} />
                            <input
                                type="text"
                                placeholder="Search document, customer..."
                                className="w-full rounded-lg border border-[var(--card-border)] bg-[var(--card-bg)] pl-9 pr-3 text-sm font-medium outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--primary)]/10 transition-all text-[var(--text-primary)] h-[36px] shadow-sm"
                                value={search}
                                onChange={e => setSearch(e.target.value)}
                            />
                        </div>

                        <div className="h-6 w-[1px] bg-[var(--card-border)] shrink-0 hidden md:block"></div>

                        <div className="flex items-center gap-2 shrink-0">
                            <div className="flex items-center gap-1.5 shrink-0">
                                <span className="text-[11px] font-bold text-[var(--text-muted)] whitespace-nowrap">Date:</span>
                                <select
                                    value={datePreset}
                                    onChange={(e) => handleDatePresetChange(e.target.value as DatePreset)}
                                    className="v-select w-auto text-xs font-bold h-[32px] py-0 rounded-lg bg-[var(--card-bg)] border-[var(--card-border)] shadow-sm text-[var(--text-primary)] hover:bg-[var(--bg-secondary-hover)] focus:ring-1 focus:ring-[var(--primary)] cursor-pointer"
                                >
                                    {DATE_PRESETS.map((option) => (
                                        <option key={option.id} value={option.id}>
                                            {option.label}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            
                            {datePreset === 'CUSTOM' && (
                                <div className="flex items-center gap-2 bg-[var(--card-bg)] px-2 py-1 rounded-lg border border-[var(--card-border)] h-[32px] shadow-sm">
                                    <input
                                        type="date"
                                        className="v-input w-[110px] text-xs font-medium h-[24px] py-0 px-1 rounded-md border-none ring-0 shadow-none bg-[var(--card-bg)] focus:ring-1 focus:ring-[var(--primary)] text-[var(--text-primary)]"
                                        value={dateRange.start}
                                        onChange={(e) => setDateRange((prev) => ({ ...prev, start: e.target.value }))}
                                    />
                                    <span className="text-[10px] text-[var(--text-muted)] font-bold">TO</span>
                                    <input
                                        type="date"
                                        className="v-input w-[110px] text-xs font-medium h-[24px] py-0 px-1 rounded-md border-none ring-0 shadow-none bg-[var(--card-bg)] focus:ring-1 focus:ring-[var(--primary)] text-[var(--text-primary)]"
                                        value={dateRange.end}
                                        onChange={(e) => setDateRange((prev) => ({ ...prev, end: e.target.value }))}
                                    />
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Segmented Document Tabs */}
                    <div className="flex items-center gap-2 overflow-x-auto [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
                        <div className="inline-flex items-center p-1 bg-[var(--bg-secondary)] rounded-lg border border-[var(--card-border)] shrink-0">
                            {DOCUMENT_FILTERS.map((option) => {
                                const isActive = documentFilter === option.id;
                                return (
                                    <button
                                        key={option.id}
                                        type="button"
                                        onClick={() => setDocumentFilter(option.id)}
                                        className={`flex items-center px-3 py-1.5 rounded-md text-[10px] uppercase font-black tracking-wider whitespace-nowrap transition-all ${
                                            isActive
                                                ? 'bg-[var(--primary)] text-white shadow-sm'
                                                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-black/5 dark:hover:bg-white/5'
                                        }`}
                                    >
                                        {option.label}
                                        <span className={`ml-1.5 text-[9px] px-1.5 py-0.5 rounded-full ${isActive ? 'bg-white/20 text-white' : 'bg-[var(--card-border)]/50 text-[var(--text-muted)]'}`}>
                                            {documentCounts[option.id] || 0}
                                        </span>
                                    </button>
                                );
                            })}
                        </div>

                        {statusFilterEnabled && (
                            <div className="flex items-center gap-1.5 shrink-0 ml-1">
                                <span className="text-[11px] font-bold text-[var(--text-muted)] whitespace-nowrap">Status:</span>
                                <select
                                    value={statusFilter}
                                    onChange={(e) => setStatusFilter(e.target.value as InvoiceStatusFilter)}
                                    className="v-select w-auto text-xs font-bold h-[32px] py-0 rounded-lg bg-[var(--card-bg)] border-[var(--card-border)] shadow-sm text-[var(--text-primary)] hover:bg-[var(--bg-secondary-hover)] focus:ring-1 focus:ring-[var(--primary)] cursor-pointer"
                                >
                                    {STATUS_FILTERS.map((option) => (
                                        <option key={option.id} value={option.id}>
                                            {option.label}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            <GlassCard className="overflow-auto">
                {loading ? (
                    <div className="p-20 flex justify-center">
                        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-primary"></div>
                    </div>
                ) : filteredData.length === 0 ? (
                    <div className="p-20">
                        <EmptyState
                            title="No Sales Documents Found"
                            message={hasActiveFilters
                                ? 'No sales documents match your filters.'
                                : "You haven't generated any sales documents yet."}
                        />
                    </div>
                ) : (
                    <GlassTable
                        data={paginatedData}
                        isLoading={loading}
                        columns={[
                            {
                                header: 'Date', render: (r) => (
                                    <span className="text-xs font-semibold text-[var(--text-muted)]">
                                        {new Date(r.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                                    </span>
                                )
                            },
                            {
                                header: 'Document #',
                                className: 'font-mono font-bold',
                                render: (r) => {
                                    const documentType = resolveSalesDocumentType(r);
                                    return (
                                    <div className="flex flex-col gap-1">
                                        <span
                                            className="text-[12.5px] font-black text-[var(--primary)] cursor-pointer hover:underline underline-offset-4"
                                            onClick={() => handleViewInvoice(r.id)}
                                        >
                                            {r.number}
                                        </span>
                                        <span className={`text-[9px] font-bold uppercase tracking-[0.12em] px-2 py-0.5 rounded-full w-fit border ${getSalesDocumentBadgeClass(documentType)}`}>
                                            {getSalesDocumentLabel(r)}
                                        </span>
                                        {r.isRefunded && (
                                            <span className="text-[9px] font-bold uppercase tracking-[0.12em] bg-red-500/10 text-red-500 px-2 py-0.5 rounded-full w-fit border border-red-500/20">
                                                Refunded
                                            </span>
                                        )}
                                    </div>
                                );
                                }
                            },
                            {
                                header: 'Customer',
                                render: (r) => (
                                    <div className="flex flex-col">
                                        <span className="font-bold text-[var(--text-primary)]">{r.customer}</span>
                                        {r.customerPhone && <span className="text-[11px] text-[var(--text-muted)]">{r.customerPhone}</span>}
                                    </div>
                                )
                            },
                            {
                                header: 'Status',
                                render: (r) => {
                                    const complianceMeta = parseSalesRegisterComplianceMeta(r);
                                    const hasActiveIrn =
                                        Boolean(r.irn || r.ackNo)
                                        && complianceMeta.irnStatus !== 'CANCELLED';
                                    const hasActiveEwayBill =
                                        Boolean(r.ewayBillNo)
                                        && complianceMeta.ewayStatus !== 'CANCELLED';
                                    if (isConvertibleSalesDocument(r)) {
                                        const isDeliveryChallan = resolveSalesDocumentType(r) === 'DN';
                                        return (
                                            <div className="flex flex-col gap-1.5">
                                                <span className={`px-2.5 py-1 rounded-full text-[10px] font-black tracking-wider text-center border ${getSalesDocumentBadgeClass(resolveSalesDocumentType(r))}`}>
                                                    {isDeliveryChallan ? 'STOCK ISSUED' : 'READY TO CONVERT'}
                                                </span>
                                                <span className="text-[10px] font-medium text-[var(--text-muted)] text-center">
                                                    {isDeliveryChallan ? 'Invoice pending' : 'Non-posting'}
                                                </span>
                                                {(hasActiveIrn || hasActiveEwayBill) && (
                                                    <div className="flex flex-wrap justify-center gap-1.5">
                                                        {hasActiveIrn && (
                                                            <span className="px-2 py-0.5 rounded-full text-[9px] font-bold border bg-teal-50 text-teal-700 border-teal-200/60">
                                                                IRN
                                                            </span>
                                                        )}
                                                        {hasActiveEwayBill && (
                                                            <span className="px-2 py-0.5 rounded-full text-[9px] font-bold border bg-amber-50 text-amber-700 border-amber-200/60">
                                                                EWB
                                                            </span>
                                                        )}
                                                    </div>
                                                )}
                                            </div>
                                        );
                                    }

                                    const status = String(r.paymentStatus || 'UNPAID').toUpperCase();
                                    const isPaid = status === 'PAID';
                                    const isPartial = status === 'PARTIAL' || status === 'PARTIALLY_PAID';

                                    const badgeClass = isPaid
                                        ? 'bg-teal-50 text-teal-700 border-teal-200/60'
                                        : isPartial
                                            ? 'bg-amber-50 text-amber-700 border-amber-200/60'
                                            : 'bg-rose-50 text-rose-700 border-rose-200/60';

                                    return (
                                        <div className="flex flex-col gap-1.5">
                                            <span className={`px-2.5 py-1 rounded-full text-[10px] font-black tracking-wider text-center border ${badgeClass}`}>
                                                {status}
                                            </span>
                                            {(hasActiveIrn || hasActiveEwayBill) && (
                                                <div className="flex flex-wrap justify-center gap-1.5">
                                                    {hasActiveIrn && (
                                                        <span className="px-2 py-0.5 rounded-full text-[9px] font-bold border bg-teal-50 text-teal-700 border-teal-200/60">
                                                            IRN
                                                        </span>
                                                    )}
                                                    {hasActiveEwayBill && (
                                                        <span className="px-2 py-0.5 rounded-full text-[9px] font-bold border bg-amber-50 text-amber-700 border-amber-200/60">
                                                            EWB
                                                        </span>
                                                    )}
                                                </div>
                                            )}
                                            {Number(r.balanceDue || 0) > 0 && (
                                                <span className="text-[10px] font-bold text-rose-500 text-center bg-rose-50/50 rounded-full py-0.5 px-2">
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
                                            <div className="text-[11px] font-medium text-[var(--primary)]">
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
                                    if (isConvertibleSalesDocument(r)) {
                                        return (
                                            <div className="text-right text-[11px] font-medium text-[var(--text-muted)]">
                                                Realized on invoice conversion
                                            </div>
                                        );
                                    }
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
                                                <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full border ${isPositive
                                                        ? 'bg-teal-50 text-teal-700 border-teal-200/60'
                                                        : 'bg-rose-50 text-rose-700 border-rose-200/60'
                                                    }`}>
                                                    {marginVal.toFixed(1)}% margin
                                                </span>
                                                {toNumber(r.profitCostCoveragePercent) < 100 && (
                                                    <span className="text-[9px] font-bold bg-amber-50 text-amber-700 px-1.5 py-0.5 rounded-full border border-amber-200/60" title="Based on partial cost data">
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
                                render: (r) => {
                                    const isDraftDocument = isConvertibleSalesDocument(r);
                                    const isDcConvertedInvoice = isConvertedFromDeliveryChallan(r);
                                    const isDraftDeliveryChallan = isOpenDeliveryChallan(r);
                                    const isCancelled = String(r.status || '').toUpperCase() === 'CANCELLED';
                                    const canManageCompliance =
                                        !isReadOnly
                                        && !isCancelled
                                        && ['INV', 'DN'].includes(resolveSalesDocumentType(r));
                                    return (
                                    <div className="flex justify-end items-center">
                                        <div className="flex items-center gap-0.5 bg-[var(--bg-secondary)]/50 border border-[var(--card-border)] rounded-xl p-1 shadow-sm">
                                            {canManageCompliance && (
                                                <button
                                                    onClick={() => openComplianceModal(r)}
                                                    className="p-1.5 hover:bg-white hover:shadow-sm text-teal-600 rounded-lg transition-all"
                                                    title="Manual IRN / E-Way Bill"
                                                >
                                                    <ShieldCheck size={14} />
                                                </button>
                                            )}
                                            {!isReadOnly && !isDraftDocument && !isDcConvertedInvoice && !r.gstr1Filed && !isCancelled && (
                                                <button
                                                    onClick={async () => {
                                                        const fullInvoice = await fetchInvoiceDetails(r.id);
                                                        if (fullInvoice) {
                                                            setEditInvoice(fullInvoice);
                                                            setShowEditModal(true);
                                                        }
                                                    }}
                                                    className="p-1.5 hover:bg-white hover:shadow-sm text-amber-600 rounded-lg transition-all"
                                                    title="Edit document"
                                                >
                                                    <Edit2 size={14} />
                                                </button>
                                            )}
                                            <button
                                                onClick={() => handlePrintInvoice(r.id)}
                                                className="p-1.5 hover:bg-white hover:shadow-sm text-[var(--primary)] rounded-lg transition-all"
                                                title="Print / Download"
                                            >
                                                <Download size={14} />
                                            </button>
                                            <button
                                                onClick={() => handleShareInvoice(r, 'EMAIL')}
                                                disabled={sharingInvoiceId === r.id}
                                                className="p-1.5 hover:bg-white hover:shadow-sm text-teal-600 rounded-lg transition-all disabled:opacity-50"
                                                title="Share via Email"
                                            >
                                                <Mail size={14} />
                                            </button>
                                            <button
                                                onClick={() => handleShareInvoice(r, 'WHATSAPP')}
                                                disabled={sharingInvoiceId === r.id}
                                                className="p-1.5 hover:bg-white hover:shadow-sm text-success rounded-lg transition-all disabled:opacity-50"
                                                title="Share via WhatsApp"
                                            >
                                                <MessageCircle size={14} />
                                            </button>
                                            {!isReadOnly && isDraftDocument && (
                                                <button
                                                    onClick={() => openConvertModal(r)}
                                                    disabled={actionInvoiceId === r.id}
                                                    className="p-1.5 hover:bg-white hover:shadow-sm text-success rounded-lg transition-all disabled:opacity-50"
                                                    title="Convert to Invoice"
                                                >
                                                    <ArrowUpRight size={14} />
                                                </button>
                                            )}
                                            {!isReadOnly && isDraftDeliveryChallan && (
                                                <button
                                                    onClick={() => handleCancelDeliveryChallan(r)}
                                                    disabled={actionInvoiceId === r.id}
                                                    className="p-1.5 hover:bg-white hover:shadow-sm text-rose-600 rounded-lg transition-all disabled:opacity-50"
                                                    title="Cancel Challan & Restore Stock"
                                                >
                                                    <Ban size={14} />
                                                </button>
                                            )}
                                            {!isReadOnly &&
                                                !isDraftDocument &&
                                                Number(r.balanceDue || 0) > 0 &&
                                                !['QUOTATION', 'DRAFT', 'CANCELLED', 'CREDIT_NOTE'].includes(String(r.status || '').toUpperCase()) && (
                                                    <button
                                                        onClick={() => handleRecordPayment(r)}
                                                        disabled={actionInvoiceId === r.id}
                                                        className="p-1.5 hover:bg-white hover:shadow-sm text-violet-600 rounded-lg transition-all disabled:opacity-50"
                                                        title="Record payment"
                                                    >
                                                        <Wallet size={14} />
                                                    </button>
                                                )}
                                            {!isReadOnly && !isDcConvertedInvoice && isCancelSettlementActionEligible(r) && (
                                                <button
                                                    onClick={() => handleCancelSettlementAction(r)}
                                                    disabled={actionInvoiceId === r.id}
                                                    className="p-1.5 hover:bg-white hover:shadow-sm text-rose-600 rounded-lg transition-all disabled:opacity-50"
                                                    title={
                                                        r?.hasIssuedCreditNote
                                                            ? 'Resume issued credit note settlement'
                                                            : 'Cancel / refund / adjust / customer credit'
                                                    }
                                                >
                                                    <Ban size={14} />
                                                </button>
                                            )}
                                            {!isReadOnly &&
                                                !isDraftDocument &&
                                                Number(r.amount || 0) > 0 &&
                                                String(r.status || '').toUpperCase() !== 'CANCELLED' && (
                                                <button
                                                    onClick={() => {
                                                        setDebitNoteInvoice(r);
                                                        setShowDebitNoteModal(true);
                                                    }}
                                                    className="p-1.5 hover:bg-white hover:shadow-sm text-orange-600 rounded-lg transition-all disabled:opacity-50"
                                                    title="Issue Debit Note (Price increase / Extra charges)"
                                                    >
                                                        <Plus size={14} />
                                                    </button>
                                            )}
                                        </div>
                                    </div>
                                );
                                }
                            }
                        ]}
                    />
                )}
            </GlassCard>

            {filteredData.length > 0 && (
                <div className="flex items-center justify-between px-4 py-3 bg-[var(--card-bg)] border border-[var(--card-border)] rounded-xl">
                    <div className="flex items-center gap-4">
                        <span className="text-sm text-[var(--text-muted)]">
                            Showing {startIndex + 1}-{Math.min(endIndex, filteredData.length)} of {filteredData.length} documents
                        </span>
                        <select
                            value={pageSize}
                            onChange={(e) => {
                                setPageSize(Number(e.target.value));
                                setCurrentPage(1);
                            }}
                            className="bg-[var(--card-bg)] border border-[var(--card-border)] text-sm px-3 py-1.5 rounded-lg outline-none focus:ring-2 focus:ring-primary text-[var(--text-primary)]"
                        >
                            <option value={10}>10 per page</option>
                            <option value={20}>20 per page</option>
                            <option value={50}>50 per page</option>
                            <option value={100}>100 per page</option>
                        </select>
                    </div>
                    <div className="flex items-center gap-2">
                        <button
                            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                            disabled={currentPage === 1}
                            className="p-2 rounded-lg border border-[var(--card-border)] hover:bg-[var(--card-bg)] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                        >
                            <ChevronLeft size={16} />
                        </button>
                        <div className="flex items-center gap-1">
                            {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                                let pageNum;
                                if (totalPages <= 5) {
                                    pageNum = i + 1;
                                } else if (currentPage <= 3) {
                                    pageNum = i + 1;
                                } else if (currentPage >= totalPages - 2) {
                                    pageNum = totalPages - 4 + i;
                                } else {
                                    pageNum = currentPage - 2 + i;
                                }
                                return (
                                    <button
                                        key={pageNum}
                                        onClick={() => setCurrentPage(pageNum)}
                                        className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                                            currentPage === pageNum
                                                ? 'bg-primary text-white'
                                                : 'border border-[var(--card-border)] hover:bg-[var(--card-bg)]'
                                        }`}
                                    >
                                        {pageNum}
                                    </button>
                                );
                            })}
                        </div>
                        <button
                            onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                            disabled={currentPage === totalPages}
                            className="p-2 rounded-lg border border-[var(--card-border)] hover:bg-[var(--card-bg)] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                        >
                            <ChevronRight size={16} />
                        </button>
                    </div>
                </div>
            )}

            <PortalModal isOpen={showConvertModal} onClose={() => setShowConvertModal(false)}>
                <div className="w-full p-6 bg-[var(--card-bg)] border border-[var(--card-border)] rounded-3xl shadow-2xl">
                    <h2 className="text-base font-black text-[var(--text-primary)] leading-tight mb-4">Convert to Invoice</h2>
                    <p className="text-xs text-[var(--text-muted)] mb-6">
                        Convert <b>{convertDocument?.number}</b> from {convertDocument ? getSalesDocumentLabel(convertDocument).toLowerCase() : 'draft document'} into a billable invoice.
                        {resolveSalesDocumentType(convertDocument) === 'DN' ? ' Stock already issued through the challan will be reused.' : ''}
                    </p>

                    <div className="space-y-4 mb-8">
                        <div>
                            <label className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] block mb-2">Payment Mode</label>
                            <div className="grid grid-cols-2 gap-2">
                                {['Cash', 'UPI/QR', 'Bank Transfer', 'Due'].map(mode => (
                                    <button
                                        key={mode}
                                        onClick={() =>
                                            setConvertPaymentData(prev => ({
                                                ...prev,
                                                paymentMode: mode,
                                                amountPaid:
                                                    mode === 'Due'
                                                        ? '0'
                                                        : prev.amountPaid || Number(convertDocument?.amount || convertDocument?.grandTotal || 0).toFixed(2),
                                            }))
                                        }
                                        className={`py-2 px-3 rounded-xl text-[10px] font-bold border transition-all ${convertPaymentData.paymentMode === mode
                                            ? 'bg-teal-600 border-teal-600 text-white shadow-lg shadow-teal-100'
                                            : 'bg-[var(--card-bg)] border-[var(--card-border)] text-[var(--text-muted)] hover:border-[var(--card-border)]-hover'}`}
                                    >
                                        {mode}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {convertPaymentData.paymentMode !== 'Due' && (
                            <div>
                                <label className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] block mb-2">Amount Paid</label>
                                <div className="relative">
                                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--text-muted)] font-bold">₹</span>
                                    <input
                                        type="number"
                                        value={convertPaymentData.amountPaid}
                                        onChange={e => setConvertPaymentData(prev => ({ ...prev, amountPaid: e.target.value }))}
                                        className="w-full bg-[var(--card-bg)] border border-[var(--card-border)] rounded-xl pl-8 pr-4 py-3 text-sm font-medium text-[var(--text-primary)] outline-none focus:ring-4 focus:ring-teal-500/20 focus:border-teal-500 transition-all"
                                    />
                                </div>
                            </div>
                        )}

                        {(convertPaymentData.paymentMode === 'UPI/QR' || convertPaymentData.paymentMode === 'Bank Transfer') && (
                            <div>
                                <label className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] block mb-1">Payment Reference (TXN ID)</label>
                                <input
                                    type="text"
                                    placeholder="Optional reference..."
                                    value={convertPaymentData.paymentRef}
                                    onChange={e => setConvertPaymentData(prev => ({ ...prev, paymentRef: e.target.value }))}
                                    className="w-full bg-[var(--card-bg)] border border-[var(--card-border)] rounded-xl px-4 py-3 text-sm font-bold text-[var(--text-primary)] outline-none focus:ring-4 focus:ring-primary/10 transition-all placeholder:font-medium placeholder:text-[var(--text-muted)]"
                                />
                            </div>
                        )}
                    </div>

                    <div className="flex gap-3">
                        <button
                            onClick={() => setShowConvertModal(false)}
                            className="flex-1 py-3 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
                        >
                            Cancel
                        </button>
                        <Button
                            onClick={submitConvertToInvoice}
                            disabled={converting}
                            className="flex-1"
                        >
                            {converting ? 'Converting...' : 'Convert'}
                        </Button>
                    </div>
                </div>
            </PortalModal>

            <PortalModal
                isOpen={showComplianceModal}
                onClose={() => {
                    if (savingCompliance) return;
                    setShowComplianceModal(false);
                    setComplianceInvoice(null);
                }}
            >
                <div className="w-full p-6 bg-[var(--card-bg)] border border-[var(--card-border)] rounded-3xl shadow-2xl">
                    <div className="flex items-start justify-between gap-4 mb-5">
                        <div>
                            <h2 className="text-base font-black text-[var(--text-primary)] leading-tight">
                                {resolveSalesDocumentType(complianceInvoice) === 'DN'
                                    ? 'Manual E-Way Bill'
                                    : 'Manual E-Invoice / E-Way Bill'}
                            </h2>
                            <p className="text-xs text-[var(--text-muted)] mt-1">
                                Save portal-generated compliance references for <b>{complianceInvoice?.number || '-'}</b>. This phase stores manual references only and does not call NIC/GSP APIs.
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={() => {
                                if (!savingCompliance) {
                                    setShowComplianceModal(false);
                                    setComplianceInvoice(null);
                                }
                            }}
                            className="text-[var(--text-muted)] hover:text-danger transition-colors"
                        >
                            <X size={18} />
                        </button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <label className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] block mb-2">
                                Provider
                            </label>
                            <select
                                value={complianceForm.provider}
                                onChange={(e) =>
                                    setComplianceForm((prev) => ({
                                        ...prev,
                                        provider: e.target.value,
                                    }))
                                }
                                className="w-full bg-[var(--card-bg)] border border-[var(--card-border)] rounded-xl px-4 py-3 text-sm font-bold text-[var(--text-primary)] outline-none"
                            >
                                <option value="NIC">NIC</option>
                                <option value="GSP">GSP</option>
                                <option value="CUSTOM">Custom</option>
                            </select>
                        </div>
                        <div>
                            <label className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] block mb-2">
                                E-Way Bill Status
                            </label>
                            <select
                                value={complianceForm.ewayStatus}
                                onChange={(e) =>
                                    setComplianceForm((prev) => ({
                                        ...prev,
                                        ewayStatus: e.target.value,
                                    }))
                                }
                                className="w-full bg-[var(--card-bg)] border border-[var(--card-border)] rounded-xl px-4 py-3 text-sm font-bold text-[var(--text-primary)] outline-none"
                            >
                                <option value="NOT_GENERATED">Not Generated</option>
                                <option value="GENERATED">Generated</option>
                                <option value="CANCELLED">Cancelled on Portal</option>
                            </select>
                        </div>

                        {resolveSalesDocumentType(complianceInvoice) === 'INV' && (
                            <>
                                <div>
                                    <label className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] block mb-2">
                                        IRN Status
                                    </label>
                                    <div className="flex gap-2">
                                        <select
                                            value={complianceForm.irnStatus}
                                            onChange={(e) =>
                                                setComplianceForm((prev) => ({
                                                    ...prev,
                                                    irnStatus: e.target.value,
                                                }))
                                            }
                                            className="flex-1 bg-[var(--card-bg)] border border-[var(--card-border)] rounded-xl px-4 py-3 text-sm font-bold text-[var(--text-primary)] outline-none"
                                        >
                                            <option value="NOT_GENERATED">Not Generated</option>
                                            <option value="GENERATED">Generated</option>
                                            <option value="CANCELLED">Cancelled on Portal</option>
                                        </select>
                                        {complianceForm.irnStatus === 'NOT_GENERATED' && (
                                            <button 
                                                onClick={handleGenerateIrn}
                                                disabled={isGeneratingIrn}
                                                className="vm-btn-primary px-3 text-[10px] font-bold whitespace-nowrap"
                                            >
                                                {isGeneratingIrn ? <Loader2 size={14} className="animate-spin" /> : 'Auto-Gen IRN'}
                                            </button>
                                        )}
                                    </div>
                                </div>
                                <div>
                                    <label className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] block mb-2">
                                        IRN
                                    </label>
                                    <input
                                        type="text"
                                        value={complianceForm.irn}
                                        onChange={(e) =>
                                            setComplianceForm((prev) => ({
                                                ...prev,
                                                irn: e.target.value,
                                            }))
                                        }
                                        className="w-full bg-[var(--card-bg)] border border-[var(--card-border)] rounded-xl px-4 py-3 text-sm font-medium text-[var(--text-primary)] outline-none"
                                        placeholder="Portal-generated IRN"
                                    />
                                </div>
                                <div>
                                    <label className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] block mb-2">
                                        Ack No
                                    </label>
                                    <input
                                        type="text"
                                        value={complianceForm.ackNo}
                                        onChange={(e) =>
                                            setComplianceForm((prev) => ({
                                                ...prev,
                                                ackNo: e.target.value,
                                            }))
                                        }
                                        className="w-full bg-[var(--card-bg)] border border-[var(--card-border)] rounded-xl px-4 py-3 text-sm font-medium text-[var(--text-primary)] outline-none"
                                        placeholder="Acknowledgement number"
                                    />
                                </div>
                                <div>
                                    <label className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] block mb-2">
                                        Ack Date / Time
                                    </label>
                                    <input
                                        type="datetime-local"
                                        value={complianceForm.ackDate}
                                        onChange={(e) =>
                                            setComplianceForm((prev) => ({
                                                ...prev,
                                                ackDate: e.target.value,
                                            }))
                                        }
                                        className="w-full bg-[var(--card-bg)] border border-[var(--card-border)] rounded-xl px-4 py-3 text-sm font-medium text-[var(--text-primary)] outline-none"
                                    />
                                </div>
                            </>
                        )}

                        <div>
                            <label className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] block mb-2">
                                E-Way Bill Status
                            </label>
                            <div className="flex gap-2">
                                <select
                                    value={complianceForm.ewayStatus}
                                    onChange={(e) =>
                                        setComplianceForm((prev) => ({
                                            ...prev,
                                            ewayStatus: e.target.value,
                                        }))
                                    }
                                    className="flex-1 bg-[var(--card-bg)] border border-[var(--card-border)] rounded-xl px-4 py-3 text-sm font-bold text-[var(--text-primary)] outline-none"
                                >
                                    <option value="NOT_GENERATED">Not Generated</option>
                                    <option value="GENERATED">Generated</option>
                                    <option value="CANCELLED">Cancelled on Portal</option>
                                </select>
                                {complianceForm.ewayStatus === 'NOT_GENERATED' && (
                                    <button 
                                        onClick={handleGenerateEway}
                                        disabled={isGeneratingEway}
                                        className="vm-btn-primary px-3 text-[10px] font-bold whitespace-nowrap"
                                    >
                                        {isGeneratingEway ? <Loader2 size={14} className="animate-spin" /> : 'Auto-Gen EWB'}
                                    </button>
                                )}
                            </div>
                        </div>

                        <div>
                            <label className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] block mb-2">
                                E-Way Bill No
                            </label>
                            <input
                                type="text"
                                value={complianceForm.ewayBillNo}
                                onChange={(e) =>
                                    setComplianceForm((prev) => ({
                                        ...prev,
                                        ewayBillNo: e.target.value,
                                    }))
                                }
                                className="w-full bg-[var(--card-bg)] border border-[var(--card-border)] rounded-xl px-4 py-3 text-sm font-medium text-[var(--text-primary)] outline-none"
                                placeholder="Portal-generated EWB number"
                            />
                        </div>
                        <div>
                            <label className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] block mb-2">
                                E-Way Bill Date / Time
                            </label>
                            <input
                                type="datetime-local"
                                value={complianceForm.ewayBillDate}
                                onChange={(e) =>
                                    setComplianceForm((prev) => ({
                                        ...prev,
                                        ewayBillDate: e.target.value,
                                    }))
                                }
                                className="w-full bg-[var(--card-bg)] border border-[var(--card-border)] rounded-xl px-4 py-3 text-sm font-medium text-[var(--text-primary)] outline-none"
                            />
                        </div>
                        <div className="md:col-span-2">
                            <label className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] block mb-2">
                                E-Way Bill Valid Upto
                            </label>
                            <input
                                type="datetime-local"
                                value={complianceForm.ewayBillValidUpto}
                                onChange={(e) =>
                                    setComplianceForm((prev) => ({
                                        ...prev,
                                        ewayBillValidUpto: e.target.value,
                                    }))
                                }
                                className="w-full bg-[var(--card-bg)] border border-[var(--card-border)] rounded-xl px-4 py-3 text-sm font-medium text-[var(--text-primary)] outline-none"
                            />
                        </div>
                        <div className="md:col-span-2">
                            <label className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] block mb-2">
                                Notes
                            </label>
                            <textarea
                                value={complianceForm.notes}
                                onChange={(e) =>
                                    setComplianceForm((prev) => ({
                                        ...prev,
                                        notes: e.target.value,
                                    }))
                                }
                                className="w-full min-h-[92px] bg-[var(--card-bg)] border border-[var(--card-border)] rounded-xl px-4 py-3 text-sm font-medium text-[var(--text-primary)] outline-none"
                                placeholder="Optional portal reference notes, cancellation remarks, or manual compliance remarks."
                            />
                        </div>
                    </div>

                    <div className="mt-5 rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-[11px] text-teal-700">
                        If IRN or EWB is cancelled on the portal, update the status here to <b>Cancelled on Portal</b>. This lets the system stop treating that compliance reference as active.
                    </div>

                    <div className="mt-6 flex justify-end gap-3">
                        <button
                            type="button"
                            onClick={() => {
                                setShowComplianceModal(false);
                                setComplianceInvoice(null);
                            }}
                            className="px-6 py-2 text-sm font-bold text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
                            disabled={savingCompliance}
                        >
                            Close
                        </button>
                        <Button
                            variant="fresh"
                            onClick={submitComplianceUpdate}
                            disabled={savingCompliance}
                        >
                            {savingCompliance ? 'Saving...' : 'Save Compliance'}
                        </Button>
                    </div>
                </div>
            </PortalModal>

            <PortalModal isOpen={showInvoiceModal} onClose={() => setShowInvoiceModal(false)}>
                <div className="relative w-full md:my-auto p-4 sm:p-6">
                    <GlassCard variant="fresh" className="shadow-2xl border-none overflow-auto flex flex-col max-h-[90vh]">
                        <div className="px-6 py-4 border-b border-[var(--card-border)] flex justify-between items-center bg-[var(--card-bg)]">
                            <div>
                                <h2 className="font-bold text-lg text-[var(--text-primary)]">Document Details</h2>
                                <p className="text-[11px] text-[var(--text-muted)] font-mono tracking-wider uppercase">{selectedInvoice?.number}</p>
                            </div>
                            <button onClick={() => setShowInvoiceModal(false)} className="text-[var(--text-muted)] hover:text-danger transition-colors">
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
                                renderInvoiceCopies(selectedInvoice, shopDetails, {
                                    hideExtraCopiesOnScreen: true,
                                    keyPrefix: 'selected',
                                })}
                        </div>

                        <div className="px-6 py-4 bg-[var(--card-bg)] border-t border-[var(--card-border)] flex justify-end gap-3">
                            <button
                                onClick={() => setShowInvoiceModal(false)}
                                className="px-6 py-2 text-sm font-bold text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
                            >
                                Close
                            </button>
                            <Button
                                variant="cosmos"
                                className="px-8 shadow-lg shadow-teal-100"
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

            <PortalModal isOpen={showGstModal} onClose={() => setShowGstModal(false)}>
                <div className="relative w-full my-auto p-4 sm:p-6">
                    <GlassCard variant="fresh" className="shadow-2xl border-none overflow-hidden flex flex-col">
                        <div className="px-6 py-4 border-b border-[var(--card-border)] bg-[var(--card-bg)] flex justify-between items-center">
                            <h2 className="font-bold text-lg text-[var(--text-primary)]">GST Auditor Export</h2>
                            <button onClick={() => setShowGstModal(false)} className="text-[var(--text-muted)] hover:text-danger transition-colors">
                                <X size={20} />
                            </button>
                        </div>
                        <div className="p-6 space-y-5">
                            <div className="flex bg-[var(--card-bg)] p-1 rounded-lg border border-[var(--card-border)] shadow-sm">
                                <button
                                    onClick={() => setGstExportMode('monthly')}
                                    className={`flex-1 text-xs font-bold py-1.5 rounded-md transition-colors ${gstExportMode === 'monthly' ? 'bg-[var(--card-bg)] shadow-sm text-[var(--text-primary)] border border-[var(--card-border)]' : 'text-[var(--text-muted)] hover:text-[var(--text-muted)]'}`}
                                >
                                    Monthly
                                </button>
                                <button
                                    onClick={() => setGstExportMode('custom')}
                                    className={`flex-1 text-xs font-bold py-1.5 rounded-md transition-colors ${gstExportMode === 'custom' ? 'bg-[var(--card-bg)] shadow-sm text-[var(--text-primary)] border border-[var(--card-border)]' : 'text-[var(--text-muted)] hover:text-[var(--text-muted)]'}`}
                                >
                                    Custom Range
                                </button>
                            </div>

                            {gstExportMode === 'monthly' ? (
                                <div className="space-y-4">
                                    <div>
                                        <label className="block text-xs font-bold text-[var(--text-muted)] mb-1.5">Select Month</label>
                                        <select 
                                            className="w-full rounded-lg border border-[var(--card-border)] bg-[var(--card-bg)] py-2 px-3 text-sm font-medium outline-none transition focus:ring-2 focus:ring-primary text-[var(--text-primary)] shadow-sm"
                                            value={gstMonth}
                                            onChange={(e) => setGstMonth(parseInt(e.target.value))}
                                        >
                                            {Array.from({ length: 12 }).map((_, i) => (
                                                <option key={i + 1} value={i + 1}>{new Date(2000, i).toLocaleString('default', { month: 'long' })}</option>
                                            ))}
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-xs font-bold text-[var(--text-muted)] mb-1.5">Select Year</label>
                                        <select
                                            className="w-full rounded-lg border border-[var(--card-border)] bg-[var(--card-bg)] py-2 px-3 text-sm font-medium outline-none transition focus:ring-2 focus:ring-primary text-[var(--text-primary)] shadow-sm"
                                            value={gstYear}
                                            onChange={(e) => setGstYear(parseInt(e.target.value))}
                                        >
                                            {[0, 1, 2, 3].map((offset) => {
                                                const y = new Date().getFullYear() - offset;
                                                return <option key={y} value={y}>{y}</option>;
                                            })}
                                        </select>
                                    </div>
                                </div>
                            ) : (
                                <div className="space-y-4">
                                    <div>
                                        <label className="block text-xs font-bold text-[var(--text-muted)] mb-1.5">Start Date</label>
                                        <input 
                                            type="date"
                                            className="w-full rounded-lg border border-[var(--card-border)] bg-[var(--card-bg)] py-2 px-3 text-sm font-medium outline-none transition focus:ring-2 focus:ring-primary text-[var(--text-primary)] shadow-sm"
                                            value={gstStartDate}
                                            onChange={(e) => setGstStartDate(e.target.value)}
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-bold text-[var(--text-muted)] mb-1.5">End Date</label>
                                        <input 
                                            type="date"
                                            className="w-full rounded-lg border border-[var(--card-border)] bg-[var(--card-bg)] py-2 px-3 text-sm font-medium outline-none transition focus:ring-2 focus:ring-primary text-[var(--text-primary)] shadow-sm"
                                            value={gstEndDate}
                                            onChange={(e) => setGstEndDate(e.target.value)}
                                        />
                                    </div>
                                </div>
                            )}
                        </div>
                        <div className="px-6 py-4 bg-[var(--card-bg)] border-t border-[var(--card-border)] flex justify-end gap-3 flex-wrap">
                            <button
                                onClick={() => setShowGstModal(false)}
                                className="px-5 py-2 text-sm font-bold text-[var(--text-muted)] hover:bg-[var(--bg-hover)] rounded-xl transition-colors"
                                disabled={isExportingGst}
                            >
                                Cancel
                            </button>
                            <Button
                                variant="cosmos"
                                className="px-6 shadow-md shadow-[var(--primary)]/20 text-sm h-10"
                                leftIcon={<Download size={16} />}
                                onClick={handleGstExport}
                                disabled={isExportingGst}
                            >
                                {isExportingGst ? 'Exporting...' : 'Export to Excel'}
                            </Button>
                        </div>
                    </GlassCard>
                </div>
            </PortalModal>

            {/* Hidden container for bulk print rendering */}
            {bulkPrintInvoices.length > 0 && (
                <div className="hidden print:block print:w-full print:m-0 print:p-0 absolute top-0 left-0 -z-50 opacity-0 bg-[var(--card-bg)] min-h-screen pointer-events-none">
                    <div id={BILLING_BULK_PRINT_ROOT_ID} className="flex flex-col bg-[var(--card-bg)]">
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
                            <div key={bulkInv.id || idx} className="print-page-break print:w-full bg-[var(--card-bg)] mb-0 print:mb-0">
                                {renderInvoiceCopies(bulkInv, shopDetails, {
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
