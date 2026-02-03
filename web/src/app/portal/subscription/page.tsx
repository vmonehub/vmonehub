'use client';
import React from 'react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';

export default function SubscriptionPage() {
    return (
        <div className="space-y-6">
            <h1 className="heading-2 text-[var(--text-primary)]">Choose Your Plan</h1>
            <p className="body-regular text-[var(--text-secondary)]">Upgrade your account to unlock full features.</p>

            {/* Grid Layout for Plans */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mt-8">

                {/* 1. Starter Plan */}
                <Card className="p-6 border border-[var(--card-border)] hover:border-[var(--primary)] transition-all flex flex-col h-full">
                    <h3 className="heading-3 mb-2">Starter</h3>
                    <p className="text-3xl font-bold mb-4">₹199<span className="text-sm font-normal text-[var(--text-muted)]">/mo</span></p>
                    <div className="flex-1">
                        <ul className="space-y-2 mb-6 text-sm text-[var(--text-secondary)]">
                            <li>✅ 1 User, 1 Branch</li>
                            <li>✅ 500 Invoices/month</li>
                            <li>✅ GST & Non-GST Billing</li>
                            <li>✅ Basic Inventory</li>
                            <li>✅ Offline Billing</li>
                        </ul>
                    </div>
                    <Button variant="secondary" className="w-full mt-auto">Select Starter</Button>
                </Card>

                {/* 2. Standard Plan */}
                <Card className="p-6 border-2 border-[var(--primary)] relative flex flex-col h-full shadow-lg shadow-[var(--primary)]/10">
                    <div className="absolute top-0 right-0 bg-[var(--primary)] text-white text-xs px-2 py-1 rounded-bl font-medium">Popular</div>
                    <h3 className="heading-3 mb-2">Standard</h3>
                    <p className="text-3xl font-bold mb-4">₹399<span className="text-sm font-normal text-[var(--text-muted)]">/mo</span></p>
                    <div className="flex-1">
                        <ul className="space-y-2 mb-6 text-sm text-[var(--text-secondary)]">
                            <li>✅ 2 Users, 1 Branch</li>
                            <li>✅ 1500 Invoices/month</li>
                            <li>✅ Everyting in Starter</li>
                            <li>✅ Advanced Inventory</li>
                            <li>✅ Client Management</li>
                            <li>✅ Low Stock Alerts</li>
                        </ul>
                    </div>
                    <Button className="w-full mt-auto">Select Standard</Button>
                </Card>

                {/* 3. Premium Plan */}
                <Card className="p-6 border border-[var(--card-border)] hover:border-[var(--accent)] transition-all flex flex-col h-full">
                    <h3 className="heading-3 mb-2">Premium</h3>
                    <p className="text-3xl font-bold mb-4">₹799<span className="text-sm font-normal text-[var(--text-muted)]">/mo</span></p>
                    <div className="flex-1">
                        <ul className="space-y-2 mb-6 text-sm text-[var(--text-secondary)]">
                            <li>✅ 2 Users, 2 Branches</li>
                            <li>✅ 5000 Invoices/month</li>
                            <li>✅ Everything in Standard</li>
                            <li>✅ Role-Based Access</li>
                            <li>✅ Expense Module</li>
                            <li>✅ WhatsApp Bill</li>
                        </ul>
                    </div>
                    <Button variant="secondary" className="w-full mt-auto">Select Premium</Button>
                </Card>

                {/* 4. Enterprise Plan */}
                <Card className="p-6 border border-[var(--card-border)] bg-[var(--card-bg)]/50 hover:bg-[var(--card-bg)] transition-all flex flex-col h-full">
                    <h3 className="heading-3 mb-2 text-[var(--accent)]">Enterprise</h3>
                    <p className="text-3xl font-bold mb-4">₹1499<span className="text-sm font-normal text-[var(--text-muted)]">/mo</span></p>
                    <div className="flex-1">
                        <ul className="space-y-2 mb-6 text-sm text-[var(--text-secondary)]">
                            <li>✅ 5 Users, 3 Branches</li>
                            <li>✅ Unlimited Invoices</li>
                            <li>✅ Everything in Premium</li>
                            <li>✅ Custom Dashboard</li>
                            <li>✅ Purchase Management</li>
                            <li>✅ Dedicated Manager</li>
                        </ul>
                    </div>
                    <Button variant="primary" className="w-full mt-auto bg-[var(--accent)] hover:bg-[var(--accent)]/90 text-white">Select Enterprise</Button>
                </Card>

            </div>
        </div>
    );
}
