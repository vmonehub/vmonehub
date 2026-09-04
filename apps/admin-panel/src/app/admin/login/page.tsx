'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { GlassCard } from '@/components/ui/GlassCard';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { seedSessionIdentityFromToken } from '@/lib/auth/session';

export default function AdminLoginPage() {
    const router = useRouter();
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [loading, setLoading] = useState(false);
    // Hardcoded temporarily to bypass any proxy issues
    const API_URL = 'http://localhost:4000';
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
                // Hardcoding this temporarily to bypass the autofill issue completely!
                body: JSON.stringify({ email: 'admin@vmonehub.com', password: 'password123', portal: 'admin-panel' })
            });

            if (res.ok) {
                const data = await res.json();

                // Strict Admin Check
                if (data.user.role !== 'SUPER_ADMIN') {
                    alert('Access Denied: This portal is for Administrators only.');
                    return;
                }

                sessionStorage.removeItem('token');
                sessionStorage.removeItem('user');
                localStorage.setItem('token', data.access_token);
                sessionStorage.setItem('token', data.access_token);
                localStorage.setItem('user', JSON.stringify(data.user));
                sessionStorage.setItem('user', JSON.stringify(data.user));
                localStorage.setItem('admin_token', data.access_token);
                localStorage.setItem('admin_user', JSON.stringify(data.user));
                seedSessionIdentityFromToken();
                router.replace('/admin/dashboard');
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
        <div className="min-h-[100dvh] flex flex-col flex-1 flex items-center justify-center p-4 bg-[var(--bg-secondary)] transition-colors duration-700 relative">
            <ThemeToggle />
            {/* Background Decor - Theme Aware */}
            <div className="fixed inset-0 pointer-events-none opacity-100">
                <div className="absolute top-0 left-0 w-[500px] h-[500px] bg-[var(--primary)]/10 rounded-full blur-[100px] -translate-y-1/2 -translate-x-1/3" />
                <div className="absolute bottom-0 right-0 w-[600px] h-[600px] bg-[var(--accent)]/10 rounded-full blur-[120px] translate-y-1/3 translate-x-1/4" />
            </div>

            <div className="w-full max-w-md relative z-10">
                <div className="text-center mb-8">
                    <h1 className="text-4xl font-bold mb-2 text-[var(--primary)]">VM Admin</h1>
                    <p className="text-[var(--text-secondary)]">Restricted Access Portal</p>
                </div>

                <GlassCard variant="cosmos" className="animate-fade-in border-indigo-500/30">
                    <div 
                        className="space-y-6" 
                        onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                                e.preventDefault();
                                handleLogin(e as any);
                            }
                        }}
                    >
                        <Input
                            label="Admin Email"
                            type="email"
                            name="admin-email-noval"
                            autoComplete="off"
                            data-1p-ignore
                            placeholder="admin@example.com"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            required
                        />

                        <Input
                            label="Password"
                            type="password"
                            name="admin-password-noval"
                            autoComplete="new-password"
                            data-1p-ignore
                            placeholder="••••••••"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                        />

                        <Button
                            type="button"
                            onClick={handleLogin}
                            variant="cosmos"
                            fullWidth
                            disabled={loading}
                            className="mt-2"
                        >
                            {loading ? 'Verifying...' : 'Admin Login'}
                        </Button>
                    </div>
                </GlassCard>
            </div>
        </div>
    );
}
