'use client';
import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { seedSessionIdentityFromToken } from '@/lib/auth/session';

export default function RegisterPage() {
    const router = useRouter();
    const [name, setName] = useState('');
    const [email, setEmail] = useState('');
    const [phone, setPhone] = useState('');
    const [password, setPassword] = useState('');
    const [loading, setLoading] = useState(false);
    const [errorMsg, setErrorMsg] = useState('');

    const API_URL = process.env.NEXT_PUBLIC_API_URL || '/api';
    const NETWORK_ERROR_MESSAGE = 'Internet is not available or server is unreachable.';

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

    const handleRegister = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setErrorMsg('');

        try {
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

            // Perform Login immediately after register
            const res = await fetch(`${API_URL}/auth/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, password, portal: 'vmbillx' })
            });

            if (res.ok) {
                const data = await res.json();
                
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
                const message = await parseSafeErrorMessage(res, "Login failed after registration");
                setErrorMsg(message);
                setLoading(false);
            }
        } catch (err) {
            console.error(err);
            setErrorMsg(NETWORK_ERROR_MESSAGE);
            setLoading(false);
        }
    };

    return (
        <div className="w-full animate-fade-in w-full max-w-md mx-auto">
            <div className="text-center mb-10">
                <Link href="/" className="inline-flex flex-col items-center group">
                    <img src="/assets/logo.png" alt="VM BillX" className="w-16 h-16 object-contain mb-4 transition-transform group-hover:scale-105" />
                    <h1 className="text-3xl font-bold mb-2 text-slate-900">VM BillX</h1>
                </Link>
                <p className="text-slate-500 font-medium">Start your 7-Day Free Trial</p>
            </div>

            {errorMsg && (
                <div className="mb-6 p-4 bg-rose-50 border border-rose-200 rounded-xl">
                    <p className="text-sm text-rose-600 font-medium text-center">{errorMsg}</p>
                </div>
            )}

            <form onSubmit={handleRegister} className="space-y-4">
                <Input
                    label="Full Name"
                    type="text"
                    placeholder="Enter your name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                    className="bg-slate-50 text-slate-900 border-slate-200"
                />

                <Input
                    label="Email Address"
                    type="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    className="bg-slate-50 text-slate-900 border-slate-200"
                />

                <Input
                    label="Mobile Number"
                    type="tel"
                    placeholder="+91 98765 43210"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    required
                    className="bg-slate-50 text-slate-900 border-slate-200"
                />

                <Input
                    label="Password"
                    type="password"
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    className="bg-slate-50 text-slate-900 border-slate-200"
                />

                <Button
                    type="submit"
                    variant="primary"
                    fullWidth
                    disabled={loading}
                    className="mt-6 py-3 text-base shadow-lg shadow-teal-500/20"
                >
                    {loading ? 'Creating Account...' : 'Create Account'}
                </Button>
            </form>

            <div className="mt-8 pt-6 border-t border-slate-100 text-center text-sm text-slate-500">
                Already have an account? <Link href="/auth/login" className="font-bold cursor-pointer text-teal-600 hover:opacity-80 transition-opacity">Login here</Link>
            </div>
        </div>
    );
}
