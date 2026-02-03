'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { GlassCard } from '@/components/ui/GlassCard';

export default function LoginPage() {
    const router = useRouter();
    const [role, setRole] = useState<'shop' | 'admin' | 'sales'>('shop');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [loading, setLoading] = useState(false);
    const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

    const isShop = role === 'shop';
    const isSales = role === 'sales';
    const theme = isShop ? 'fresh' : isSales ? 'cosmos' : 'cosmos'; // Sales/Admin share theme for now

    const handleLogin = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);

        try {
            const res = await fetch(`${API_URL}/auth/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, password })
            });

            if (res.ok) {
                const data = await res.json();
                localStorage.setItem('token', data.access_token);
                localStorage.setItem('user', JSON.stringify(data.user)); // Access token payload

                // Redirect based on backend role
                if (data.user.role === 'SUPER_ADMIN') {
                    router.push('/admin/dashboard');
                } else if (data.user.role === 'SALES_EXECUTIVE') {
                    router.push('/sales/dashboard');
                } else {
                    router.push('/portal/dashboard');
                }
            } else {
                const errorData = await res.json();
                alert(errorData.message || "Login Failed: Invalid Credentials");
            }
        } catch (err) {
            console.error(err);
            alert("Login Failed: Server Error");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className={`min-h-screen flex items-center justify-center p-4 transition-colors duration-700 ${isShop ? 'bg-emerald-50' : 'bg-slate-900'}`}>

            {/* Background Decor */}
            <div className={`fixed inset-0 pointer-events-none transition-opacity duration-700 ${isShop ? 'opacity-100' : 'opacity-0'}`}>
                <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-emerald-200 rounded-full blur-[100px] -translate-y-1/2 translate-x-1/3 mix-blend-multiply" />
                <div className="absolute bottom-0 left-0 w-[600px] h-[600px] bg-teal-100 rounded-full blur-[120px] translate-y-1/3 -translate-x-1/4 mix-blend-multiply" />
            </div>

            <div className={`fixed inset-0 pointer-events-none transition-opacity duration-700 ${!isShop ? 'opacity-100' : 'opacity-0'}`}>
                <div className="absolute top-0 left-0 w-[500px] h-[500px] bg-indigo-900 rounded-full blur-[100px] -translate-y-1/2 -translate-x-1/3 mix-blend-screen" />
                <div className="absolute bottom-0 right-0 w-[600px] h-[600px] bg-blue-900 rounded-full blur-[120px] translate-y-1/3 translate-x-1/4 mix-blend-screen" />
            </div>


            <div className="w-full max-w-md relative z-10">
                <div className="text-center mb-8">
                    <Link href="/">
                        <h1 className={`text-4xl font-bold mb-2 transition-colors ${isShop ? 'text-emerald-900' : 'text-white'}`}>VM BillX</h1>
                    </Link>
                    <p className={`transition-colors ${isShop ? 'text-emerald-700' : 'text-slate-400'}`}>Sign in to your account</p>
                </div>

                <GlassCard variant={theme} className="animate-fade-in">

                    {/* Role Toggle */}
                    <div className="flex bg-black/5 p-1 rounded-lg mb-8 relative overflow-hidden">
                        <div
                            className={`absolute inset-y-1 w-[calc(33.33%-4px)] rounded-md shadow-sm transition-all duration-300 ease-out bg-white ${role === 'shop' ? 'left-1' : role === 'sales' ? 'left-[calc(33.33%+4px)]' : 'left-[calc(66.66%+4px)]'}`}
                        />
                        <button
                            onClick={() => setRole('shop')}
                            className={`flex-1 py-2 text-xs font-medium z-10 transition-colors relative ${role === 'shop' ? 'text-emerald-700' : 'text-gray-500 hover:text-gray-900'}`}
                        >
                            Shop Owner
                        </button>
                        <button
                            onClick={() => setRole('sales')}
                            className={`flex-1 py-2 text-xs font-medium z-10 transition-colors relative ${role === 'sales' ? 'text-blue-700' : 'text-gray-500 hover:text-gray-900'}`}
                        >
                            Sales Exec
                        </button>
                        <button
                            onClick={() => setRole('admin')}
                            className={`flex-1 py-2 text-xs font-medium z-10 transition-colors relative ${role === 'admin' ? 'text-indigo-700' : 'text-gray-500 hover:text-gray-900'}`}
                        >
                            Super Admin
                        </button>
                    </div>

                    <form onSubmit={handleLogin} className="space-y-6">
                        <Input
                            label="Email Address / ID"
                            type="text"
                            placeholder="you@company.com or 1/2/3"
                            variant={theme}
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            required
                        />

                        <Input
                            label="Password"
                            type="password"
                            placeholder="••••••••"
                            variant={theme}
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                        />

                        <Button
                            type="submit"
                            variant={theme}
                            fullWidth
                            disabled={loading}
                            className="mt-2"
                        >
                            {loading ? 'Authenticating...' : 'Sign In'}
                        </Button>
                    </form>

                    <div className={`mt-6 text-center text-sm ${isShop ? 'text-gray-500' : 'text-slate-500'}`}>
                        Don't have an account? <span className="font-semibold cursor-pointer">Contact Sales</span>
                    </div>

                </GlassCard>
            </div>
        </div>
    );
}
