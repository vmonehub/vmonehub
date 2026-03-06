'use client';

import React, { useState, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { GlassCard } from '@/components/ui/GlassCard';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { ArrowLeft, Mail } from 'lucide-react';

function ForgotPasswordPageContent() {
    const searchParams = useSearchParams();
    const [email, setEmail] = useState('');
    const [loading, setLoading] = useState(false);
    const [submitted, setSubmitted] = useState(false);
    const [error, setError] = useState('');
    const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

    const isSalesPortal = (searchParams.get('portal') || '').trim().toLowerCase() === 'sales';
    const loginHref = isSalesPortal ? '/sales/login' : '/auth/login';
    const containerClass = isSalesPortal ? 'portal-cosmos' : 'portal-fresh';
    const cardVariant = isSalesPortal ? 'cosmos' : 'fresh';
    const submitVariant = isSalesPortal ? 'cosmos' : 'fresh';

    const handleReset = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!email) return;

        setLoading(true);
        setError('');

        try {
            const res = await fetch(`${API_URL}/auth/forgot-password`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(
                    isSalesPortal
                        ? { email, scope: 'sales', portal: 'sales' }
                        : { email }
                ),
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
        <div
            className={`min-h-[100dvh] flex items-center justify-center p-4 bg-[var(--bg-secondary)] ${containerClass} transition-colors duration-700 relative`}
            style={
                isSalesPortal
                    ? ({
                        '--primary': '#6D5EF8',
                        '--primary-hover': '#5A4ADE',
                        '--accent': '#8A7AFF',
                    } as React.CSSProperties)
                    : undefined
            }
        >
            <ThemeToggle />
            <div className="fixed inset-0 pointer-events-none opacity-100">
                <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-[var(--primary)]/10 rounded-full blur-[100px] -translate-y-1/2 translate-x-1/3" />
                <div className="absolute bottom-0 left-0 w-[600px] h-[600px] bg-[var(--accent)]/10 rounded-full blur-[120px] translate-y-1/3 -translate-x-1/4" />
            </div>

            <div className="w-full max-w-md relative z-10">
                <div className="text-center mb-8">
                    <Link href="/">
                        <h1 className={`text-4xl font-bold mb-2 transition-colors ${isSalesPortal ? 'text-indigo-500' : 'text-[var(--primary)]'}`}>VM BillX</h1>
                    </Link>
                    <p className="text-[var(--text-secondary)] font-medium">
                        {isSalesPortal ? 'Sales Password Recovery' : 'Password Recovery'}
                    </p>
                </div>

                <GlassCard variant={cardVariant} className="animate-fade-in shadow-2xl">
                    <div className="mb-6">
                        <Link href={loginHref} className="inline-flex items-center text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--primary)] transition-colors">
                            <ArrowLeft size={16} className="mr-1" /> Back to Login
                        </Link>
                    </div>

                    {!submitted ? (
                        <>
                            <div className="mb-6 text-center">
                                <h2 className="text-xl font-bold text-[var(--text-primary)] mb-2">Forgot Password?</h2>
                                <p className="text-sm text-[var(--text-secondary)]">
                                    Enter the email address associated with your account and we&apos;ll send you a link to reset your password.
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
                                    variant={submitVariant}
                                    fullWidth
                                    disabled={loading || !email}
                                    className="mt-2"
                                    style={isSalesPortal ? { background: '#6D5EF8', backgroundImage: 'none' } : undefined}
                                >
                                    {loading ? 'Sending Link...' : 'Send Reset Link'}
                                </Button>
                            </form>
                        </>
                    ) : (
                        <div className="text-center py-6">
                            <div className={`w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4 ${isSalesPortal ? 'bg-indigo-100 dark:bg-indigo-900/30' : 'bg-green-100 dark:bg-green-900/30'}`}>
                                <Mail className={`w-8 h-8 ${isSalesPortal ? 'text-indigo-600 dark:text-indigo-400' : 'text-green-600 dark:text-green-400'}`} />
                            </div>
                            <h2 className="text-xl font-bold text-[var(--text-primary)] mb-2">Check your inbox</h2>
                            <p className="text-sm text-[var(--text-secondary)] mb-6">
                                We&apos;ve sent a password reset link to <span className="font-semibold text-[var(--text-primary)]">{email}</span>.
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
            </div>
        </div>
    );
}
export default function ForgotPasswordPage() {
    return (
        <Suspense fallback={<div className="min-h-[100dvh] flex items-center justify-center p-4 bg-[var(--bg-secondary)]">Loading...</div>}>
            <ForgotPasswordPageContent />
        </Suspense>
    );
}
