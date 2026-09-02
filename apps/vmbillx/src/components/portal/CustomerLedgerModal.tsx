'use client';
import { useState, useEffect, useCallback, useMemo } from 'react';
import { GlassCard } from '@/components/ui/GlassCard';
import { Button } from '@/components/ui/Button';
import { Download, Printer } from 'lucide-react';
import { Skeleton } from '@/components/common/Skeleton';
import { printElementById } from '@/utils/print';
import { appNotify } from '@/lib/appDialog';

const CUSTOMER_LEDGER_PRINT_ROOT_ID = 'customer-ledger-print-root';

interface LedgerEntry {
    id: string;
    date: string;
    type: 'DEBIT' | 'CREDIT';
    refType: string;
    refId?: string;
    amount: string;
    description?: string;
}

interface LedgerSummary {
    totalDebit: number;
    totalCredit: number;
    balance: number;
}

interface Customer {
    id: string;
    name: string;
    phone?: string;
    totalCreditBalance?: number;
}

interface CustomerInvoice {
    id: string;
    number: string;
    date: string;
    status: string;
    paymentStatus: string;
    paymentMode: string;
    grandTotal: number;
    amountPaid: number;
    balanceDue: number;
}

interface InvoiceTotals {
    totalInvoiced: number;
    totalPaid: number;
    totalDue: number;
}

const isDueInvoice = (invoice: CustomerInvoice) => {
    const status = String(invoice.status || '').toUpperCase();
    if (['CANCELLED', 'QUOTATION', 'DRAFT', 'CREDIT_NOTE'].includes(status)) {
        return false;
    }
    return Number(invoice.balanceDue || 0) > 0;
};

const formatMoney = (amount: number) =>
    amount.toLocaleString('en-IN', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    });

const formatInvoiceStatus = (status: string) => {
    const normalized = String(status || '').trim().toUpperCase();
    if (normalized === 'PARTIAL') return 'Partially Paid';
    if (normalized === 'UNPAID') return 'Unpaid';
    if (normalized === 'PAID') return 'Paid';
    if (normalized === 'CANCELLED') return 'Cancelled';
    if (!normalized) return 'Not Set';
    return normalized
        .toLowerCase()
        .split('_')
        .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
        .join(' ');
};

const normalizeWhatsappPhone = (value?: string) => {
    const digits = String(value || '').replace(/\D/g, '');
    if (!digits) return '';
    if (digits.length === 10) return `91${digits}`;
    if (digits.startsWith('0') && digits.length === 11) return `91${digits.slice(1)}`;
    return digits;
};

export default function CustomerLedgerModal({ customer, onClose }: { customer: Customer, onClose: () => void }) {
    const [history, setHistory] = useState<LedgerEntry[]>([]);
    const [summary, setSummary] = useState<LedgerSummary | null>(null);
    const [invoices, setInvoices] = useState<CustomerInvoice[]>([]);
    const [invoiceTotals, setInvoiceTotals] = useState<InvoiceTotals>({ totalInvoiced: 0, totalPaid: 0, totalDue: 0 });
    const [selectedInvoiceIds, setSelectedInvoiceIds] = useState<string[]>([]);
    const [loading, setLoading] = useState(true);
    const [showAdvanceForm, setShowAdvanceForm] = useState(false);
    const [advanceData, setAdvanceData] = useState({ amount: '', paymentMode: 'Cash', description: '' });
    const [isSaving, setIsSaving] = useState(false);
    const [invoiceViewMode, setInvoiceViewMode] = useState<'DUE_ONLY' | 'ALL'>('DUE_ONLY');

    const API_URL = process.env.NEXT_PUBLIC_API_URL || '/api';
    const getToken = () => localStorage.getItem('token');

    const fetchHistory = useCallback(async () => {
        const token = getToken();
        const res = await fetch(`${API_URL}/ledger/${customer.id}`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });

        if (!res.ok) {
            throw new Error('Failed to fetch ledger history');
        }

        const data = await res.json();
        setHistory(data.entries || []);
        setSummary(data.summary || null);
    }, [API_URL, customer.id]);

    const fetchInvoices = useCallback(async () => {
        const token = getToken();
        let res = await fetch(`${API_URL}/customers/${customer.id}/invoices`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });

        if (!res.ok) {
            console.warn(`[DEBUG] Primary fetch on customers/:id/invoices failed with status ${res.status}. Attempting fallback to reports...`);
            res = await fetch(`${API_URL}/reports/customer-invoices/${customer.id}`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
        }

        if (!res.ok) {
            console.error('Failed to fetch customer invoices (fallback)', res.status, res.statusText);
            setInvoices([]);
            setInvoiceTotals({ totalInvoiced: 0, totalPaid: 0, totalDue: 0 });
            setSelectedInvoiceIds([]);
            return;
        }

        const data = await res.json();
        const invoiceList: CustomerInvoice[] = data.invoices || [];
        setInvoices(invoiceList);
        setInvoiceTotals(data.totals || { totalInvoiced: 0, totalPaid: 0, totalDue: 0 });
        const defaultDueIds = invoiceList.filter(isDueInvoice).map((invoice) => invoice.id);
        setSelectedInvoiceIds(defaultDueIds.length > 0 ? defaultDueIds : invoiceList.map((invoice) => invoice.id));
    }, [API_URL, customer.id]);

    const fetchAllData = useCallback(async () => {
        setLoading(true);
        try {
            await Promise.all([fetchHistory(), fetchInvoices()]);
        } catch (error) {
            console.error('Failed to fetch customer ledger data', error);
        } finally {
            setLoading(false);
        }
    }, [fetchHistory, fetchInvoices]);

    useEffect(() => {
        fetchAllData();
    }, [fetchAllData]);

    const dueInvoices = useMemo(
        () => invoices.filter(isDueInvoice),
        [invoices],
    );
    const visibleInvoices = useMemo(
        () => (invoiceViewMode === 'DUE_ONLY' ? dueInvoices : invoices),
        [invoiceViewMode, dueInvoices, invoices],
    );
    const visibleInvoiceIds = useMemo(
        () => new Set(visibleInvoices.map((invoice) => invoice.id)),
        [visibleInvoices],
    );
    const dueVisibleInvoices = useMemo(
        () => visibleInvoices.filter(isDueInvoice),
        [visibleInvoices],
    );
    const dueVisibleInvoiceIds = useMemo(
        () => dueVisibleInvoices.map((invoice) => invoice.id),
        [dueVisibleInvoices],
    );

    useEffect(() => {
        setSelectedInvoiceIds((prev) => {
            const next = prev.filter((id) => visibleInvoiceIds.has(id));
            return next.length === prev.length ? prev : next;
        });
    }, [visibleInvoiceIds]);

    const selectedInvoices = visibleInvoices.filter((invoice) => selectedInvoiceIds.includes(invoice.id));
    const selectedDueInvoices = selectedInvoices.filter(isDueInvoice);
    const selectedTotals = selectedInvoices.reduce((acc, invoice) => {
        acc.totalInvoiced += Number(invoice.grandTotal || 0);
        acc.totalPaid += Number(invoice.amountPaid || 0);
        acc.totalDue += Number(invoice.balanceDue || 0);
        return acc;
    }, { totalInvoiced: 0, totalPaid: 0, totalDue: 0 });

    const isAllVisibleSelected =
        visibleInvoices.length > 0 &&
        visibleInvoices.every((invoice) => selectedInvoiceIds.includes(invoice.id));
    const isAllDueVisibleSelected =
        dueVisibleInvoices.length > 0 &&
        dueVisibleInvoices.every((invoice) => selectedInvoiceIds.includes(invoice.id));
    const invoiceById = new Map(invoices.map((invoice) => [invoice.id, invoice]));
    const storedCreditBalance = Number(customer.totalCreditBalance || 0);
    const advanceBalance = summary && summary.balance < 0 ? Math.abs(summary.balance) : 0;

    // Total unapplied funds = Formally issued credits + Informal advances in ledger
    const unappliedCredits = storedCreditBalance + advanceBalance;
    const selectedDueTotal = selectedTotals.totalDue;
    const selectedNetCollectable = Math.max(0, selectedDueTotal - unappliedCredits);
    const customerDueTotal = dueInvoices.reduce(
        (sum, invoice) => sum + Number(invoice.balanceDue || 0),
        0,
    );
    const customerCreditsApplied = Math.min(customerDueTotal, unappliedCredits);
    const customerNetCollectable = Math.max(0, customerDueTotal - unappliedCredits);
    const customerCreditBalance = Math.max(0, unappliedCredits - customerCreditsApplied);

    const handleToggleInvoice = (invoiceId: string) => {
        setSelectedInvoiceIds((prev) => (
            prev.includes(invoiceId)
                ? prev.filter((id) => id !== invoiceId)
                : [...prev, invoiceId]
        ));
    };

    const handleSelectVisibleInvoices = () => {
        if (isAllVisibleSelected) {
            setSelectedInvoiceIds((prev) => prev.filter((id) => !visibleInvoiceIds.has(id)));
            return;
        }

        const visibleIds = visibleInvoices.map((invoice) => invoice.id);
        setSelectedInvoiceIds((prev) => {
            const next = new Set(prev);
            visibleIds.forEach((id) => next.add(id));
            return Array.from(next);
        });
    };

    const handleSelectDueInvoices = () => {
        if (dueVisibleInvoiceIds.length === 0) {
            setSelectedInvoiceIds([]);
            return;
        }
        if (isAllDueVisibleSelected) {
            const dueSet = new Set(dueVisibleInvoiceIds);
            setSelectedInvoiceIds((prev) => prev.filter((id) => !dueSet.has(id)));
            return;
        }
        setSelectedInvoiceIds(dueVisibleInvoiceIds);
    };

    const handleClearSelection = () => {
        setSelectedInvoiceIds([]);
    };

    const handleExportSelectedInvoices = () => {
        if (selectedInvoices.length === 0) {
            alert('Please select at least one invoice to export.');
            return;
        }

        const headers = ['Invoice No', 'Date', 'Status', 'Payment Status', 'Payment Mode', 'Invoice Amount', 'Paid Amount', 'Due Amount'];

        const escapeCsv = (value: string | number) => {
            const str = String(value ?? '');
            if (str.includes(',') || str.includes('"') || str.includes('\n')) {
                return `"${str.replace(/"/g, '""')}"`;
            }
            return str;
        };

        const rows = selectedInvoices.map((invoice) => [
            escapeCsv(invoice.number),
            escapeCsv(new Date(invoice.date).toLocaleDateString()),
            escapeCsv(invoice.status),
            escapeCsv(invoice.paymentStatus),
            escapeCsv(invoice.paymentMode || '-'),
            escapeCsv(invoice.grandTotal.toFixed(2)),
            escapeCsv(invoice.amountPaid.toFixed(2)),
            escapeCsv(invoice.balanceDue.toFixed(2))
        ]);

        rows.push([
            '',
            '',
            '',
            '',
            'TOTAL',
            escapeCsv(selectedTotals.totalInvoiced.toFixed(2)),
            escapeCsv(selectedTotals.totalPaid.toFixed(2)),
            escapeCsv(selectedTotals.totalDue.toFixed(2))
        ]);

        if (unappliedCredits > 0) {
            const exportCreditsApplied = Math.min(selectedTotals.totalDue, unappliedCredits);
            rows.push([
                '',
                '',
                '',
                '',
                'Selection Credits Applied',
                '',
                '',
                escapeCsv(exportCreditsApplied.toFixed(2))
            ]);

            rows.push([
                '',
                '',
                '',
                '',
                'Selection Net Collectable',
                '',
                '',
                escapeCsv(selectedNetCollectable.toFixed(2))
            ]);

            if (customerCreditBalance > 0) {
                rows.push([
                    '',
                    '',
                    '',
                    '',
                    'Customer Credit Balance (Carry Forward)',
                    '',
                    '',
                    escapeCsv(customerCreditBalance.toFixed(2))
                ]);
            }
        }

        const csvContent = [headers.join(','), ...rows.map((row) => row.join(','))].join('\n');
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `${customer.name.replace(/\s+/g, '_').toLowerCase()}_selected_invoices.csv`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    };

    const handleRecordAdvance = async () => {
        if (!advanceData.amount || parseFloat(advanceData.amount) <= 0) {
            alert('Please enter a valid amount');
            return;
        }

        setIsSaving(true);
        const token = getToken();
        try {
            const res = await fetch(`${API_URL}/ledger/advance`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({
                    customerId: customer.id,
                    amount: parseFloat(advanceData.amount),
                    paymentMode: advanceData.paymentMode,
                    description: advanceData.description
                })
            });

            if (res.ok) {
                alert('Advance payment recorded successfully');
                setShowAdvanceForm(false);
                setAdvanceData({ amount: '', paymentMode: 'Cash', description: '' });
                fetchAllData();
            } else {
                alert('Failed to record advance');
            }
        } catch (error) {
            console.error('Error recording advance', error);
            alert('An error occurred');
        } finally {
            setIsSaving(false);
        }
    };

    const handlePrintCustomerLedger = () => {
        const printed = printElementById(CUSTOMER_LEDGER_PRINT_ROOT_ID, {
            title: `Customer Ledger - ${customer.name}`,
        });
        if (!printed) {
            alert('Unable to generate print preview. Please retry.');
        }
    };

    const handleSendDueReminder = () => {
        const phone = normalizeWhatsappPhone(customer.phone);
        if (!phone) {
            appNotify('Customer phone number is missing or invalid.', 'error');
            return;
        }

        if (selectedDueInvoices.length === 0) {
            appNotify('Select at least one due invoice to send reminder.', 'info');
            return;
        }

        const totalDue = selectedDueInvoices.reduce(
            (sum, invoice) => sum + Number(invoice.balanceDue || 0),
            0,
        );
        const invoiceLines = selectedDueInvoices
            .slice(0, 6)
            .map((invoice) => `${invoice.number}: ₹${formatMoney(Number(invoice.balanceDue || 0))}`);
        const extraCount = Math.max(0, selectedDueInvoices.length - invoiceLines.length);
        const message = [
            `Dear ${customer.name},`,
            'This is a friendly payment reminder for the pending invoices:',
            ...invoiceLines,
            extraCount > 0 ? `+ ${extraCount} more invoice(s)` : '',
            `Total Due: ₹${formatMoney(totalDue)}`,
            'Please arrange payment at the earliest. Thank you.',
        ]
            .filter(Boolean)
            .join('\n');

        const url = `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
        const opened = window.open(url, '_blank', 'noopener,noreferrer');
        if (!opened) {
            appNotify('Unable to open WhatsApp. Please allow pop-ups and retry.', 'error');
            return;
        }
        appNotify('Opening WhatsApp reminder...', 'success');
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4 animate-fade-in">
            <div
                id={CUSTOMER_LEDGER_PRINT_ROOT_ID}
                className="w-full max-w-6xl max-h-[92vh] flex flex-col overflow-hidden shadow-2xl border border-gray-200 bg-white rounded-xl"
            >
                {/* Header */}
                <div className="p-4 border-b border-gray-200 bg-gray-50/50">
                    <div className="flex flex-col xl:flex-row xl:items-start xl:justify-between gap-4">
                        <div>
                            <div className="flex items-center gap-2">
                                <h2 className="text-[16px] font-semibold text-gray-900">Customer Statement &amp; Ledger: {customer.name}</h2>
                            </div>
                            <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px]">
                                <span className="px-2 py-0.5 rounded-md bg-white border border-gray-200 text-gray-600 font-medium">
                                    {customer.phone || 'No phone'}
                                </span>
                                <span className="px-2 py-0.5 rounded-md bg-white border border-gray-200 text-gray-600 font-medium">
                                    Total Invoices: {invoices.length}
                                </span>
                                <span className="px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-amber-700 font-medium">
                                    Due Invoices: {dueInvoices.length}
                                </span>
                                {unappliedCredits > 0 && (
                                    <span className="px-2 py-0.5 rounded-md bg-blue-50 border border-blue-200 text-blue-700 font-medium">
                                        Usable Credits: ₹{unappliedCredits.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                    </span>
                                )}
                            </div>
                        </div>

                        <div className="flex flex-wrap gap-1.5 items-center justify-start xl:justify-end text-[12px]">
                            <div className="inline-flex rounded-md border border-gray-200 overflow-hidden bg-gray-100 p-0.5">
                                <button
                                    type="button"
                                    onClick={() => setInvoiceViewMode('DUE_ONLY')}
                                    className={`px-2.5 py-1 text-[11px] font-medium rounded transition-colors ${invoiceViewMode === 'DUE_ONLY'
                                        ? 'bg-white text-blue-700 shadow-xs font-semibold'
                                        : 'text-gray-600 hover:text-gray-900'
                                        }`}
                                >
                                    Due Only
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setInvoiceViewMode('ALL')}
                                    className={`px-2.5 py-1 text-[11px] font-medium rounded transition-colors ${invoiceViewMode === 'ALL'
                                        ? 'bg-white text-blue-700 shadow-xs font-semibold'
                                        : 'text-gray-600 hover:text-gray-900'
                                        }`}
                                >
                                    All Invoices
                                </button>
                            </div>
                            <Button
                                variant="outline"
                                size="sm"
                                className="h-7 text-[11px] px-2 border-gray-200"
                                onClick={handleSelectDueInvoices}
                                disabled={dueVisibleInvoices.length === 0}
                                title={dueVisibleInvoices.length === 0 ? 'No due invoices in current view' : 'Select only due invoices in current view'}
                            >
                                {isAllDueVisibleSelected ? 'Clear Due' : 'Select Due'}
                            </Button>
                            <Button variant="outline" size="sm" className="h-7 text-[11px] px-2 border-gray-200" onClick={handleSelectVisibleInvoices}>
                                {isAllVisibleSelected ? 'Clear View' : 'Select All'}
                            </Button>
                            <Button
                                variant="outline"
                                size="sm"
                                className="h-7 text-[11px] px-2 border-gray-200"
                                onClick={handlePrintCustomerLedger}
                                leftIcon={<Printer size={12} />}
                            >
                                Print
                            </Button>
                            <Button
                                variant="outline"
                                size="sm"
                                className="h-7 text-[11px] px-2 border-gray-200"
                                onClick={handleExportSelectedInvoices}
                                leftIcon={<Download size={12} />}
                                disabled={selectedInvoices.length === 0}
                            >
                                CSV ({selectedInvoices.length})
                            </Button>
                            <Button
                                variant="fresh"
                                size="sm"
                                className="h-7 text-[11px] px-2 !bg-emerald-600 hover:!bg-emerald-700 text-white"
                                onClick={handleSendDueReminder}
                                disabled={selectedDueInvoices.length === 0}
                            >
                                WhatsApp Reminder
                            </Button>
                            <Button
                                variant="fresh"
                                size="sm"
                                className="h-7 text-[11px] px-2 !bg-blue-600 hover:!bg-blue-700 text-white"
                                onClick={() => setShowAdvanceForm(true)}
                            >
                                + Record Advance
                            </Button>
                            <button
                                onClick={onClose}
                                className="text-gray-400 hover:text-gray-700 w-7 h-7 flex items-center justify-center rounded-md hover:bg-gray-100 transition-colors ml-1"
                                aria-label="Close"
                            >
                                ✕
                            </button>
                        </div>
                    </div>
                </div>

                {/* KPI Metrics */}
                <div className="p-3 border-b border-gray-200 bg-white">
                    <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-7 gap-2">
                        <div className="rounded-lg border border-gray-200 bg-gray-50/50 p-2.5">
                            <div className="text-[10px] font-semibold uppercase text-gray-500">Invoices</div>
                            <div className="mt-0.5 text-[15px] font-semibold text-gray-900 tabular-nums">{visibleInvoices.length}</div>
                        </div>
                        <div className="rounded-lg border border-gray-200 bg-gray-50/50 p-2.5">
                            <div className="text-[10px] font-semibold uppercase text-gray-500">Selected</div>
                            <div className="mt-0.5 text-[15px] font-semibold text-gray-900 tabular-nums">{selectedInvoices.length}</div>
                        </div>
                        <div className="rounded-lg border border-rose-200 bg-rose-50/50 p-2.5">
                            <div className="text-[10px] font-semibold uppercase text-rose-700">Total Customer Due</div>
                            <div className="mt-0.5 text-[15px] font-semibold text-rose-700 tabular-nums">₹{customerDueTotal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
                        </div>
                        <div className="rounded-lg border border-amber-200 bg-amber-50/50 p-2.5">
                            <div className="text-[10px] font-semibold uppercase text-amber-700">Selected Due</div>
                            <div className="mt-0.5 text-[15px] font-semibold text-amber-700 tabular-nums">₹{selectedDueTotal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
                        </div>
                        <div className="rounded-lg border border-blue-200 bg-blue-50/50 p-2.5">
                            <div className="text-[10px] font-semibold uppercase text-blue-700">Usable Credits</div>
                            <div className="mt-0.5 text-[15px] font-semibold text-blue-700 tabular-nums">₹{unappliedCredits.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
                        </div>
                        <div className="rounded-lg border border-emerald-200 bg-emerald-50/50 p-2.5">
                            <div className="text-[10px] font-semibold uppercase text-emerald-700">Net Collectable</div>
                            <div className="mt-0.5 text-[15px] font-semibold text-emerald-700 tabular-nums">₹{customerNetCollectable.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
                        </div>
                        <div className="rounded-lg border border-purple-200 bg-purple-50/50 p-2.5">
                            <div className="text-[10px] font-semibold uppercase text-purple-700">Credit Balance</div>
                            <div className="mt-0.5 text-[15px] font-semibold text-purple-700 tabular-nums">₹{customerCreditBalance.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
                        </div>
                    </div>
                </div>

                {showAdvanceForm && (
                    <div className="p-4 border-b border-blue-200 bg-blue-50/40 animate-slide-down">
                        <div className="flex justify-between items-center mb-2">
                            <h3 className="font-semibold text-[13px] text-gray-900">Record Advance Payment</h3>
                            <button onClick={() => setShowAdvanceForm(false)} className="text-[11px] text-gray-500 hover:text-gray-800">Cancel</button>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
                            <div>
                                <label className="block text-[11px] font-medium text-gray-600 mb-1">Amount (₹) *</label>
                                <input
                                    type="number"
                                    className="w-full bg-white border border-gray-300 rounded-md px-3 h-8 text-[12px] outline-none focus:border-blue-500 text-gray-900"
                                    value={advanceData.amount}
                                    onChange={e => setAdvanceData({ ...advanceData, amount: e.target.value })}
                                />
                            </div>
                            <div>
                                <label className="block text-[11px] font-medium text-gray-600 mb-1">Payment Mode</label>
                                <select
                                    className="w-full bg-white border border-gray-300 rounded-md px-2.5 h-8 text-[12px] outline-none focus:border-blue-500 text-gray-900"
                                    value={advanceData.paymentMode}
                                    onChange={e => setAdvanceData({ ...advanceData, paymentMode: e.target.value })}
                                >
                                    <option>Cash</option>
                                    <option>UPI</option>
                                    <option>Card</option>
                                    <option>Bank Transfer</option>
                                </select>
                            </div>
                            <div>
                                <label className="block text-[11px] font-medium text-gray-600 mb-1">Notes (Optional)</label>
                                <input
                                    className="w-full bg-white border border-gray-300 rounded-md px-3 h-8 text-[12px] outline-none focus:border-blue-500 text-gray-900"
                                    value={advanceData.description}
                                    onChange={e => setAdvanceData({ ...advanceData, description: e.target.value })}
                                    placeholder="Ex: Advance on order"
                                />
                            </div>
                            <Button
                                variant="fresh"
                                size="sm"
                                className="h-8 !bg-blue-600 hover:!bg-blue-700 text-white text-[12px]"
                                onClick={handleRecordAdvance}
                                disabled={isSaving}
                            >
                                {isSaving ? 'Recording...' : 'Save Advance'}
                            </Button>
                        </div>
                    </div>
                )}

                {/* Dual Column Workspace */}
                <div className="flex-1 grid grid-cols-1 lg:grid-cols-2 min-h-0 divide-y lg:divide-y-0 lg:divide-x divide-gray-200">
                    {/* Left: Invoices */}
                    <div className="min-h-0 flex flex-col">
                        <div className="px-4 py-2 border-b border-gray-200 bg-gray-50/80 text-[11px] font-semibold uppercase tracking-wider text-gray-500 flex justify-between items-center">
                            <span>{invoiceViewMode === 'DUE_ONLY' ? 'Due Invoices' : 'All Invoices'} ({visibleInvoices.length})</span>
                            <span className="text-amber-700">
                                Selected Due: ₹{selectedDueTotal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </span>
                        </div>
                        <div className="flex-1 overflow-auto">
                            {loading ? (
                                <div className="p-4 space-y-2">
                                    <Skeleton className="h-8 w-full" />
                                    <Skeleton className="h-8 w-full" />
                                    <Skeleton className="h-8 w-full" />
                                </div>
                            ) : visibleInvoices.length === 0 ? (
                                <div className="p-8 text-center text-[12px] text-gray-500">
                                    {invoiceViewMode === 'DUE_ONLY'
                                        ? 'No due invoices for this customer.'
                                        : 'No invoices found for this customer.'}
                                </div>
                            ) : (
                                <table className="w-full text-left border-collapse">
                                    <thead className="sticky top-0 bg-gray-50 border-b border-gray-200 z-10 text-[10px] font-semibold uppercase text-gray-500">
                                        <tr>
                                            <th className="p-2.5 w-8 text-center">
                                                <input
                                                    type="checkbox"
                                                    checked={isAllVisibleSelected}
                                                    onChange={handleSelectVisibleInvoices}
                                                    className="w-3.5 h-3.5 accent-blue-600 rounded cursor-pointer"
                                                />
                                            </th>
                                            <th className="p-2.5">Invoice #</th>
                                            <th className="p-2.5">Status</th>
                                            <th className="p-2.5 text-right">Total</th>
                                            <th className="p-2.5 text-right">Paid</th>
                                            <th className="p-2.5 text-right">Balance Due</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-100 text-[12px] text-gray-700">
                                        {visibleInvoices.map((invoice) => {
                                            const checked = selectedInvoiceIds.includes(invoice.id);
                                            const invoiceStatus = String(invoice.status || '').toUpperCase();
                                            const statusBadgeClass =
                                                invoiceStatus === 'PAID'
                                                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                                    : invoiceStatus === 'PARTIAL' || invoiceStatus === 'UNPAID'
                                                        ? 'bg-amber-50 text-amber-700 border border-amber-200'
                                                        : invoiceStatus === 'CANCELLED'
                                                            ? 'bg-rose-50 text-rose-700 border border-rose-200'
                                                            : 'bg-gray-100 text-gray-700';
                                            return (
                                                <tr key={invoice.id} className={`h-9 ${checked ? 'bg-blue-50/50' : 'hover:bg-gray-50/80'} transition-colors`}>
                                                    <td className="p-2.5 text-center">
                                                        <input
                                                            type="checkbox"
                                                            checked={checked}
                                                            onChange={() => handleToggleInvoice(invoice.id)}
                                                            className="w-3.5 h-3.5 accent-blue-600 rounded cursor-pointer"
                                                        />
                                                    </td>
                                                    <td className="p-2.5">
                                                        <div className="font-medium text-gray-900">{invoice.number}</div>
                                                        <div className="text-[10px] text-gray-400">
                                                            {new Date(invoice.date).toLocaleDateString()}
                                                        </div>
                                                    </td>
                                                    <td className="p-2.5">
                                                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${statusBadgeClass}`}>
                                                            {formatInvoiceStatus(invoiceStatus)}
                                                        </span>
                                                    </td>
                                                    <td className="p-2.5 text-right tabular-nums">₹{invoice.grandTotal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                                                    <td className="p-2.5 text-right font-medium text-emerald-700 tabular-nums">₹{invoice.amountPaid.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                                                    <td className="p-2.5 text-right font-semibold text-rose-600 tabular-nums">₹{invoice.balanceDue.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            )}
                        </div>
                    </div>

                    {/* Right: Ledger */}
                    <div className="min-h-0 flex flex-col bg-white">
                        <div className="px-4 py-2 border-b border-gray-200 bg-gray-50/80 text-[11px] font-semibold uppercase tracking-wider text-gray-500">
                            Ledger Movement History
                        </div>
                        <div className="flex-1 overflow-auto min-h-0">
                            {loading ? (
                                <div className="p-4 space-y-2">
                                    <Skeleton className="h-8 w-full" />
                                    <Skeleton className="h-8 w-full" />
                                    <Skeleton className="h-8 w-full" />
                                </div>
                            ) : history.length === 0 ? (
                                <div className="p-8 text-center text-[12px] text-gray-500">No ledger transactions found for this customer.</div>
                            ) : (
                                <table className="w-full text-left border-collapse">
                                    <thead className="sticky top-0 bg-gray-50 border-b border-gray-200 z-10 text-[10px] font-semibold uppercase text-gray-500">
                                        <tr>
                                            <th className="p-2.5">Date</th>
                                            <th className="p-2.5">Description</th>
                                            <th className="p-2.5 text-right">Debit (+)</th>
                                            <th className="p-2.5 text-right">Credit (-)</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-100 text-[12px] text-gray-700">
                                        {history.map((entry) => (
                                            <tr key={entry.id} className="h-9 hover:bg-gray-50/80 transition-colors">
                                                <td className="p-2.5 text-gray-600 text-[11px]">
                                                    {new Date(entry.date).toLocaleDateString()}
                                                </td>
                                                <td className="p-2.5">
                                                    <div className="font-medium text-gray-900">{entry.description || entry.refType}</div>
                                                    <div className="text-[10px] text-gray-400 font-mono">{entry.refType} {entry.refId ? `#${entry.refId.slice(-6).toUpperCase()}` : ''}</div>
                                                </td>
                                                <td className="p-2.5 text-right font-medium text-rose-600 tabular-nums">
                                                    {entry.type === 'DEBIT' ? (
                                                        `₹${parseFloat(entry.amount).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                                                    ) : '-'}
                                                </td>
                                                <td className="p-2.5 text-right font-medium text-emerald-600 tabular-nums">
                                                    {entry.type === 'CREDIT' ? (
                                                        `₹${parseFloat(entry.amount).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                                                    ) : '-'}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            )}
                        </div>
                    </div>
                </div>

                {/* Footer */}
                {summary && (
                    <div className="px-5 py-2.5 bg-gray-50 border-t border-gray-200 flex items-center justify-between text-[12px] text-gray-600">
                        <span>
                            Ledger Debits: <strong className="text-gray-900">₹{summary.totalDebit.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong> | Ledger Credits: <strong className="text-gray-900">₹{summary.totalCredit.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong>
                        </span>
                        <span className={`font-semibold ${summary.balance > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                            {summary.balance > 0 ? 'Net Outstanding Due' : 'Customer Advance Balance'}: ₹{Math.abs(summary.balance).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </span>
                    </div>
                )}

                <div className="p-3 bg-white border-t border-gray-200 flex justify-end">
                    <Button variant="outline" size="sm" onClick={onClose} className="h-8 text-[12px]">
                        Close Window
                    </Button>
                </div>
            </div>
        </div>
    );
}
