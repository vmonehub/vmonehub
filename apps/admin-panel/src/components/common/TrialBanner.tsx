'use client';
import React from 'react';
import { Clock, AlertTriangle } from 'lucide-react';
import Link from 'next/link';

interface TrialBannerProps {
    trialEndDate: string | Date; // ISO string or Date object
    isTrial?: boolean;
}

export function TrialBanner({ trialEndDate, isTrial = true }: TrialBannerProps) {
    if (!isTrial) return null;

    const expiry = new Date(trialEndDate);
    const now = new Date();
    const daysLeft = Math.ceil((expiry.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    const isExpired = daysLeft < 0;

    if (isExpired) {
        return (
            <div className="bg-red-600 text-white px-4 py-2 flex items-center justify-between shadow-md">
                <div className="flex items-center gap-2">
                    <AlertTriangle size={18} className="animate-pulse" />
                    <span className="font-medium text-sm md:text-base">
                        Trial Expired! Your account features are limited.
                    </span>
                </div>
                <Link
                    href="/portal/subscription"
                    className="bg-white text-red-600 px-3 py-1 rounded text-xs md:text-sm font-bold hover:bg-red-50 transition-colors"
                >
                    Upgrade Now
                </Link>
            </div>
        );
    }

    return (
        <div className="bg-indigo-600/90 backdrop-blur text-white px-4 py-2 flex items-center justify-between shadow-sm z-50">
            <div className="flex items-center gap-2">
                <Clock size={16} />
                <span className="text-sm">
                    Trial Active – Expiring on {expiry.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })} ({daysLeft} days left)
                </span>
            </div>
            <Link
                href="/portal/subscription"
                className="hidden md:block bg-white/20 hover:bg-white/30 px-3 py-1 rounded text-xs transition-colors"
            >
                Choose Plan
            </Link>
        </div>
    );
}
