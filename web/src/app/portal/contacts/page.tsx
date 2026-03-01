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
        <div className="flex flex-col h-[calc(100vh-100px)] space-y-4">
            <div className="rounded-2xl border p-5 md:p-6 admin-card-hover" style={{ borderColor: 'var(--card-border)', backgroundColor: 'var(--card-bg)' }}>
                <div className="flex justify-between items-center mb-4">
                    <div>
                        <h1 className="text-2xl font-bold admin-section-title" style={{ color: 'var(--primary)' }}>Contacts</h1>
                        <p className="text-sm admin-section-subtitle">Manage your business connections in one place.</p>
                    </div>
                </div>

                <div className="flex gap-2 bg-[var(--card-bg)] p-1 rounded-xl border border-[var(--card-border)] w-fit">
                    <button
                        onClick={() => setTab('customers')}
                        className={`
                        flex items-center gap-2 px-6 py-2 rounded-lg text-sm font-medium transition-all
                        ${tab === 'customers'
                                ? 'bg-[var(--primary)] text-white shadow-lg'
                                : 'text-[var(--text-secondary)] hover:bg-[var(--hover-overlay)]'
                            }
                    `}
                    >
                        <Users size={18} />
                        Customers
                    </button>
                    <button
                        onClick={() => setTab('suppliers')}
                        className={`
                        flex items-center gap-2 px-6 py-2 rounded-lg text-sm font-medium transition-all
                        ${tab === 'suppliers'
                                ? 'bg-[var(--primary)] text-white shadow-lg'
                                : 'text-[var(--text-secondary)] hover:bg-[var(--hover-overlay)]'
                            }
                    `}
                    >
                        <Truck size={18} />
                        Suppliers
                    </button>
                </div>
            </div>

            {/* Content Area */}
            <div className="flex-1 overflow-hidden">
                {tab === 'customers' ? <CustomersTabWithRefresh /> : <SuppliersTabWithRefresh />}
            </div>
        </div>
    );
}

export default function ContactsPage() {
    return (
        <Suspense fallback={<div className="p-8 text-center text-gray-500">Loading contacts...</div>}>
            <ContactsContent />
        </Suspense>
    );
}
