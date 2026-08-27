'use client';
import { useState, useEffect, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { Users, Truck } from 'lucide-react';
import { useCustomers } from '@/context/CustomerContext';
import { useSuppliers } from '@/context/SupplierContext';
import CustomersTab from '@/components/portal/contacts/CustomersTab';
import SuppliersTab from '@/components/portal/contacts/SuppliersTab';
import { ModuleLockedState } from '@/components/system-states/ModuleLockedState';
import { useTenantCapabilities } from '@/context/TenantCapabilitiesContext';

function ContactsContent() {
    const searchParams = useSearchParams();
    const router = useRouter();
    const tab = searchParams.get('tab') || 'customers';
    const { hasCapability, loadingCapabilities } = useTenantCapabilities();
    const canUseContacts = hasCapability('contacts_basic');
    const canBulkImport = hasCapability('contacts_bulk_import');

    const setTab = (newTab: string) => {
        router.push(`/portal/contacts?tab=${newTab}`);
    };

    const CustomersTabWithRefresh = () => {
        const { refreshCustomers } = useCustomers();
        useEffect(() => { refreshCustomers(); }, []);
        return <CustomersTab canBulkImport={canBulkImport} />;
    };

    const SuppliersTabWithRefresh = () => {
        const { refreshSuppliers } = useSuppliers();
        useEffect(() => { refreshSuppliers(); }, []);
        return <SuppliersTab canBulkImport={canBulkImport} />;
    };

    if (!loadingCapabilities && !canUseContacts) {
        return (
            <ModuleLockedState
                moduleName="Contacts"
                reason="Your current plan does not include contacts management. Upgrade or add Contacts Pro Pack."
            />
        );
    }

    return (
        <div className="space-y-6 animate-fade-in">
             <div className="flex flex-col gap-4">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                        <div className="flex items-center gap-3 mb-0.5">
                             <h1 className="text-base font-black text-[var(--text-primary)] leading-tight">Contacts</h1>
                        </div>
                        <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] pl-1">Global Customer and Merchant Directory</p>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[var(--bg-secondary)] rounded-lg border border-[var(--card-border)] w-fit">
                    <button
                        onClick={() => setTab('customers')}
                        className={`px-2.5 py-1.5 rounded-md text-[10px] font-black uppercase tracking-wider transition-all flex items-center gap-2 ${tab === 'customers'
                            ? 'bg-[var(--primary)] text-white shadow-sm'
                            : 'text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)]'
                        }`}
                    >
                        <Users size={14} />
                        Customers
                    </button>
                    <button
                        onClick={() => setTab('suppliers')}
                        className={`px-2.5 py-1.5 rounded-md text-[10px] font-black uppercase tracking-wider transition-all flex items-center gap-2 ${tab === 'suppliers'
                            ? 'bg-[var(--primary)] text-white shadow-sm'
                            : 'text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)]'
                        }`}
                    >
                        <Truck size={14} />
                        Suppliers
                    </button>
                </div>
            </div>

            {/* Content Area */}
            <div className="w-full">
                {tab === 'customers' ? <CustomersTabWithRefresh /> : <SuppliersTabWithRefresh />}
            </div>
        </div>
    );
}

export default function ContactsPage() {
    return (
        <Suspense fallback={<div className="p-8 text-center text-muted">Loading contacts...</div>}>
            <ContactsContent />
        </Suspense>
    );
}
