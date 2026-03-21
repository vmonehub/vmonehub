'use client';
import { usePurchases } from '@/context/PurchaseContext';
import { OnepagePurchaseForm } from '@/components/purchases/OnepagePurchaseForm';
import { useTenantCapabilities } from '@/context/TenantCapabilitiesContext';
import { ModuleLockedState } from '@/components/system-states/ModuleLockedState';

export default function NewPurchaseInvoice() {
    const { addPurchase } = usePurchases();
    const { hasCapability, loadingCapabilities } = useTenantCapabilities();
    const canUsePurchases = hasCapability('purchases_basic');

    const handleSubmit = async (data: any) => {
        return await addPurchase(data);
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
        <OnepagePurchaseForm
            onSubmit={handleSubmit}
            title="New Purchase Invoice Entry"
            backPath="/portal/purchases/list"
        />
    );
}
