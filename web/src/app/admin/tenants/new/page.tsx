'use client';
import TenantOnboardingForm from '@/components/forms/TenantOnboardingForm';
import { useRouter } from 'next/navigation';

export default function AdminOnboardTenantPage() {
    const router = useRouter();

    return (
        <div>
            <div className="mb-6">
                <h1 className="text-2xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-teal-400 to-emerald-400">
                    Onboard New Tenant
                </h1>
                <p className="text-slate-400 text-sm">Register a new business directly from the Admin Portal.</p>
            </div>

            <TenantOnboardingForm onSuccess={() => router.push('/admin/tenants')} />
        </div>
    );
}
