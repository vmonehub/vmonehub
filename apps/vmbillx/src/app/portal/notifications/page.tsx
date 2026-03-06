'use client';

import Link from 'next/link';
import { GlassCard } from '@/components/ui/GlassCard';
import { Button } from '@/components/ui/Button';
import { useShop } from '@/context/ShopContext';

export default function PortalNotificationsPage() {
    const { shopDetails } = useShop();
    const hasBankGap = !shopDetails?.paymentProfile?.isBankDetailsComplete;
    const hasUpiGap = Boolean(
        shopDetails?.paymentProfile?.upiQrEnabled
        && !shopDetails?.paymentProfile?.isUpiComplete,
    );
    const hasActionRequired = Boolean(hasBankGap || hasUpiGap);

    return (
        <div className="space-y-4">
            <div>
                <h1 className="text-2xl font-black text-[var(--text-primary)]">Notifications</h1>
                <p className="text-sm text-[var(--text-secondary)] mt-1">
                    Operational reminders and account actions.
                </p>
            </div>

            {hasActionRequired ? (
                <GlassCard variant="fresh" className="p-4">
                    <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-4">
                        <p className="text-sm font-bold text-amber-600">
                            Action required: Complete payment profile
                        </p>
                        <p className="mt-2 text-xs text-[var(--text-secondary)]">
                            {hasUpiGap
                                ? 'UPI ID is missing. '
                                : ''}
                            {hasBankGap
                                ? 'Bank details are incomplete.'
                                : ''}
                        </p>
                        <div className="mt-3">
                            <Link href="/portal/settings?tab=business-profile">
                                <Button variant="fresh" size="sm">
                                    Go to Settings
                                </Button>
                            </Link>
                        </div>
                    </div>
                </GlassCard>
            ) : (
                <GlassCard variant="fresh" className="p-6 text-sm text-[var(--text-secondary)]">
                    No pending action items.
                </GlassCard>
            )}
        </div>
    );
}
