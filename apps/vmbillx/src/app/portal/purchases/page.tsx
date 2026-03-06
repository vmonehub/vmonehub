'use client';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { useTenantCapabilities } from '@/context/TenantCapabilitiesContext';

export default function PurchasesIndex() {
    const router = useRouter();
    const { hasCapability, loadingCapabilities } = useTenantCapabilities();

    useEffect(() => {
        if (loadingCapabilities) return;
        router.push(hasCapability('purchases_basic') ? '/portal/purchases/list' : '/portal/subscription');
    }, [hasCapability, loadingCapabilities, router]);
    return null;
}
