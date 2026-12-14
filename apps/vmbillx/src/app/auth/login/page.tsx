'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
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
                const globalRole = String(data?.user?.globalRole || '');
                const appAccess: string[] = data?.user?.appAccess || [];

                if (globalRole === 'SUPER_ADMIN') {
                    const adminPanelUrl = String(process.env.NEXT_PUBLIC_ADMIN_PANEL_URL || '').trim();
                    if (adminPanelUrl) {
                        window.location.href = `${adminPanelUrl.replace(/\/$/, '')}/admin/login`;
                    } else {
                        alert('Please use the admin panel domain to continue.');
                    }
                    return;
                }
                if (globalRole === 'SALES_EXECUTIVE') {
                    const salesPanelUrl = String(process.env.NEXT_PUBLIC_SALES_PANEL_URL || '').trim();
                    if (salesPanelUrl) {
                        window.location.href = `${salesPanelUrl.replace(/\/$/, '')}/sales/login`;
                    } else {
                        alert('Please use the sales panel domain to continue.');
                    }
                    return;
                }
                if (!appAccess.includes('vmbillx')) {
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
        <div className="w-full animate-fade-in">
            <div className="text-center mb-10">
                <Link href="/" className="inline-flex flex-col items-center group">
                    <img src="/assets/logo.png" alt="VM BillX" className="w-16 h-16 object-contain mb-4 transition-transform group-hover:scale-105" />
                    <h1 className="text-3xl font-bold mb-2 text-slate-900">VM BillX</h1>
                </Link>
                <p className="text-slate-500 font-medium">Welcome back! Please login to your account.</p>
            </div>

            <form onSubmit={handleLogin} className="space-y-5">
                <Input
                    label="Email"
                    type="text"
                    placeholder="Enter your email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    className="bg-slate-50 text-slate-900 border-slate-200"
                />

                <Input
                    label="Password"
                    type="password"
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="bg-slate-50 text-slate-900 border-slate-200"
                />

                <Button
                    type="submit"
                    variant="primary"
                    fullWidth
                    disabled={loading}
                    className="mt-4 py-3 text-base shadow-lg shadow-teal-500/20"
                >
                    {loading ? 'Signing In...' : 'Login'}
                </Button>
            </form>

            <div className="mt-8 pt-6 border-t border-slate-100 text-center text-sm text-slate-500">
                Forgot Password? <Link href="/auth/forgot-password" className="font-bold underline text-teal-600 hover:opacity-80 transition-opacity">Reset Password</Link>
            </div>

            <div className="mt-4 text-center text-sm text-slate-500">
                Don't have an account? <Link href="/auth/register" className="font-bold cursor-pointer text-teal-600 hover:opacity-80 transition-opacity">Start Free Trial</Link>
            </div>
        </div>
    );
}
