'use client';

import React, { useState, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { GlassCard } from '@/components/ui/GlassCard';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { ArrowLeft, Mail } from 'lucide-react';

function ForgotPasswordContent() {
    const searchParams = useSearchParams();
    const [email, setEmail] = useState('');
    const [loading, setLoading] = useState(false);
    const [submitted, setSubmitted] = useState(false);
    const [error, setError] = useState('');
    const API_URL = process.env.NEXT_PUBLIC_API_URL || '/api';

    const portal = (searchParams.get('portal') || '').trim().toLowerCase();

    const handleReset = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!email) return;

        setLoading(true);
        setError('');

        try {
            const res = await fetch(`${API_URL}/auth/forgot-password`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, scope: 'sales', portal: portal || 'sales' }),
            });

            if (res.ok) {
                setSubmitted(true);
            } else {
                const data = await res.json().catch(() => ({}));
                const rawMessage = data?.message;
                const message = Array.isArray(rawMessage)
                    ? rawMessage.join(', ')
                    : (rawMessage || 'Failed to send reset link');
                setError(message);
            }
        } catch {
            setError('Network error. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-[100dvh] flex items-center justify-center p-4 bg-[var(--bg-secondary)] portal-cosmos transition-colors duration-700 relative">
            <ThemeToggle />

            {/* Background Decor - Cosmos Theme */}
            <div className="fixed inset-0 pointer-events-none opacity-100">
                <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-[var(--primary)]/10 rounded-full blur-[100px] -translate-y-1/2 translate-x-1/3" />
                <div className="absolute bottom-0 left-0 w-[600px] h-[600px] bg-[var(--accent)]/10 rounded-full blur-[120px] translate-y-1/3 -translate-x-1/4" />
            </div>

            <div className="w-full max-w-md relative z-10">
                <div className="text-center mb-8">
                    <h1 className="text-4xl font-bold mb-2 text-indigo-400">VM Sales</h1>
                    <p className="text-[var(--text-secondary)] font-medium">Sales Password Recovery</p>
                </div>

                <GlassCard variant="cosmos" className="animate-fade-in shadow-2xl">
                    <div className="mb-6">
                        <Link
                            href="/sales/login"
                            className="inline-flex items-center text-sm font-medium text-[var(--text-secondary)] hover:text-indigo-400 transition-colors"
                        >
                            <ArrowLeft size={16} className="mr-1" /> Back to Login
                        </Link>
                    </div>

                    {!submitted ? (
                        <>
                            <div className="mb-6 text-center">
                                <h2 className="text-xl font-bold text-[var(--text-primary)] mb-2">Forgot Password?</h2>
                                <p className="text-sm text-[var(--text-secondary)]">
                                    Enter the email address associated with your sales account and we&apos;ll send you
                                    a link to reset your password.
                                </p>
                            </div>

                            <form onSubmit={handleReset} className="space-y-6">
                                <Input
                                    label="Email Address"
                                    type="email"
                                    placeholder="Enter your email"
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    required
                                    className="bg-[var(--input-bg)] text-[var(--text-primary)] border-[var(--input-border)]"
                                />

                                {error && (
                                    <div className="p-3 bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400 text-sm rounded-lg border border-red-200 dark:border-red-800">
                                        {error}
                                    </div>
                                )}

                                <Button
                                    type="submit"
                                    variant="cosmos"
                                    fullWidth
                                    disabled={loading || !email}
                                    className="mt-2"
                                    style={{ background: '#4f46e5', backgroundImage: 'none' }}
                                >
                                    {loading ? 'Sending Link...' : 'Send Reset Link'}
                                </Button>
                            </form>
                        </>
                    ) : (
                        <div className="text-center py-6">
                            <div className="w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4 bg-indigo-100 dark:bg-indigo-900/30">
                                <Mail className="w-8 h-8 text-indigo-500 dark:text-indigo-400" />
                            </div>
                            <h2 className="text-xl font-bold text-[var(--text-primary)] mb-2">Check your inbox</h2>
                            <p className="text-sm text-[var(--text-secondary)] mb-6">
                                We&apos;ve sent a password reset link to{' '}
                                <span className="font-semibold text-[var(--text-primary)]">{email}</span>.
                                Please check your email and follow the instructions.
                            </p>
                            <Button
                                variant="outline"
                                fullWidth
                                onClick={() => setSubmitted(false)}
                            >
                                Try another email
                            </Button>
                        </div>
                    )}
                </GlassCard>

                <p className="text-center text-xs text-[var(--text-secondary)] mt-6">
                    This portal is for Sales Executives only.{' '}
                    <Link href="/sales/login" className="underline hover:text-indigo-400 transition-colors">
                        Back to Login
                    </Link>
                </p>
            </div>
        </div>
    );
}

export default function ForgotPasswordPage() {
    return (
        <Suspense
            fallback={
                <div className="min-h-[100dvh] flex items-center justify-center p-4 bg-[var(--bg-secondary)] portal-cosmos">
                    Loading...
                </div>
            }
        >
            <ForgotPasswordContent />
        </Suspense>
    );
}
