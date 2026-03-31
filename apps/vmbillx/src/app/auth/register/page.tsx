'use client';
import OnboardingWizard from '@/components/sales/OnboardingWizard';
import { GlassCard } from '@/components/ui/GlassCard';
import Link from 'next/link';

export default function RegisterPage() {
    return (
        <div className="min-h-[100dvh] flex flex-col flex-1 p-4 bg-[var(--bg-secondary)] portal-fresh transition-colors duration-700 relative overflow-y-auto">

            {/* Background Decor */}
            <div className="fixed inset-0 pointer-events-none opacity-50">
                <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-[var(--primary)]/10 rounded-full blur-[100px] -translate-y-1/2 translate-x-1/3" />
                <div className="absolute bottom-0 left-0 w-[600px] h-[600px] bg-[var(--accent)]/10 rounded-full blur-[120px] translate-y-1/3 -translate-x-1/4" />
            </div>

            <div className="relative z-10 max-w-4xl mx-auto pt-8 pb-16">
                <div className="text-center mb-8">
                    <Link href="/" className="inline-flex flex-col items-center group">
                        <img src="/assets/logo.png" alt="VM BillX" className="w-16 h-16 object-contain mb-4 transition-transform group-hover:scale-105" />
                        <h1 className="text-4xl font-bold mb-2 text-[var(--primary)] transition-colors">VM BillX</h1>
                    </Link>
                    <p className="text-[var(--text-secondary)] font-medium">Start your 7-Day Free Trial</p>
                </div>

                {/* Reuse the Wizard, passing no salesId */}
                <OnboardingWizard salesId={null} />

                <div className="mt-8 text-center">
                    <Link href="/auth/login" className="text-[var(--text-secondary)] hover:text-[var(--primary)] transition-colors text-sm">
                        Already have an account? <span className="font-bold">Login here</span>
                    </Link>
                </div>
            </div>
        </div>
    );
}
