'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { GlassCard } from '@/components/ui/GlassCard';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { seedSessionIdentityFromToken } from '@/lib/auth/session';

export default function SalesLoginPage() {
    const router = useRouter();
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [loading, setLoading] = useState(false);
    const API_URL = process.env.NEXT_PUBLIC_API_URL || '/api';
    const NETWORK_ERROR_MESSAGE = 'Internet is not available or server is unreachable. Please check your connection.';

    const isConnectivityIssue = (message: string) => {
        const m = message.toLowerCase();
        return (
            m.includes("can't reach database server") ||
            m.includes('p1001') ||
            m.includes('failed to fetch') ||
            m.includes('server is unreachable') ||
            m.includes('service unavailable')
        );
    };

    const parseSafeErrorMessage = async (res: Response) => {
        const raw = await res.text();
        if (!raw) return 'Login Failed';
        try {
            const data = JSON.parse(raw);
            const msg = data?.message;
            if (Array.isArray(msg)) return msg.join(', ');
            if (typeof msg === 'string') return msg;
            return 'Login Failed';
        } catch {
            return 'Login Failed';
        }
    };

    const handleLogin = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);

        try {
            const res = await fetch(`${API_URL}/auth/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, password, portal: 'sales-panel' })
            });

            if (res.ok) {
                const data = await res.json();

                // Strict Sales Check
                if (data.user.role !== 'SALES_EXECUTIVE') {
                    alert('Access Denied: This portal is for Sales Partners only.');
                    return;
                }

                sessionStorage.removeItem('token');
                sessionStorage.removeItem('user');
                localStorage.setItem('token', data.access_token);
                sessionStorage.setItem('token', data.access_token);
                localStorage.setItem('user', JSON.stringify(data.user));
                sessionStorage.setItem('user', JSON.stringify(data.user));
                seedSessionIdentityFromToken();
                router.replace('/sales/dashboard');
            } else {
                const message = await parseSafeErrorMessage(res);
                if (isConnectivityIssue(message) || res.status === 503) {
                    window.dispatchEvent(new CustomEvent('app:network-offline', { detail: { message: NETWORK_ERROR_MESSAGE } }));
                    alert(NETWORK_ERROR_MESSAGE);
                    return;
                }
                alert(message || "Login Failed: Invalid Credentials");
            }
        } catch (err) {
            console.error(err);
            window.dispatchEvent(new CustomEvent('app:network-offline', { detail: { message: NETWORK_ERROR_MESSAGE } }));
            alert(NETWORK_ERROR_MESSAGE);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="h-full min-h-[100dvh] flex flex-col flex-1 items-center justify-center p-4 bg-[var(--bg-secondary)] portal-cosmos transition-colors duration-700 relative">
            <ThemeToggle />

            {/* Background Decor - Cosmos Theme */}
            <div className="fixed inset-0 pointer-events-none opacity-100">
                <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-[var(--primary)]/10 rounded-full blur-[100px] -translate-y-1/2 translate-x-1/3" />
                <div className="absolute bottom-0 left-0 w-[600px] h-[600px] bg-[var(--accent)]/10 rounded-full blur-[120px] translate-y-1/3 -translate-x-1/4" />
            </div>

            <div className="w-full max-w-md relative z-10">
                <div className="text-center mb-8">
                    <h1 className="text-4xl font-bold mb-2 text-indigo-400">VM Sales</h1>
                    <p className="text-[var(--text-secondary)] font-medium">Sales Executive Portal</p>
                </div>

                <GlassCard variant="cosmos" className="animate-fade-in shadow-2xl">
                    <form onSubmit={handleLogin} className="space-y-6">
                        <Input
                            label="Email"
                            type="email"
                            placeholder="Enter your email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            required
                            className="bg-[var(--input-bg)] text-[var(--text-primary)] border-[var(--input-border)]"
                        />

                        <Input
                            label="Password"
                            type="password"
                            placeholder="••••••••"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            required
                            className="bg-[var(--input-bg)] text-[var(--text-primary)] border-[var(--input-border)]"
                        />

                        <Button
                            type="submit"
                            variant="cosmos"
                            fullWidth
                            disabled={loading || !email || !password}
                            className="mt-2"
                            style={{ background: '#4f46e5', backgroundImage: 'none' }}
                        >
                            {loading ? 'Verifying...' : 'Login to Sales'}
                        </Button>
                    </form>

                    <div className="mt-8 pt-6 border-t border-[var(--border-primary)] text-center text-sm text-[var(--text-secondary)]">
                        Forgot Password? <a href="/auth/forgot-password?portal=sales" className="font-bold underline text-indigo-500 hover:opacity-80 transition-opacity">Reset Password</a>
                    </div>
                </GlassCard>
            </div>
        </div>
    );
}
