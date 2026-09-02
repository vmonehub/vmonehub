'use client';
import { Button } from '@/components/ui/Button';
import { useSuppliers } from '@/context/SupplierContext';
import { usePurchases } from '@/context/PurchaseContext';
import React, { useState, Suspense, useMemo } from 'react';
import { Filter, Printer, ArrowLeft, Upload, FileText, Landmark } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useTenantCapabilities } from '@/context/TenantCapabilitiesContext';
import { ModuleLockedState } from '@/components/system-states/ModuleLockedState';
import { printElementById } from '@/utils/print';

const SUPPLIER_LEDGER_PRINT_ROOT_ID = 'supplier-ledger-print-root';

function SupplierLedgerContent() {
    const router = useRouter();
    const { hasCapability, loadingCapabilities } = useTenantCapabilities();
    const searchParams = useSearchParams();
    const { suppliers } = useSuppliers();
    const { purchases } = usePurchases();
    const [selectedSupplierId, setSelectedSupplierId] = useState<string>(searchParams.get('supplierId') || '');
    const [fromDate, setFromDate] = useState<string>('');
    const [toDate, setToDate] = useState<string>('');
    const canUsePurchases = hasCapability('purchases_basic');

    const filteredLedger = useMemo(() => {
        return purchases.filter(p => {
            if (selectedSupplierId && p.supplierId !== selectedSupplierId) return false;
            if (fromDate && new Date(p.date) < new Date(fromDate)) return false;
            if (toDate && new Date(p.date) > new Date(`${toDate}T23:59:59`)) return false;
            return true;
        });
    }, [purchases, selectedSupplierId, fromDate, toDate]);

    const formatInr = (val: number) => `₹${Number(val || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

    const totalPurchased = filteredLedger.reduce((sum, p) => sum + (Number(p.totalAmount) || 0), 0);
    const totalPaid = filteredLedger.reduce((sum, p) => sum + (Number(p.paidAmount) || 0), 0);
    const totalDue = Math.max(0, totalPurchased - totalPaid);

    const handlePrintSupplierLedger = () => {
        const printed = printElementById(SUPPLIER_LEDGER_PRINT_ROOT_ID, {
            title: 'Supplier Statement & Ledger',
        });
        if (!printed) {
            alert('Unable to generate print preview. Please retry.');
        }
    };

    const handleExportCsv = () => {
        const headers = ["Date", "Invoice No", "Supplier", "Paid (Debit)", "Bill Amount (Credit)", "Balance Due"];
        const rows = filteredLedger.map(p => [
            new Date(p.date).toLocaleDateString(),
            p.invoiceNo,
            `"${p.supplierName.replace(/"/g, '""')}"`,
            Number(p.paidAmount || 0).toFixed(2),
            Number(p.totalAmount || 0).toFixed(2),
            (Number(p.totalAmount || 0) - Number(p.paidAmount || 0)).toFixed(2)
        ]);

        const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map(r => r.join(","))].join("\n");
        const encodedUri = encodeURI(csvContent);
        const link = document.createElement("a");
        link.setAttribute("href", encodedUri);
        link.setAttribute("download", `vendor_ledger_${new Date().toISOString().split('T')[0]}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    if (!loadingCapabilities && !canUsePurchases) {
        return (
            <ModuleLockedState
                moduleName="Purchases"
                reason="Your plan does not include purchases management. Upgrade to continue."
            />
        );
    }

    const selectedSupplier = suppliers.find(s => s.id === selectedSupplierId);

    return (
        <div id={SUPPLIER_LEDGER_PRINT_ROOT_ID} className="mx-auto w-full max-w-[1400px] px-4 sm:px-6 py-6 pb-16 space-y-6">
            {/* 1. Header */}
            <header className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex items-center gap-3">
                    <button 
                        onClick={() => router.back()} 
                        className="p-1.5 hover:bg-gray-100 rounded-md text-gray-500 hover:text-gray-900 transition-colors border border-gray-200"
                        title="Back"
                    >
                        <ArrowLeft size={16} />
                    </button>
                    <div>
                        <h1 className="text-[20px] font-semibold leading-6 text-gray-900">
                            {selectedSupplier ? `${selectedSupplier.name} — Statement` : 'Vendor Accounts Ledger'}
                        </h1>
                        <p className="mt-1 text-[13px] text-gray-500">
                            Detailed running balance statement, settlements, and credit register for vendor purchases.
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    <Button
                        variant="outline"
                        size="sm"
                        className="h-8 text-[12px] border-gray-200 bg-white text-gray-700 hover:bg-gray-50 shadow-sm"
                        leftIcon={<Upload size={13} />}
                        onClick={handleExportCsv}
                    >
                        Export CSV
                    </Button>
                    <Button
                        variant="fresh"
                        size="sm"
                        className="h-8 text-[12px] !bg-blue-600 hover:!bg-blue-700 text-white shadow-sm"
                        leftIcon={<Printer size={13} />}
                        onClick={handlePrintSupplierLedger}
                    >
                        Print Statement
                    </Button>
                </div>
            </header>

            {/* 2. KPI Cards */}
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <div className="min-h-[96px] rounded-lg border border-gray-200 bg-white p-3.5 shadow-sm flex flex-col justify-between">
                    <span className="text-[12px] font-medium text-gray-500">Total Purchase Value</span>
                    <span className="text-[20px] font-semibold text-gray-900 font-sans tabular-nums">
                        {formatInr(totalPurchased)}
                    </span>
                    <span className="text-[11px] text-gray-400">Total gross billed by vendor(s)</span>
                </div>
                <div className="min-h-[96px] rounded-lg border border-gray-200 bg-white p-3.5 shadow-sm flex flex-col justify-between">
                    <span className="text-[12px] font-medium text-gray-500">Total Settled (Paid)</span>
                    <span className="text-[20px] font-semibold text-emerald-600 font-sans tabular-nums">
                        {formatInr(totalPaid)}
                    </span>
                    <span className="text-[11px] text-gray-400">Cleared bank &amp; cash payments</span>
                </div>
                <div className="min-h-[96px] rounded-lg border border-gray-200 bg-white p-3.5 shadow-sm flex flex-col justify-between">
                    <span className="text-[12px] font-medium text-gray-500">Net Outstanding Balance</span>
                    <span className={`text-[20px] font-semibold font-sans tabular-nums ${totalDue > 0 ? 'text-rose-600' : 'text-gray-900'}`}>
                        {formatInr(totalDue)}
                    </span>
                    <span className="text-[11px] text-gray-400">Payable amount pending clearance</span>
                </div>
                <div className="min-h-[96px] rounded-lg border border-gray-200 bg-white p-3.5 shadow-sm flex flex-col justify-between">
                    <span className="text-[12px] font-medium text-gray-500">Recorded Invoices</span>
                    <span className="text-[20px] font-semibold text-blue-700 font-sans tabular-nums">
                        {filteredLedger.length}
                    </span>
                    <span className="text-[11px] text-gray-400">Bills matched in ledger</span>
                </div>
            </div>

            {/* 3. Filter Toolbar */}
            <div className="rounded-lg border border-gray-200 bg-white p-3 shadow-sm flex flex-wrap items-center gap-3">
                <div className="flex-1 min-w-[240px]">
                    <label className="block text-[11px] font-medium text-gray-500 mb-1">Select Vendor / Supplier</label>
                    <select
                        className="w-full h-8 px-3 text-[12px] bg-white border border-gray-200 rounded-md text-gray-900 outline-none focus:border-blue-500"
                        value={selectedSupplierId}
                        onChange={e => setSelectedSupplierId(e.target.value)}
                    >
                        <option value="">All Registered Vendors</option>
                        {suppliers.map(s => <option key={s.id} value={s.id}>{s.name} {s.gstin ? `(${s.gstin})` : ''}</option>)}
                    </select>
                </div>

                <div className="w-[130px]">
                    <label className="block text-[11px] font-medium text-gray-500 mb-1">From Date</label>
                    <input 
                        type="date" 
                        value={fromDate}
                        onChange={e => setFromDate(e.target.value)}
                        className="w-[130px] h-8 px-2.5 text-[12px] bg-white border border-gray-200 rounded-md text-gray-900 outline-none focus:border-blue-500" 
                    />
                </div>

                <div className="w-[130px]">
                    <label className="block text-[11px] font-medium text-gray-500 mb-1">To Date</label>
                    <input 
                        type="date" 
                        value={toDate}
                        onChange={e => setToDate(e.target.value)}
                        className="w-[130px] h-8 px-2.5 text-[12px] bg-white border border-gray-200 rounded-md text-gray-900 outline-none focus:border-blue-500" 
                    />
                </div>

                {(selectedSupplierId || fromDate || toDate) && (
                    <div className="pt-5">
                        <Button 
                            variant="ghost" 
                            size="sm"
                            className="h-8 text-[12px] text-gray-500 hover:text-gray-900"
                            onClick={() => {
                                setSelectedSupplierId('');
                                setFromDate('');
                                setToDate('');
                            }}
                        >
                            Reset
                        </Button>
                    </div>
                )}
            </div>

            {/* 4. High-Density Ledger Table */}
            <div className="rounded-lg border border-gray-200 bg-white shadow-sm overflow-hidden">
                {filteredLedger.length === 0 ? (
                    <div className="p-12 text-center text-[12px] text-gray-400">
                        No purchase invoices or payments found for the selected filter criteria.
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="bg-gray-50/80 border-b border-gray-200 text-[11px] font-semibold uppercase tracking-wider text-gray-500">
                                    <th className="px-3 py-2.5">Date</th>
                                    <th className="px-3 py-2.5">Invoice #</th>
                                    <th className="px-3 py-2.5">Vendor</th>
                                    <th className="px-3 py-2.5 text-right">Debit (Paid)</th>
                                    <th className="px-3 py-2.5 text-right">Credit (Purchase)</th>
                                    <th className="px-3 py-2.5 text-right">Balance Due</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100 text-[12px] text-gray-700">
                                {filteredLedger.map((row) => {
                                    const balance = (Number(row.totalAmount) || 0) - (Number(row.paidAmount) || 0);
                                    return (
                                        <tr key={row.id} className="h-10 hover:bg-gray-50/80 transition-colors">
                                            <td className="px-3 py-2 text-gray-600 text-[11px]">
                                                {new Date(row.date).toLocaleDateString()}
                                            </td>
                                            <td className="px-3 py-2 font-mono text-gray-900 font-medium">
                                                {row.invoiceNo}
                                            </td>
                                            <td className="px-3 py-2 font-medium text-gray-900">
                                                {row.supplierName}
                                            </td>
                                            <td className="px-3 py-2 text-right font-medium text-emerald-600 tabular-nums">
                                                {formatInr(row.paidAmount)}
                                            </td>
                                            <td className="px-3 py-2 text-right font-medium text-gray-900 tabular-nums">
                                                {formatInr(row.totalAmount)}
                                            </td>
                                            <td className="px-3 py-2 text-right font-semibold tabular-nums">
                                                <span className={balance > 0 ? 'text-rose-600' : 'text-gray-600'}>
                                                    {formatInr(balance)}
                                                </span>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}

                {/* 5. Running Balance Summary Footer */}
                {filteredLedger.length > 0 && (
                    <div className="px-5 py-3 bg-gray-50 border-t border-gray-200 flex flex-wrap items-center justify-between text-[12px] text-gray-600">
                        <span>
                            Total Purchases: <strong className="text-gray-900">{formatInr(totalPurchased)}</strong> | Total Paid: <strong className="text-emerald-700">{formatInr(totalPaid)}</strong>
                        </span>
                        <span className={`font-semibold ${totalDue > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                            Net Balance Outstanding: {formatInr(totalDue)}
                        </span>
                    </div>
                )}
            </div>
        </div>
    );
}

export default function SupplierLedger() {
    return (
        <Suspense fallback={<div className="p-8 text-center text-[12px] text-gray-400">Loading ledger...</div>}>
            <SupplierLedgerContent />
        </Suspense>
    );
}
