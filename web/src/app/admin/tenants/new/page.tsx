'use client';
import OnboardingWizard from '@/components/sales/OnboardingWizard';

export default function AdminOnboardTenantPage() {
    return (
        <div className="space-y-4">
            <div className="mb-6">
                <h1 className="text-responsive-2xl font-bold admin-section-title text-transparent bg-clip-text bg-gradient-to-r from-teal-400 to-emerald-400">
                    Onboard New Tenant
                </h1>
                <p className="text-sm admin-section-subtitle">Register a new business directly from the Admin Portal.</p>
            </div>

            <OnboardingWizard mode="admin" onSuccessRedirect="/admin/tenants" />
        </div>
    );
}
