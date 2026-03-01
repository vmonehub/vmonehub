'use client';

import { useState } from 'react';
import PlanAddOnManager from '../settings/components/PlanAddOnManager';

export default function PlansPage() {
    const [density, setDensity] = useState<'compact' | 'expanded'>('expanded');

    return (
        <div className="space-y-5 ap-fade-in">
            {/* Single hero banner with title + density toggle */}
            <div className="admin-hero-banner p-5 md:p-6">
                <div className="relative z-10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div>
                        <p className="text-[11px] uppercase tracking-[0.14em] font-semibold text-white/50 mb-1.5">Admin / Pricing</p>
                        <h1 className="text-2xl md:text-3xl font-black text-white leading-tight">Plans &amp; Pricing</h1>
                        <p className="text-sm text-white/60 mt-1.5">Manage plans, add-ons and plan mapping in one place.</p>
                    </div>
                    {/* Compact / Expanded toggle in the hero */}
                    <div className="flex items-center gap-1 p-1 rounded-xl border border-white/15 bg-white/10 self-start sm:self-auto flex-shrink-0">
                        <button
                            onClick={() => setDensity('expanded')}
                            className={`px-4 py-1.5 text-xs font-bold rounded-lg transition-all ${density === 'expanded' ? 'bg-white text-blue-700 shadow-sm' : 'text-white/70 hover:text-white'}`}
                        >
                            Expanded
                        </button>
                        <button
                            onClick={() => setDensity('compact')}
                            className={`px-4 py-1.5 text-xs font-bold rounded-lg transition-all ${density === 'compact' ? 'bg-white text-blue-700 shadow-sm' : 'text-white/70 hover:text-white'}`}
                        >
                            Compact
                        </button>
                    </div>
                </div>
            </div>
            <PlanAddOnManager density={density} />
        </div>
    );
}

