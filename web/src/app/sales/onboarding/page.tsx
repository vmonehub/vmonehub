'use client';
import OnboardingWizard from '@/components/sales/OnboardingWizard';
import { useEffect, useState } from 'react';
import { Skeleton } from '@/components/common/Skeleton';

export default function OnboardTenantPage() {
    const [salesId, setSalesId] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

    const loadSalesProfile = () => {
        setLoading(true);
        setError(null);
        const userStr = localStorage.getItem('user');
        if (!userStr) {
            setError('Login session not found. Please login again.');
            setLoading(false);
            return;
        }
        const user = JSON.parse(userStr);

        // Fetch Sales Profile to get the correct SalesExecutive ID
        const token = localStorage.getItem('token');
        if (!token) {
            setError('Token missing. Please login again.');
            setLoading(false);
            return;
        }

        fetch(`${API_URL}/sales/${user.id}/dashboard`, {
            headers: {
                'Authorization': `Bearer ${token}`
            }
        })
            .then(async res => {
                if (!res.ok) {
                    const raw = await res.text();
                    throw new Error(raw || `Failed to fetch profile (${res.status})`);
                }
                return res.json();
            })
            .then(data => {
                if (data && data.id) {
                    setSalesId(data.id);
                } else {
                    setError('Sales profile not found for this account.');
                }
            })
            .catch(() => {
                setError('Backend not reachable. Please ensure API server is running.');
            })
            .finally(() => setLoading(false));
    };

    useEffect(() => {
        loadSalesProfile();
    }, [API_URL]);

    if (error) {
        return (
            <div className="pt-14 pl-16 md:pt-0 md:pl-0 max-w-3xl mx-auto">
                <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-5 text-red-500">
                    <p className="font-semibold">Unable to load onboarding</p>
                    <p className="text-sm mt-1">{error}</p>
                    <button
                        type="button"
                        onClick={loadSalesProfile}
                        className="mt-3 rounded-md bg-red-600 px-3 py-1.5 text-sm text-white"
                    >
                        Retry
                    </button>
                </div>
            </div>
        );
    }

    if (loading || !salesId) {
        return (
            <div className="pt-14 pl-16 md:pt-0 md:pl-0 space-y-4">
                <Skeleton className="h-8 w-64 mx-auto" />
                <Skeleton className="h-4 w-72 mx-auto" />
                <div className="max-w-5xl mx-auto rounded-xl border p-6" style={{ backgroundColor: 'var(--card-bg)', borderColor: 'var(--card-border)' }}>
                    <Skeleton className="h-10 w-full mb-3" />
                    <Skeleton className="h-10 w-full mb-3" />
                    <Skeleton className="h-10 w-full mb-3" />
                    <Skeleton className="h-44 w-full" />
                </div>
            </div>
        );
    }

    return (
        <div className="pt-14 pl-16 md:pt-0 md:pl-0">
            <div className="rounded-2xl border p-5 md:p-6 admin-card-hover mb-6" style={{ borderColor: 'var(--card-border)', backgroundColor: 'var(--card-bg)' }}>
                <div className="text-center">
                <h1 className="text-responsive-2xl font-bold text-[var(--primary)] shadow-none drop-shadow-none mb-2">
                    Onboard New Tenant
                </h1>
                    <p className="text-responsive-sm admin-section-subtitle">Register a new business and activate their subscription</p>
                </div>
            </div>

            <OnboardingWizard salesId={salesId} />
        </div>
    );
}
