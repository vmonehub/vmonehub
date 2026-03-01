'use client';
import { GlassCard } from '@/components/ui/GlassCard';
import { Button } from '@/components/ui/Button';
import { GlassTable } from '@/components/ui/GlassTable';
import { useSuppliers } from '@/context/SupplierContext';
import { usePurchases } from '@/context/PurchaseContext';
import React, { useState , Suspense } from 'react';
import { Filter, Download, ArrowLeft } from 'lucide-react';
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
    const canUsePurchases = hasCapability('purchases_basic');

    const ledger = purchases.filter(p => !selectedSupplierId || p.supplierId === selectedSupplierId);
    const handlePrintSupplierLedger = () => {
        const printed = printElementById(SUPPLIER_LEDGER_PRINT_ROOT_ID, {
            title: 'Supplier Ledger',
        });
        if (!printed) {
            alert('Unable to generate print preview. Please retry.');
        }
    };

    if (!loadingCapabilities && !canUsePurchases) {
        return (
            <ModuleLockedState
                moduleName="Purchases"
                reason="Your plan does not include purchases management. Upgrade to continue."
            />
        );
    }

    return (
        <div id={SUPPLIER_LEDGER_PRINT_ROOT_ID} className="flex flex-col gap-6">
            <div className="flex justify-between items-center">
                <div className="flex items-center gap-4">
                    <button onClick={() => router.back()} className="p-2 hover:bg-[var(--hover-overlay)] rounded-full transition-colors font-bold">
                        <ArrowLeft size={20} />
                    </button>
                    <div>
                        <h1 className="text-2xl font-bold text-[var(--text-primary)]">Supplier Ledger</h1>
                        <p className="text-sm text-[var(--text-secondary)]">Statement of accounts for your vendors</p>
                    </div>
                </div>
                <Button
                    variant="ghost"
                    className="bg-[var(--card-bg)] border border-[var(--card-border)] text-[var(--text-secondary)]"
                    leftIcon={<Download size={18} />}
                    onClick={handlePrintSupplierLedger}
                >
                    Print / Download
                </Button>
            </div>

            <GlassCard className="p-6">
                <div className="flex flex-wrap items-center gap-4">
                    <div className="flex flex-col gap-1 flex-1 min-w-[300px]">
                        <label className="text-xs font-bold text-[var(--text-secondary)] uppercase">Filter by Supplier</label>
                        <select
                            className="bg-[var(--bg-secondary)] border border-[var(--card-border)] rounded-lg px-4 py-2 text-sm outline-none focus:ring-2 focus:ring-[var(--primary)]"
                            value={selectedSupplierId}
                            onChange={e => setSelectedSupplierId(e.target.value)}
                        >
                            <option value="">All Suppliers</option>
                            {suppliers.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                        </select>
                    </div>
                    <div className="flex flex-col gap-1 w-48">
                        <label className="text-xs font-bold text-[var(--text-secondary)] uppercase">From Date</label>
                        <input type="date" className="bg-[var(--bg-secondary)] border border-[var(--card-border)] rounded-lg px-4 py-2 text-sm" />
                    </div>
                    <div className="flex flex-col gap-1 w-48">
                        <label className="text-xs font-bold text-[var(--text-secondary)] uppercase">To Date</label>
                        <input type="date" className="bg-[var(--bg-secondary)] border border-[var(--card-border)] rounded-lg px-4 py-2 text-sm" />
                    </div>
                    <Button variant="cosmos" className="mt-5" leftIcon={<Filter size={16} />}>Apply</Button>
                </div>
            </GlassCard>

            <GlassCard className="overflow-hidden border-[var(--card-border)]">
                <GlassTable
                    data={ledger}
                    columns={[
                        { header: 'Date', render: (row) => new Date(row.date).toLocaleDateString() },
                        { header: 'Particulars', render: (row) => <span>Purchase Invoice: {row.invoiceNo}</span> },
                        { header: 'Debit (Paid)', render: (row) => <span className="text-emerald-600 font-bold">₹ {row.paidAmount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span> },
                        { header: 'Credit (Purchase)', render: (row) => <span className="text-red-500 font-bold">₹ {row.totalAmount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span> },
                        { header: 'Balance', render: (row) => <span className="font-black text-[var(--text-primary)]">₹ {(row.totalAmount - row.paidAmount).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span> }
                    ]}
                />
            </GlassCard>
        </div>
    );
}


export default function SupplierLedger() {
    return (
        <Suspense fallback={<div className="p-8 text-center text-gray-500">Loading...</div>}>
            <SupplierLedgerContent />
        </Suspense>
    );
}
