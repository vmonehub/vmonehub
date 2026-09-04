'use client';

import React, { Suspense, useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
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
        <div className="w-full text-center py-10 text-slate-500">
            Loading reset link...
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

    const API_URL = process.env.NEXT_PUBLIC_API_URL || '/api';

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
        <div className="w-full animate-fade-in w-full max-w-md mx-auto">
            <div className="text-center mb-10">
                <Link href="/">
                    <img src="/assets/logo.png" alt="VM BillX" className="w-16 h-16 object-contain mb-4 mx-auto transition-transform hover:scale-105" />
                    <h1 className={`text-3xl font-bold mb-2 transition-colors ${isSalesPortal ? 'text-teal-600' : 'text-slate-900'}`}>VM BillX</h1>
                </Link>
                <p className="text-slate-500 font-medium">
                    {isSalesPortal ? 'Sales Password Reset' : 'Create New Password'}
                </p>
            </div>

            {!success ? (
                <>
                    <div className="mb-6 text-center">
                        <h2 className="text-xl font-bold text-slate-900 mb-2">Reset Password</h2>
                        <p className="text-sm text-slate-500">
                            Please enter your new password below.
                        </p>
                    </div>

                    <form onSubmit={handleReset} className="space-y-5">
                        <Input
                            label="New Password"
                            type="password"
                            placeholder="••••••••"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            required
                            className="bg-slate-50 text-slate-900 border-slate-200"
                        />

                        <Input
                            label="Confirm New Password"
                            type="password"
                            placeholder="••••••••"
                            value={confirmPassword}
                            onChange={(e) => setConfirmPassword(e.target.value)}
                            required
                            className="bg-slate-50 text-slate-900 border-slate-200"
                        />

                        {error && (
                            <div className="p-3 bg-red-50 text-red-600 text-sm rounded-lg border border-red-100">
                                {error}
                            </div>
                        )}

                        <Button
                            type="submit"
                            variant="primary"
                            fullWidth
                            disabled={loading || !token || !password || !confirmPassword}
                            className="mt-4 py-3 text-base shadow-lg shadow-teal-500/20"
                            style={isSalesPortal ? { background: '#4f46e5', boxShadow: '0 10px 15px -3px rgba(79, 70, 229, 0.2)' } : undefined}
                        >
                            {loading ? 'Resetting...' : 'Reset Password'}
                        </Button>
                    </form>
                </>
            ) : (
                <div className="text-center py-6">
                    <div className={`w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-6 ${isSalesPortal ? 'bg-teal-50' : 'bg-teal-50'}`}>
                        <CheckCircle className={`w-8 h-8 ${isSalesPortal ? 'text-teal-600' : 'text-teal-600'}`} />
                    </div>
                    <h2 className="text-xl font-bold text-slate-900 mb-2">Password Reset Successful</h2>
                    <p className="text-sm text-slate-500 mb-8">
                        Your password has been updated. You will be redirected to the login page momentarily.
                    </p>
                    <Button
                        variant="primary"
                        fullWidth
                        onClick={() => router.push(loginHref)}
                        className="py-3 text-base"
                        style={isSalesPortal ? { backgroundColor: '#4f46e5' } : undefined}
                    >
                        Continue to Login
                    </Button>
                </div>
            )}
        </div>
    );
}
