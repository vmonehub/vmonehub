'use client';

import React, { Suspense, useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { GlassCard } from '@/components/ui/GlassCard';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { CheckCircle } from 'lucide-react';

export default function ResetPasswordPage() {
    return (
        <Suspense fallback={<ResetPasswordFallback />}>
            <ResetPasswordContent />
        </Suspense>
    );
}

function ResetPasswordFallback() {
    return (
        <div className="min-h-screen flex items-center justify-center p-4 bg-[var(--bg-secondary)] portal-fresh transition-colors duration-700 relative">
            <ThemeToggle />
            <div className="w-full max-w-md relative z-10">
                <GlassCard variant="fresh" className="animate-fade-in shadow-2xl">
                    <div className="text-center py-10 text-[var(--text-secondary)]">Loading reset link...</div>
                </GlassCard>
            </div>
        </div>
    );
}

function ResetPasswordContent() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const token = searchParams.get('token');
    const isSalesPortal = (searchParams.get('portal') || '').trim().toLowerCase() === 'sales';
    const loginHref = isSalesPortal ? '/sales/login' : '/auth/login';
    const containerClass = isSalesPortal ? 'portal-cosmos' : 'portal-fresh';
    const cardVariant = isSalesPortal ? 'cosmos' : 'fresh';
    const submitVariant = isSalesPortal ? 'cosmos' : 'fresh';

    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState(false);

    const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

    useEffect(() => {
        if (!token) {
            setError('Invalid or missing password reset token.');
        }
    }, [token]);

    const handleReset = async (e: React.FormEvent) => {
        e.preventDefault();

        if (!token) return;

        if (password !== confirmPassword) {
            setError('Passwords do not match');
            return;
        }

        if (password.length < 8) {
            setError('Password must be at least 8 characters long');
            return;
        }

        setLoading(true);
        setError('');

        try {
            const res = await fetch(`${API_URL}/auth/reset-password`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ token, newPassword: password })
            });

            if (res.ok) {
                setSuccess(true);
                setTimeout(() => {
                    router.push(loginHref);
                }, 3000);
            } else {
                const data = await res.json().catch(() => ({}));
                setError(data.message || 'Failed to reset password. The link may have expired.');
            }
        } catch {
            setError('Network error. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div
            className={`min-h-screen flex items-center justify-center p-4 bg-[var(--bg-secondary)] ${containerClass} transition-colors duration-700 relative`}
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
                        {isSalesPortal ? 'Sales Password Reset' : 'Create New Password'}
                    </p>
                </div>

                <GlassCard variant={cardVariant} className="animate-fade-in shadow-2xl">
                    {!success ? (
                        <>
                            <div className="mb-6 text-center">
                                <h2 className="text-xl font-bold text-[var(--text-primary)] mb-2">Reset Password</h2>
                                <p className="text-sm text-[var(--text-secondary)]">
                                    Please enter your new password below.
                                </p>
                            </div>

                            <form onSubmit={handleReset} className="space-y-6">
                                <Input
                                    label="New Password"
                                    type="password"
                                    placeholder="••••••••"
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    required
                                    className="bg-[var(--input-bg)] text-[var(--text-primary)] border-[var(--input-border)]"
                                />

                                <Input
                                    label="Confirm New Password"
                                    type="password"
                                    placeholder="••••••••"
                                    value={confirmPassword}
                                    onChange={(e) => setConfirmPassword(e.target.value)}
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
                                    disabled={loading || !token || !password || !confirmPassword}
                                    className="mt-2"
                                    style={isSalesPortal ? { background: '#6D5EF8', backgroundImage: 'none' } : undefined}
                                >
                                    {loading ? 'Resetting...' : 'Reset Password'}
                                </Button>
                            </form>
                        </>
                    ) : (
                        <div className="text-center py-6">
                            <div className={`w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4 ${isSalesPortal ? 'bg-indigo-100 dark:bg-indigo-900/30' : 'bg-green-100 dark:bg-green-900/30'}`}>
                                <CheckCircle className={`w-8 h-8 ${isSalesPortal ? 'text-indigo-600 dark:text-indigo-400' : 'text-green-600 dark:text-green-400'}`} />
                            </div>
                            <h2 className="text-xl font-bold text-[var(--text-primary)] mb-2">Password Reset Successful</h2>
                            <p className="text-sm text-[var(--text-secondary)] mb-6">
                                Your password has been updated. You will be redirected to the login page momentarily.
                            </p>
                            <Button
                                variant="primary"
                                fullWidth
                                onClick={() => router.push(loginHref)}
                                style={isSalesPortal ? { backgroundColor: '#6D5EF8' } : undefined}
                            >
                                Continue to Login
                            </Button>
                        </div>
                    )}
                </GlassCard>
            </div>
        </div>
    );
}
