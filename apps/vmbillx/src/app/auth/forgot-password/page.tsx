'use client';

import React, { useState, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { ArrowLeft, Mail } from 'lucide-react';

function ForgotPasswordPageContent() {
    const searchParams = useSearchParams();
    const [email, setEmail] = useState('');
    const [loading, setLoading] = useState(false);
    const [submitted, setSubmitted] = useState(false);
    const [error, setError] = useState('');
    const API_URL = process.env.NEXT_PUBLIC_API_URL || '/api';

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
        <div className="w-full animate-fade-in w-full max-w-md mx-auto">
            <div className="text-center mb-10">
                <Link href="/">
                    <img src="/assets/logo.png" alt="VM BillX" className="w-16 h-16 object-contain mb-4 mx-auto transition-transform hover:scale-105" />
                    <h1 className={`text-3xl font-bold mb-2 transition-colors ${isSalesPortal ? 'text-teal-600' : 'text-slate-900'}`}>VM BillX</h1>
                </Link>
                <p className="text-slate-500 font-medium">
                    {isSalesPortal ? 'Sales Password Recovery' : 'Password Recovery'}
                </p>
            </div>

            <div className="mb-6">
                <Link href={loginHref} className="inline-flex items-center text-sm font-medium text-slate-500 hover:text-teal-600 transition-colors">
                    <ArrowLeft size={16} className="mr-1" /> Back to Login
                </Link>
            </div>

            {!submitted ? (
                <>
                    <div className="mb-6">
                        <h2 className="text-xl font-bold text-slate-900 mb-2">Forgot Password?</h2>
                        <p className="text-sm text-slate-500">
                            Enter the email address associated with your account and we&apos;ll send you a link to reset your password.
                        </p>
                    </div>

                    <form onSubmit={handleReset} className="space-y-5">
                        <Input
                            label="Email Address"
                            type="email"
                            placeholder="Enter your email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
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
                            disabled={loading || !email}
                            className="mt-4 py-3 text-base shadow-lg shadow-teal-500/20"
                            style={isSalesPortal ? { background: '#4f46e5', boxShadow: '0 10px 15px -3px rgba(79, 70, 229, 0.2)' } : undefined}
                        >
                            {loading ? 'Sending Link...' : 'Send Reset Link'}
                        </Button>
                    </form>
                </>
            ) : (
                <div className="text-center py-6">
                    <div className={`w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-6 ${isSalesPortal ? 'bg-teal-50' : 'bg-teal-50'}`}>
                        <Mail className={`w-8 h-8 ${isSalesPortal ? 'text-teal-600' : 'text-teal-600'}`} />
                    </div>
                    <h2 className="text-xl font-bold text-slate-900 mb-2">Check your inbox</h2>
                    <p className="text-sm text-slate-500 mb-8">
                        We&apos;ve sent a password reset link to <span className="font-semibold text-slate-900">{email}</span>.
                        Please check your email and follow the instructions.
                    </p>
                    <Button
                        variant="outline"
                        fullWidth
                        onClick={() => setSubmitted(false)}
                        className="py-3 text-base"
                    >
                        Try another email
                    </Button>
                </div>
            )}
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
