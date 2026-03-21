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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-fade-in">
            <GlassCard
                id={CUSTOMER_LEDGER_PRINT_ROOT_ID}
                variant="fresh"
                className="w-full max-w-6xl max-h-[92vh] flex flex-col overflow-hidden shadow-2xl border-[var(--card-border)]"
            >
                <div className="p-5 border-b border-[var(--card-border)] bg-[var(--bg-secondary)]">
                    <div className="flex flex-col xl:flex-row xl:items-start xl:justify-between gap-4">
                        <div>
                            <h2 className="text-2xl font-black text-[var(--text-primary)]">Customer Ledger: {customer.name}</h2>
                            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                                <span className="px-2 py-1 rounded-full bg-[var(--card-bg)] border border-[var(--card-border)] text-[var(--text-secondary)]">
                                    {customer.phone || 'No phone provided'}
                                </span>
                                <span className="px-2 py-1 rounded-full bg-[var(--card-bg)] border border-[var(--card-border)] text-[var(--text-secondary)]">
                                    Total Invoices: {invoices.length}
                                </span>
                                <span className="px-2 py-1 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-700">
                                    Due Invoices: {dueInvoices.length}
                                </span>
                                {unappliedCredits > 0 && (
                                    <span className="px-2 py-1 rounded-full" style={{ background: 'var(--dashboard-accent-soft)', border: '1px solid var(--dashboard-accent-border)', color: 'var(--dashboard-accent)' }}>
                                        Usable Credits: ₹{unappliedCredits.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                    </span>
                                )}
                            </div>
                        </div>

                        <div className="flex flex-wrap gap-2 justify-start xl:justify-end">
                            <div className="inline-flex rounded-lg border border-[var(--card-border)] overflow-hidden">
                                <button
                                    type="button"
                                    onClick={() => setInvoiceViewMode('DUE_ONLY')}
                                    className={`px-3 py-2 text-xs font-bold transition-colors ${invoiceViewMode === 'DUE_ONLY'
                                        ? 'bg-[var(--primary)] text-white'
                                        : 'bg-[var(--card-bg)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                                        }`}
                                >
                                    Due Only
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setInvoiceViewMode('ALL')}
                                    className={`px-3 py-2 text-xs font-bold transition-colors ${invoiceViewMode === 'ALL'
                                        ? 'bg-[var(--primary)] text-white'
                                        : 'bg-[var(--card-bg)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                                        }`}
                                >
                                    All Invoices
                                </button>
                            </div>
                            <Button
                                variant="ghost"
                                className="text-xs"
                                onClick={handleSelectDueInvoices}
                                disabled={dueVisibleInvoices.length === 0}
                                title={dueVisibleInvoices.length === 0 ? 'No due invoices in current view' : 'Select only due invoices in current view'}
                            >
                                {isAllDueVisibleSelected ? 'Clear Due Selection' : 'Select Due In View'}
                            </Button>
                            <Button variant="ghost" className="text-xs" onClick={handleSelectVisibleInvoices}>
                                {isAllVisibleSelected ? 'Clear View Selection' : 'Select All In View'}
                            </Button>
                            <Button variant="ghost" className="text-xs" onClick={handleClearSelection}>
                                Clear
                            </Button>
                            <Button
                                variant="ghost"
                                className="text-xs"
                                onClick={handlePrintCustomerLedger}
                                leftIcon={<Printer size={14} />}
                            >
                                Print
                            </Button>
                            <Button
                                variant="primary"
                                className="text-xs bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white"
                                onClick={handleExportSelectedInvoices}
                                leftIcon={<Download size={14} />}
                                disabled={selectedInvoices.length === 0}
                            >
                                Download ({selectedInvoices.length})
                            </Button>
                            <Button
                                variant="fresh"
                                className="text-xs"
                                onClick={handleSendDueReminder}
                                disabled={selectedDueInvoices.length === 0}
                            >
                                Send Due Reminder
                            </Button>
                            <Button
                                variant="fresh"
                                className="text-xs bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white"
                                onClick={() => setShowAdvanceForm(true)}
                            >
                                Record Advance
                            </Button>
                            <button
                                onClick={onClose}
                                className="text-[var(--text-muted)] hover:text-red-500 w-8 h-8 flex items-center justify-center rounded-full hover:bg-red-500/10 transition-colors"
                                aria-label="Close"
                            >
                                ✕
                            </button>
                        </div>
                    </div>
                </div>

                <div className="p-5 border-b border-[var(--card-border)] bg-[var(--card-bg)]">
                    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-7 gap-3">
                        <div className="rounded-lg border border-[var(--card-border)] bg-[var(--bg-secondary)] p-3">
                            <div className="text-[10px] font-bold uppercase text-[var(--text-muted)]">Visible Invoices</div>
                            <div className="mt-1 text-xl font-black text-[var(--text-primary)]">{visibleInvoices.length}</div>
                        </div>
                        <div className="rounded-lg border border-[var(--card-border)] bg-[var(--bg-secondary)] p-3">
                            <div className="text-[10px] font-bold uppercase text-[var(--text-muted)]">Selected</div>
                            <div className="mt-1 text-xl font-black text-[var(--text-primary)]">{selectedInvoices.length}</div>
                        </div>
                        <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3">
                            <div className="text-[10px] font-bold uppercase text-rose-700">Customer Due</div>
                            <div className="mt-1 text-xl font-black text-rose-700">₹{customerDueTotal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
                        </div>
                        <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3">
                            <div className="text-[10px] font-bold uppercase text-amber-700">Selected Due</div>
                            <div className="mt-1 text-xl font-black text-amber-700">₹{selectedDueTotal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
                        </div>
                        <div className="rounded-lg border p-3" style={{ borderColor: 'var(--dashboard-accent-border)', background: 'var(--dashboard-accent-soft)' }}>
                            <div className="text-[10px] font-bold uppercase text-[var(--text-secondary)]">Customer Usable Credits</div>
                            <div className="mt-1 text-xl font-black text-[var(--text-primary)]">₹{unappliedCredits.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
                        </div>
                        <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3">
                            <div className="text-[10px] font-bold uppercase text-emerald-700">Customer Net Collectable</div>
                            <div className="mt-1 text-xl font-black text-emerald-700">₹{customerNetCollectable.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
                        </div>
                        <div className="rounded-lg border p-3" style={{ borderColor: 'var(--dashboard-accent-border)', background: 'var(--dashboard-accent-soft)' }}>
                            <div className="text-[10px] font-bold uppercase text-[var(--text-secondary)]">Customer Credit Balance</div>
                            <div className="mt-1 text-xl font-black text-[var(--text-primary)]">₹{customerCreditBalance.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
                        </div>
                    </div>
                    <div className="mt-3 text-xs text-[var(--text-secondary)]">
                        Selection buttons only affect checkbox selection for Download/Reminder. Customer Due, Credits, Net Collectable and Credit Balance are fixed customer totals.
                    </div>
                </div>

                {showAdvanceForm && (
                    <div className="p-6 border-b animate-slide-down" style={{ background: 'var(--dashboard-accent-soft)', borderColor: 'var(--dashboard-accent-border)' }}>
                        <div className="flex justify-between items-center mb-4">
                            <h3 className="font-bold text-[var(--text-primary)]">Record Advance Payment</h3>
                            <button onClick={() => setShowAdvanceForm(false)} className="text-[var(--text-secondary)] hover:opacity-80">Cancel</button>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
                            <div>
                                <label className="block text-[10px] font-bold text-[var(--text-secondary)] uppercase mb-1">Amount *</label>
                                <input
                                    type="number"
                                    className="w-full bg-[var(--input-bg)] border border-[var(--dashboard-accent-border)] rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-[var(--primary)] text-[var(--text-primary)]"
                                    value={advanceData.amount}
                                    onChange={e => setAdvanceData({ ...advanceData, amount: e.target.value })}
                                />
                            </div>
                            <div>
                                <label className="block text-[10px] font-bold text-[var(--text-secondary)] uppercase mb-1">Payment Mode</label>
                                <select
                                    className="w-full bg-[var(--input-bg)] border border-[var(--dashboard-accent-border)] rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-[var(--primary)] text-[var(--text-primary)]"
                                    value={advanceData.paymentMode}
                                    onChange={e => setAdvanceData({ ...advanceData, paymentMode: e.target.value })}
                                >
                                    <option>Cash</option>
                                    <option>UPI</option>
                                    <option>Card</option>
                                    <option>Bank Transfer</option>
                                </select>
                            </div>
                            <div className="md:col-span-1">
                                <label className="block text-[10px] font-bold text-[var(--text-secondary)] uppercase mb-1">Notes (Optional)</label>
                                <input
                                    className="w-full bg-[var(--input-bg)] border border-[var(--dashboard-accent-border)] rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-[var(--primary)] text-[var(--text-primary)]"
                                    value={advanceData.description}
                                    onChange={e => setAdvanceData({ ...advanceData, description: e.target.value })}
                                    placeholder="e.g. Festival advance"
                                />
                            </div>
                            <Button
                                variant="fresh"
                                className="bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white"
                                onClick={handleRecordAdvance}
                                disabled={isSaving}
                            >
                                {isSaving ? 'Recording...' : 'Save Payment'}
                            </Button>
                        </div>
                    </div>
                )}

                <div className="flex-1 grid grid-cols-1 lg:grid-cols-2 min-h-0">
                    <div className="border-r border-[var(--card-border)] min-h-0 flex flex-col">
                        <div className="px-4 py-3 border-b border-[var(--card-border)] bg-[var(--bg-secondary)] text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)] flex justify-between items-center">
                            <span>{invoiceViewMode === 'DUE_ONLY' ? 'Due Invoices' : 'All Invoices'} ({visibleInvoices.length})</span>
                            <span>
                                Selected Due: ₹{selectedDueTotal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </span>
                        </div>
                        <div className="flex-1 overflow-auto">
                            {loading ? (
                                <div className="p-4 space-y-3">
                                    <Skeleton className="h-10 w-full" />
                                    <Skeleton className="h-10 w-full" />
                                    <Skeleton className="h-10 w-full" />
                                    <Skeleton className="h-10 w-full" />
                                </div>
                            ) : visibleInvoices.length === 0 ? (
                                <div className="p-8 text-center text-[var(--text-muted)]">
                                    {invoiceViewMode === 'DUE_ONLY'
                                        ? 'No due invoices for this customer.'
                                        : 'No invoices found for this customer.'}
                                </div>
                            ) : (
                                <table className="w-full border-collapse">
                                    <thead className="sticky top-0 bg-[var(--card-bg)] border-b border-[var(--card-border)] z-10">
                                        <tr>
                                            <th className="text-left p-3 w-10">
                                                <input
                                                    type="checkbox"
                                                    checked={isAllVisibleSelected}
                                                    onChange={handleSelectVisibleInvoices}
                                                    className="rounded border-[var(--card-border)] text-emerald-600 focus:ring-emerald-500"
                                                />
                                            </th>
                                            <th className="text-left p-3 text-[10px] font-bold text-[var(--text-secondary)] uppercase tracking-widest">Invoice</th>
                                            <th className="text-left p-3 text-[10px] font-bold text-[var(--text-secondary)] uppercase tracking-widest">Status</th>
                                            <th className="text-right p-3 text-[10px] font-bold text-[var(--text-secondary)] uppercase tracking-widest">Amount</th>
                                            <th className="text-right p-3 text-[10px] font-bold text-[var(--text-secondary)] uppercase tracking-widest">Paid</th>
                                            <th className="text-right p-3 text-[10px] font-bold text-[var(--text-secondary)] uppercase tracking-widest">Balance Due</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-[var(--card-border)]">
                                        {visibleInvoices.map((invoice) => {
                                            const checked = selectedInvoiceIds.includes(invoice.id);
                                            const invoiceStatus = String(invoice.status || '').toUpperCase();
                                            const paidToCredit = invoiceStatus === 'CANCELLED' && Number(invoice.amountPaid || 0) > 0;
                                            const statusBadgeClass =
                                                invoiceStatus === 'PAID'
                                                    ? 'bg-emerald-100 text-emerald-700'
                                                    : invoiceStatus === 'PARTIAL' || invoiceStatus === 'UNPAID'
                                                        ? 'bg-amber-100 text-amber-700'
                                                        : invoiceStatus === 'CANCELLED'
                                                            ? 'bg-rose-100 text-rose-700'
                                                            : 'bg-slate-100 text-slate-700';
                                            return (
                                                <tr key={invoice.id} className={`${checked ? 'bg-emerald-500/15' : 'hover:bg-[var(--bg-secondary)]/60'} transition-colors`}>
                                                    <td className="p-3">
                                                        <input
                                                            type="checkbox"
                                                            checked={checked}
                                                            onChange={() => handleToggleInvoice(invoice.id)}
                                                            className="rounded border-[var(--card-border)] text-emerald-600 focus:ring-emerald-500"
                                                        />
                                                    </td>
                                                    <td className="p-3">
                                                        <div className="text-sm font-bold text-[var(--text-primary)]">{invoice.number}</div>
                                                        <div className="text-[10px] text-[var(--text-secondary)]">
                                                            {new Date(invoice.date).toLocaleDateString()} • {invoice.paymentMode || 'Not Set'}
                                                        </div>
                                                    </td>
                                                    <td className="p-3">
                                                        <div className="flex flex-col items-start gap-1">
                                                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${statusBadgeClass}`}>
                                                                {formatInvoiceStatus(invoiceStatus)}
                                                            </span>
                                                            {paidToCredit && (
                                                                <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-700 text-[9px] font-bold uppercase tracking-wide">
                                                                    Paid to Credit
                                                                </span>
                                                            )}
                                                        </div>
                                                    </td>
                                                    <td className="p-3 text-right text-sm font-bold text-[var(--text-primary)]">₹{invoice.grandTotal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                                                    <td className="p-3 text-right text-sm font-bold text-emerald-700">₹{invoice.amountPaid.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                                                    <td className="p-3 text-right text-sm font-bold text-amber-700">₹{invoice.balanceDue.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            )}
                        </div>
                    </div>

                    <div className="min-h-0 flex flex-col bg-[var(--card-bg)]">
                        <div className="px-4 py-3 border-b border-[var(--card-border)] bg-[var(--bg-secondary)] text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                            Ledger Transactions
                        </div>
                        <div className="flex-1 overflow-auto min-h-0">
                            {loading ? (
                                <div className="p-4 space-y-3">
                                    <Skeleton className="h-10 w-full" />
                                    <Skeleton className="h-10 w-full" />
                                    <Skeleton className="h-10 w-full" />
                                    <Skeleton className="h-10 w-full" />
                                </div>
                            ) : history.length === 0 ? (
                                <div className="p-8 text-center text-[var(--text-muted)]">No transactions found for this customer.</div>
                            ) : (
                                <table className="w-full border-collapse">
                                    <thead className="sticky top-0 bg-[var(--card-bg)] border-b border-[var(--card-border)] z-10">
                                        <tr>
                                            <th className="text-left p-3 text-[10px] font-bold text-[var(--text-secondary)] uppercase tracking-widest">Date</th>
                                            <th className="text-left p-3 text-[10px] font-bold text-[var(--text-secondary)] uppercase tracking-widest">Description</th>
                                            <th className="text-right p-3 text-[10px] font-bold text-[var(--text-secondary)] uppercase tracking-widest">Debit (+)</th>
                                            <th className="text-right p-3 text-[10px] font-bold text-[var(--text-secondary)] uppercase tracking-widest">Credit (-)</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-[var(--card-border)]">
                                        {history.map((entry) => (
                                            <tr key={entry.id} className="hover:bg-[var(--bg-secondary)]/60 transition-colors">
                                                <td className="p-3 text-sm text-[var(--text-secondary)] font-medium">
                                                    {new Date(entry.date).toLocaleDateString()}
                                                    <div className="text-[10px] text-[var(--text-muted)] font-normal">{new Date(entry.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>
                                                </td>
                                                <td className="p-3">
                                                    <div className="text-sm font-bold text-[var(--text-primary)]">{entry.description || entry.refType}</div>
                                                    <div className="text-[10px] text-[var(--text-muted)] font-mono">{entry.refType} {entry.refId ? `#${entry.refId.slice(-6).toUpperCase()}` : ''}</div>
                                                </td>
                                                <td className="p-3 text-right">
                                                    {entry.type === 'DEBIT' ? (
                                                        <span className="text-sm font-bold text-red-600">₹{parseFloat(entry.amount).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                                                    ) : '-'}
                                                </td>
                                                <td className="p-3 text-right">
                                                    {entry.type === 'CREDIT' ? (
                                                        <span className="text-sm font-bold text-emerald-600">₹{parseFloat(entry.amount).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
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

                {summary && (
                    <div className="px-6 py-3 bg-[var(--bg-secondary)] border-t border-[var(--card-border)] flex items-center justify-between text-xs font-medium text-[var(--text-secondary)]">
                        <span>
                            Ledger Debits: ₹{summary.totalDebit.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} | Ledger Credits: ₹{summary.totalCredit.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </span>
                        <span className={summary.balance > 0 ? 'text-amber-700' : 'text-[var(--primary)]'}>
                            {summary.balance > 0 ? 'Outstanding' : 'Advance'}: ₹{Math.abs(summary.balance).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </span>
                    </div>
                )}

                <div className="p-4 bg-[var(--bg-secondary)] border-t border-[var(--card-border)] flex justify-end">
                    <Button variant="fresh" onClick={onClose}>Close Window</Button>
                </div>
            </GlassCard>
        </div>
    );
}
