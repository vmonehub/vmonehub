'use client';
import { Suspense } from 'react';
import CustomersTab from '@/components/portal/contacts/CustomersTab';
import { useTenantCapabilities } from '@/context/TenantCapabilitiesContext';
import { ModuleLockedState } from '@/components/system-states/ModuleLockedState';
import { Users } from 'lucide-react';

function CustomersPageContent() {
    const { hasCapability, loadingCapabilities } = useTenantCapabilities();
    const canUseContacts = hasCapability('contacts_basic');

    if (!loadingCapabilities && !canUseContacts) {
        return (
            <ModuleLockedState
                moduleName="Customers"
                reason="Your current plan does not include contacts management. Upgrade or add Contacts Pro Pack."
            />
        );
    }

    return (
        <div className="flex flex-col h-[calc(100vh-100px)] space-y-6">
            <div className="rounded-[32px] border p-8 shadow-xl shadow-black/[0.02]" style={{ borderColor: 'var(--card-border)', backgroundColor: 'var(--card-bg)' }}>
                <div className="flex justify-between items-center">
                    <div>
                        <div className="flex items-center gap-3 mb-2">
                             <div className="w-10 h-10 rounded-2xl bg-teal-50 flex items-center justify-center text-teal-600">
                                <Users size={20} />
                             </div>
                             <h1 className="text-2xl font-black uppercase tracking-tight text-foreground">Customer Ledger</h1>
                        </div>
                        <p className="text-xs font-bold text-muted uppercase tracking-widest pl-1">Interrogation and Lifecycle Management</p>
                    </div>
                </div>
            </div>

            <div className="flex-1 overflow-auto">
                <CustomersTab />
            </div>
        </div>
    );
}

export default function CustomersPage() {
    return (
        <div className="p-8">
            <Suspense fallback={<div className="p-8 text-center text-muted">Loading customers...</div>}>
                <CustomersPageContent />
            </Suspense>
        </div>
    );
}
