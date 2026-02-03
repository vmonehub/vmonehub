'use client';
import OnboardingWizard from '@/components/sales/OnboardingWizard';
import { useEffect, useState } from 'react';

export default function OnboardTenantPage() {
    const [salesId, setSalesId] = useState<string | null>(null);
    const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

    useEffect(() => {
        const userStr = localStorage.getItem('user');
        if (!userStr) return;
        const user = JSON.parse(userStr);

        // Fetch Sales Profile to get the correct SalesExecutive ID
        fetch(`${API_URL}/sales/${user.id}/dashboard`)
            .then(res => res.json())
            .then(data => {
                if (data && data.id) {
                    setSalesId(data.id);
                }
            })
            .catch(err => console.error("Failed to fetch sales profile:", err));
    }, []);

    if (!salesId) {
        return (
            <div className="flex justify-center items-center h-64 text-slate-500">
                Loading profile...
            </div>
        );
    }

    return (
        <div className="pt-14 pl-16 md:pt-0 md:pl-0">
            <div className="mb-6 md:mb-8 text-center">
                <h1 className="text-responsive-2xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-emerald-400 to-teal-400 mb-2">
                    Onboard New Tenant
                </h1>
                <p className="text-responsive-sm text-slate-400">Register a new business and activate their subscription</p>
            </div>

            <OnboardingWizard salesId={salesId} />
        </div>
    );
}
