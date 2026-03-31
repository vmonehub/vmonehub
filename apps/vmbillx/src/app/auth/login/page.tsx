'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { GlassCard } from '@/components/ui/GlassCard';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { seedSessionIdentityFromToken } from '@/lib/auth/session';

export default function LoginPage() {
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
                body: JSON.stringify({ email, password, portal: 'vmbillx' })
            });

            if (res.ok) {
                const data = await res.json();
                const role = String(data?.user?.role || '');

                if (role === 'SUPER_ADMIN') {
                    const adminPanelUrl = String(process.env.NEXT_PUBLIC_ADMIN_PANEL_URL || '').trim();
                    if (adminPanelUrl) {
                        window.location.href = `${adminPanelUrl.replace(/\/$/, '')}/admin/login`;
                    } else {
                        alert('Please use the admin panel domain to continue.');
                    }
                    return;
                }
                if (role === 'SALES_EXECUTIVE') {
                    const salesPanelUrl = String(process.env.NEXT_PUBLIC_SALES_PANEL_URL || '').trim();
                    if (salesPanelUrl) {
                        window.location.href = `${salesPanelUrl.replace(/\/$/, '')}/sales/login`;
                    } else {
                        alert('Please use the sales panel domain to continue.');
                    }
                    return;
                }
                if (role !== 'TENANT_ADMIN' && role !== 'TENANT_USER' && role !== 'TENANT_CA') {
                    alert('Access denied for this portal.');
                    return;
                }

                // Normal Shop/Tenant Login
                sessionStorage.removeItem('token');
                sessionStorage.removeItem('user');
                localStorage.setItem('token', data.access_token);
                sessionStorage.setItem('token', data.access_token);
                localStorage.setItem('user', JSON.stringify(data.user));
                sessionStorage.setItem('user', JSON.stringify(data.user));
                seedSessionIdentityFromToken();
                router.replace('/portal/dashboard');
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
        <div className="min-h-[100dvh] flex flex-col flex-1 flex items-center justify-center p-4 bg-[var(--bg-secondary)] portal-fresh transition-colors duration-700 relative">
            <ThemeToggle />
            {/* Background Decor - Fresh Theme */}
            <div className="fixed inset-0 pointer-events-none opacity-100">
                <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-[var(--primary)]/10 rounded-full blur-[100px] -translate-y-1/2 translate-x-1/3" />
                <div className="absolute bottom-0 left-0 w-[600px] h-[600px] bg-[var(--accent)]/10 rounded-full blur-[120px] translate-y-1/3 -translate-x-1/4" />
            </div>

            <div className="w-full max-w-md relative z-10">
                <div className="text-center mb-8">
                    <Link href="/" className="inline-flex flex-col items-center group">
                        <img src="/assets/logo.png" alt="VM BillX" className="w-16 h-16 object-contain mb-4 transition-transform group-hover:scale-105" />
                        <h1 className="text-4xl font-bold mb-2 text-[var(--primary)] transition-colors">VM BillX</h1>
                    </Link>
                    <p className="text-[var(--text-secondary)] font-medium">Partner Login</p>
                </div>

                <GlassCard variant="fresh" className="animate-fade-in shadow-2xl">

                    {/* Removed Role Toggles */}

                    <form onSubmit={handleLogin} className="space-y-6">
                        <Input
                            label="Email"
                            type="text"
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
                            className="bg-[var(--input-bg)] text-[var(--text-primary)] border-[var(--input-border)]"
                        />

                        <Button
                            type="submit"
                            variant="fresh"
                            fullWidth
                            disabled={loading}
                            className="mt-2"
                        >
                            {loading ? 'Signing In...' : 'Login to Partner'}
                        </Button>
                    </form>

                    <div className="mt-8 pt-6 border-t border-[var(--border-primary)] text-center text-sm text-[var(--text-secondary)]">
                        Forgot Password? <a href="/auth/forgot-password" className="font-bold underline text-[var(--primary)] hover:opacity-80 transition-opacity">Reset Password</a>
                    </div>

                    <div className="mt-8 pt-6 border-t border-[var(--border-primary)] text-center text-sm text-[var(--text-secondary)]">
                        Don't have an account? <Link href="/auth/register" className="font-bold cursor-pointer text-[var(--primary)] hover:opacity-80 transition-opacity">Start Free Trial</Link>
                    </div>

                </GlassCard>
            </div>
        </div>
    );
}
