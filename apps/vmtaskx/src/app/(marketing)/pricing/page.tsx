'use client';

import { useState } from 'react';
import { useAuthOverlay } from '@/components/marketing/marketing-shell';

type BillingCycle = 'monthly' | 'yearly';

const PRICES = {
  starter: { monthly: 19, yearly: 15 },
  growth: { monthly: 59, yearly: 49 },
  enterprise: { monthly: 149, yearly: 129 },
};

const PLANS: Array<{
  key: keyof typeof PRICES;
  name: string;
  description: string;
  features: string[];
  recommended?: boolean;
}> = [
  {
    key: 'starter',
    name: 'Starter',
    description: 'Essential task management for growing teams.',
    features: ['Up to 10 users', 'Core task boards', 'Basic reporting'],
  },
  {
    key: 'growth',
    name: 'Growth',
    description: 'Advanced workflows with analytics and integrations.',
    features: [
      'Automation rules',
      'Advanced analytics',
      'Integrations and API access',
    ],
    recommended: true,
  },
  {
    key: 'enterprise',
    name: 'Enterprise',
    description: 'Custom controls and support for mission-critical operations.',
    features: [
      'Dedicated support',
      'SLA-backed uptime',
      'Advanced governance controls',
    ],
  },
];

export default function PricingPage() {
  const { openAuth } = useAuthOverlay();
  const [cycle, setCycle] = useState<BillingCycle>('monthly');

  return (
    <div className="space-y-16 pb-24">
      {/* Header Context */}
      <section className="relative rounded-[4rem] border border-white/10 bg-white/[0.02] p-16 overflow-hidden group">
        <div className="absolute top-0 right-0 w-[50%] h-full bg-gradient-to-l from-[var(--brand)]/10 to-transparent blur-[120px] pointer-events-none group-hover:scale-110 transition-transform duration-1000"></div>
        <div className="relative z-10 space-y-4">
          <p className="text-[11px] font-black uppercase tracking-[0.5em] text-[var(--brand)] font-bold mb-4">
            SUBSCRIPTION PROTOCOL
          </p>
          <h1 className="text-5xl font-bold text-white sm:text-7xl tracking-tighter leading-tight">
            Scale your squadron.<br/>Unlock <span className="text-[var(--brand)] font-black">Velocity.</span>
          </h1>
          <p className="mt-8 max-w-2xl text-2xl text-white/50 font-medium leading-relaxed italic">
            Start simple, then orchestrate at enterprise scale with adaptive workflow intelligence and immutable security.
          </p>
        </div>
      </section>

      {/* Cycle Selector */}
      <section className="flex flex-col items-center gap-12">
        <div className="inline-flex items-center gap-8 bg-black/40 border border-white/10 rounded-full px-10 py-5 shadow-2xl">
          <button
            type="button"
            onClick={() => setCycle('monthly')}
            className={`text-[10px] font-black uppercase tracking-[0.3em] transition-all ${cycle === 'monthly' ? 'text-[var(--brand)]' : 'text-white/20 hover:text-white/60'}`}
          >
            Monthly
          </button>
          <button
            type="button"
            onClick={() => setCycle('monthly' === 'monthly' ? 'yearly' : 'monthly')}
            className="relative h-10 w-20 rounded-full border border-white/20 bg-white/5 hover:border-[var(--brand)]/50 transition-colors"
          >
            <div
              className={`absolute top-1 h-7 w-7 rounded-full bg-[var(--brand)] shadow-[0_0_15px_var(--brand)] transition-all duration-500 ${
                cycle === 'yearly' ? 'left-[46px]' : 'left-1'
              }`}
            />
          </button>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setCycle('yearly')}
              className={`text-[10px] font-black uppercase tracking-[0.3em] transition-all ${cycle === 'yearly' ? 'text-[var(--brand)]' : 'text-white/20 hover:text-white/60'}`}
            >
              Yearly
            </button>
            <span className="rounded-full bg-[var(--brand)]/10 border border-[var(--brand)]/30 px-4 py-1.5 text-[9px] font-black uppercase text-[var(--brand)] tracking-widest shadow-2xl">
              SAVINGS ACTIVE
            </span>
          </div>
        </div>

        {/* Pricing Grid */}
        <div className="grid gap-10 lg:grid-cols-3 w-full max-w-[1400px]">
          {PLANS.map((plan) => {
            const amount = PRICES[plan.key][cycle];
            return (
              <article
                key={plan.name}
                className={`group relative rounded-[3.5rem] border p-12 transition-all duration-500 hover:translate-y-[-10px] ${
                  plan.recommended
                    ? 'border-[var(--brand)]/30 bg-[var(--brand)]/5 shadow-[0_40px_100px_rgba(13,159,127,0.15)]'
                    : 'border-white/10 bg-white/[0.02] shadow-2xl'
                }`}
              >
                {plan.recommended && (
                  <div className="absolute top-0 right-12 translate-y-[-50%] px-8 py-3 rounded-full bg-[var(--brand)] text-white text-[9px] font-black uppercase tracking-widest shadow-[0_15px_30px_rgba(13,159,127,0.4)]">
                    PRIMARY SELECTION
                  </div>
                )}
                
                <h3 className="text-[11px] font-black uppercase tracking-[0.4em] text-white/30 mb-8 group-hover:text-[var(--brand)] transition-colors">{plan.name} Protocol</h3>
                
                <p className="text-5xl font-bold text-white tracking-tighter mb-4">
                  ${amount}<span className="text-xl text-white/30 ml-2">/unit</span>
                </p>
                <p className="text-xs font-bold text-white/40 uppercase tracking-widest italic mb-8">
                  Billed {cycle} annually
                </p>

                <p className="text-lg text-white/50 font-medium leading-relaxed mb-10 min-h-[60px]">
                  {plan.description}
                </p>

                <ul className="space-y-6 mb-12 border-t border-white/5 pt-10">
                  {plan.features.map((item) => (
                    <li key={item} className="flex items-center gap-4 text-sm font-bold text-white/70">
                      <div className="w-1.5 h-1.5 rounded-full bg-[var(--brand)]"></div>
                      {item}
                    </li>
                  ))}
                </ul>

                <button
                  type="button"
                  onClick={() => openAuth('signup')}
                  className={`w-full py-6 rounded-[2rem] text-xs font-black uppercase tracking-[0.2em] transition-all ${
                    plan.recommended
                      ? 'bg-[var(--brand)] text-white shadow-[0_30px_60px_rgba(13,159,127,0.3)] hover:scale-105 active:scale-95'
                      : 'bg-white/10 text-white/70 hover:bg-white/20 hover:text-white border border-white/10'
                  }`}
                >
                  Initiate {plan.name} Cluster
                </button>
              </article>
            );
          })}
        </div>
      </section>

      {/* Enterprise CTA */}
      <section className="rounded-[4rem] border border-white/10 bg-white/[0.03] p-20 text-center relative overflow-hidden group">
        <div className="absolute inset-0 bg-gradient-to-tr from-[var(--brand)]/10 via-transparent to-[var(--brand-strong)]/5 blur-[120px] pointer-events-none group-hover:scale-110 transition-transform duration-1000"></div>
        <div className="relative z-10 space-y-10">
          <h2 className="text-4xl font-bold text-white tracking-tighter sm:text-6xl">Need custom <span className="text-[var(--brand)] font-black">enterprise</span> terms?</h2>
          <p className="mx-auto max-w-2xl text-xl text-white/40 font-medium leading-relaxed italic">
            We architect dedicated clusters, compliance workflows, and mission-critical SLA plans for global organizations.
          </p>
          <button
            type="button"
            onClick={() => openAuth('login')}
            className="rounded-[2.5rem] border border-[var(--brand)]/40 bg-[var(--brand)]/10 px-16 py-8 text-[11px] font-black uppercase tracking-[0.4em] text-[var(--brand)] hover:bg-[var(--brand)] hover:text-white shadow-[0_40px_80px_rgba(13,159,127,0.3)] transition-all"
          >
            Secure Consultation
          </button>
        </div>
      </section>
    </div>
  );
}
