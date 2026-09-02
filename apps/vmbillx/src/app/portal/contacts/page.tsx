'use client';
import { Suspense, useEffect } from 'react';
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
        <div className="mx-auto w-full max-w-[1400px] px-4 sm:px-6 py-6 pb-12 space-y-6">
            {/* Header */}
            <header className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div>
                    <h1 className="text-[20px] font-semibold leading-6 text-gray-900">Contacts Directory</h1>
                    <p className="mt-1 text-[13px] text-gray-500">
                        Manage customer accounts, vendor profiles, credit limits, outstanding balances, and transaction ledgers.
                    </p>
                </div>
            </header>

            {/* Segmented Pill Tabs */}
            <div className="flex items-center gap-1 overflow-x-auto rounded-lg border border-gray-200 bg-gray-100 p-1 shadow-sm w-fit">
                <button
                    onClick={() => setTab('customers')}
                    className={`flex items-center gap-2 whitespace-nowrap rounded-md px-3.5 py-1.5 text-[12px] font-medium transition-all ${
                        tab === 'customers'
                            ? 'bg-white text-blue-700 shadow-sm border border-gray-200/80 font-semibold'
                            : 'text-gray-600 hover:text-gray-900 hover:bg-white/50'
                    }`}
                >
                    <Users size={14} className={tab === 'customers' ? 'text-blue-600' : 'text-gray-400'} />
                    <span>Customers</span>
                </button>
                <button
                    onClick={() => setTab('suppliers')}
                    className={`flex items-center gap-2 whitespace-nowrap rounded-md px-3.5 py-1.5 text-[12px] font-medium transition-all ${
                        tab === 'suppliers'
                            ? 'bg-white text-blue-700 shadow-sm border border-gray-200/80 font-semibold'
                            : 'text-gray-600 hover:text-gray-900 hover:bg-white/50'
                    }`}
                >
                    <Truck size={14} className={tab === 'suppliers' ? 'text-blue-600' : 'text-gray-400'} />
                    <span>Suppliers &amp; Vendors</span>
                </button>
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
        <Suspense fallback={<div className="p-8 text-center text-[12px] text-gray-500">Loading contacts...</div>}>
            <ContactsContent />
        </Suspense>
    );
}
