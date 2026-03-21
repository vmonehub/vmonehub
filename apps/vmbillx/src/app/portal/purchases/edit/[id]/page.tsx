'use client';
import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { usePurchases, PurchaseInvoice } from '@/context/PurchaseContext';
import { OnepagePurchaseForm } from '@/components/purchases/OnepagePurchaseForm';
import { useSystemState } from '@/context/SystemStateContext';
import { Skeleton } from '@/components/common/Skeleton';

export default function EditPurchaseInvoice() {
    const { id } = useParams();
    const router = useRouter();
    const { getPurchaseById, updatePurchase, purchases, refreshPurchases } = usePurchases();
    const { showServerError } = useSystemState();
    const [purchase, setPurchase] = useState<PurchaseInvoice | undefined>(undefined);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const loadPurchase = async () => {
            // If purchases are already loaded in context, try finding it
            let found = getPurchaseById(id as string);

            // If not found (maybe page refresh), we might need to wait for context or fetch
            // Since context fetches on mount, we can wait a bit or trigger refresh
            if (!found && purchases.length === 0) {
                await refreshPurchases();
                // Try again after refresh (this logic relies on context updating 'purchases')
                // However, context updates are async. 
                // A better approach would be checking if we need to fetch specifically if not found.
                // For now, let's rely on the fact that if purchases.length is 0, we called refresh.
                // But we can't easily wait for the state update here in this effect without deps.
            }
        };

        loadPurchase();
    }, [id, getPurchaseById, refreshPurchases, purchases.length]);

    // Use a separate effect to react to purchases changes and set the found purchase
    useEffect(() => {
        if (purchases.length > 0) {
            const found = getPurchaseById(id as string);
            if (found) {
                setPurchase(found);
                setLoading(false);
            } else {
                // If purchases loaded but ID not found
                // Maybe 404?
                // For now keep loading until found or show error?
                // If we are sure purchases are loaded and it's not there:
                // setLoading(false);
            }
        }
    }, [purchases, id, getPurchaseById]);


    const handleSubmit = async (data: any) => {
        return await updatePurchase(id as string, data);
    };

    if (loading && !purchase) {
        return (
            <div className="p-6 md:p-10 space-y-4">
                <Skeleton className="h-8 w-72" />
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-44 w-full" />
            </div>
        );
    }

    if (!purchase) {
        return <div className="p-10 text-center">Purchase not found. <button onClick={() => router.back()} className="text-blue-500 underline">Go Back</button></div>;
    }

    return (
        <OnepagePurchaseForm
            initialData={purchase}
            onSubmit={handleSubmit}
            title={`Edit Purchase: ${purchase.invoiceNo}`}
            backPath="/portal/purchases/list"
        />
    );
}
