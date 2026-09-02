'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { GlassCard } from '@/components/ui/GlassCard';
import { seedSessionIdentityFromToken } from '@/lib/auth/session';

interface MarketingAuthModalProps {
    mode: 'login' | 'register';
    setMode: (mode: 'login' | 'register') => void;
    onClose: () => void;
}

export default function MarketingAuthModal({ mode, setMode, onClose }: MarketingAuthModalProps) {
    const router = useRouter();
    const [name, setName] = useState('');
    const [email, setEmail] = useState('');
    const [phone, setPhone] = useState('');
    const [password, setPassword] = useState('');
    const [loading, setLoading] = useState(false);
    const [errorMsg, setErrorMsg] = useState('');

    const API_URL = process.env.NEXT_PUBLIC_API_URL || '/api';
    const NETWORK_ERROR_MESSAGE = 'Internet is not available or server is unreachable. Please check your connection.';

    useEffect(() => {
        const handleEsc = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose();
        };
        window.addEventListener('keydown', handleEsc);
        return () => window.removeEventListener('keydown', handleEsc);
    }, [onClose]);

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

    const parseSafeErrorMessage = async (res: Response, fallback: string) => {
        const raw = await res.text();
        if (!raw) return fallback;
        try {
            const data = JSON.parse(raw);
            const msg = data?.message;
            if (Array.isArray(msg)) return msg.join(', ');
            if (typeof msg === 'string') return msg;
            return fallback;
        } catch {
            return fallback;
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setErrorMsg('');

        try {
            if (mode === 'register') {
                const regRes = await fetch(`${API_URL}/auth/register`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ name, email, password, phone, role: 'TENANT_ADMIN', productCode: 'VMBILLX' })
                });

                if (!regRes.ok) {
                    const message = await parseSafeErrorMessage(regRes, 'Registration Failed');
                    setErrorMsg(message);
                    setLoading(false);
                    return;
                }
            }

            // Perform Login (either after register or direct)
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
                        setErrorMsg('Please use the admin panel domain to continue.');
                    }
                    setLoading(false);
                    return;
                }
                if (role === 'SALES_EXECUTIVE') {
                    const salesPanelUrl = String(process.env.NEXT_PUBLIC_SALES_PANEL_URL || '').trim();
                    if (salesPanelUrl) {
                        window.location.href = `${salesPanelUrl.replace(/\/$/, '')}/sales/login`;
                    } else {
                        setErrorMsg('Please use the sales panel domain to continue.');
                    }
                    setLoading(false);
                    return;
                }
                if (role !== 'TENANT_ADMIN' && role !== 'TENANT_USER' && role !== 'TENANT_CA') {
                    setErrorMsg('Access denied for this portal.');
                    setLoading(false);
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
                router.push('/portal/dashboard');
            } else {
                const message = await parseSafeErrorMessage(res, "Invalid Credentials");
                if (isConnectivityIssue(message) || res.status === 503) {
                    window.dispatchEvent(new CustomEvent('app:network-offline', { detail: { message: NETWORK_ERROR_MESSAGE } }));
                    setErrorMsg(NETWORK_ERROR_MESSAGE);
                } else {
                    setErrorMsg(message);
                }
            }
        } catch (err) {
            console.error(err);
            window.dispatchEvent(new CustomEvent('app:network-offline', { detail: { message: NETWORK_ERROR_MESSAGE } }));
            setErrorMsg(NETWORK_ERROR_MESSAGE);
        } finally {
            if (mode === 'register' && errorMsg === '') {
                // Keep loading true while redirecting
            } else {
                setLoading(false);
            }
        }
    };

    return (
        <div className="fixed inset-0 z-[999] flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-md animate-in fade-in duration-300">
            {/* Background Decor */}
            <div className="fixed inset-0 pointer-events-none opacity-100">
                <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-teal-500/10 rounded-full blur-[100px] -translate-y-1/2 translate-x-1/3" />
                <div className="absolute bottom-0 left-0 w-[600px] h-[600px] bg-emerald-500/10 rounded-full blur-[120px] translate-y-1/3 -translate-x-1/4" />
            </div>

            <div className="w-full max-w-md relative z-10 animate-in slide-in-from-bottom-4 duration-300">
                <GlassCard variant="fresh" className="relative shadow-2xl bg-background/95 border-border">
                    <button 
                        onClick={onClose}
                        className="absolute top-4 right-4 p-2 rounded-full hover:bg-slate-100 text-muted transition-colors z-20"
                    >
                        <X className="w-5 h-5" />
                    </button>

                    <div className="text-center mb-8 px-4 pt-4">
                        <img src="/assets/logo.png" alt="VM BillX" className="w-14 h-14 object-contain mx-auto mb-4" />
                        <h1 className="text-3xl font-bold mb-1 text-foreground">VM BillX</h1>
                        <p className="text-muted font-medium">
                            {mode === 'login' ? 'Partner Login' : 'Start your 7-Day Free Trial'}
                        </p>
                    </div>

                    <div className="px-6 pb-8">
                        {/* Mode Toggle Tabs */}
                        <div className="flex bg-slate-100 p-1 rounded-xl mb-6">
                            <button
                                type="button"
                                onClick={() => { setMode('login'); setErrorMsg(''); }}
                                className={`flex-1 py-2 text-sm font-bold rounded-lg transition-all ${mode === 'login' ? 'bg-teal-600 text-white shadow-md' : 'text-muted hover:text-foreground'}`}
                            >
                                Sign In
                            </button>
                            <button
                                type="button"
                                onClick={() => { setMode('register'); setErrorMsg(''); }}
                                className={`flex-1 py-2 text-sm font-bold rounded-lg transition-all ${mode === 'register' ? 'bg-teal-600 text-white shadow-md' : 'text-muted hover:text-foreground'}`}
                            >
                                Create Account
                            </button>
                        </div>

                        {errorMsg && (
                            <div className="mb-6 p-4 bg-rose-50 border border-rose-200 rounded-xl">
                                <p className="text-sm text-rose-600 font-medium text-center">{errorMsg}</p>
                            </div>
                        )}

                        <form onSubmit={handleSubmit} className="space-y-4">
                            {mode === 'register' && (
                                <div className="animate-in fade-in slide-in-from-top-2 duration-300">
                                    <Input
                                        label="Full Name"
                                        type="text"
                                        placeholder="Enter your name"
                                        value={name}
                                        onChange={(e) => setName(e.target.value)}
                                        required
                                        className="bg-background text-foreground border-border"
                                    />
                                </div>
                            )}

                            <Input
                                label="Email Address"
                                type="email"
                                placeholder="you@example.com"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                required
                                className="bg-background text-foreground border-border"
                            />

                            {mode === 'register' && (
                                <div className="animate-in fade-in slide-in-from-top-2 duration-300">
                                    <Input
                                        label="Mobile Number"
                                        type="tel"
                                        placeholder="+91 98765 43210"
                                        value={phone}
                                        onChange={(e) => setPhone(e.target.value)}
                                        required
                                        className="bg-background text-foreground border-border"
                                    />
                                </div>
                            )}

                            <Input
                                label="Password"
                                type="password"
                                placeholder="••••••••"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                required
                                className="bg-background text-foreground border-border"
                            />

                            <Button
                                type="submit"
                                variant="fresh"
                                fullWidth
                                disabled={loading}
                                className="mt-6"
                            >
                                {loading ? (mode === 'login' ? 'Signing In...' : 'Creating Account...') : (mode === 'login' ? 'Login to Partner' : 'Create Account')}
                            </Button>
                        </form>

                        {mode === 'login' && (
                            <div className="mt-6 pt-6 border-t border-slate-100 text-center text-sm text-muted">
                                Forgot Password? <a href="/auth/forgot-password" className="font-bold underline text-teal-600 hover:text-teal-700 transition-colors">Reset Password</a>
                            </div>
                        )}
                    </div>
                </GlassCard>
            </div>
            
            {/* Click outside to close */}
            <div className="absolute inset-0 z-0" onClick={onClose} />
        </div>
    );
}
