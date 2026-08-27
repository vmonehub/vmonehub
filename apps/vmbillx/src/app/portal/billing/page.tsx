'use client';
import { Suspense } from 'react';
import { OnepageBillingForm } from '@/components/billing/OnepageBillingForm';
import { BillingWizard } from '@/components/billing/BillingWizard';
import { useShop } from '@/context/ShopContext';

function BillingPageContent() {
    const { shopDetails } = useShop();
    const billingMode = shopDetails.billingMode || 'onepage';

    return billingMode === 'wizard' ? <BillingWizard /> : <OnepageBillingForm />;
}

export default function BillingPage() {
    return (
        <Suspense fallback={null}>
            <BillingPageContent />
        </Suspense>
    );
}
