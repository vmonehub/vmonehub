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
    <div className="space-y-12 pb-8">
      <section className="rounded-3xl border border-white/15 bg-slate-900/40 p-8">
        <p className="text-sm uppercase tracking-[0.2em] text-cyan-300/80">
          Pricing
        </p>
        <h1 className="mt-3 text-4xl font-semibold text-white sm:text-5xl">
          Flexible plans for every stage
        </h1>
        <p className="mt-4 max-w-3xl text-slate-300">
          Start simple, then scale with advanced workflow intelligence and
          enterprise controls.
        </p>
      </section>

      <section className="rounded-3xl border border-white/15 bg-slate-900/35 p-6">
        <div className="flex items-center justify-center gap-4">
          <span
            className={`text-sm ${cycle === 'monthly' ? 'text-white' : 'text-slate-300'}`}
          >
            Monthly
          </span>
          <button
            type="button"
            onClick={() =>
              setCycle((current) =>
                current === 'monthly' ? 'yearly' : 'monthly',
              )
            }
            className="relative h-8 w-16 rounded-full border border-white/25 bg-slate-800/80"
          >
            <span
              className={`absolute top-0.5 h-6 w-6 rounded-full bg-gradient-to-r from-indigo-500 via-purple-500 to-teal-400 transition-all ${
                cycle === 'yearly' ? 'left-[34px]' : 'left-1'
              }`}
            />
          </button>
          <span className={`text-sm ${cycle === 'yearly' ? 'text-white' : 'text-slate-300'}`}>
            Yearly
          </span>
          <span className="rounded-full border border-cyan-300/40 bg-cyan-400/15 px-3 py-1 text-xs text-cyan-100">
            Save up to 20%
          </span>
        </div>

        <div className="mt-8 grid gap-4 lg:grid-cols-3">
          {PLANS.map((plan) => {
            const amount = PRICES[plan.key][cycle];
            return (
              <article
                key={plan.name}
                className={`rounded-2xl border p-5 transition duration-300 hover:scale-[1.02] ${
                  plan.recommended
                    ? 'border-cyan-300/55 bg-cyan-500/10 shadow-[0_0_34px_rgba(45,212,191,0.18)]'
                    : 'border-white/20 bg-slate-900/55'
                }`}
              >
                {plan.recommended ? (
                  <span className="mb-2 inline-flex rounded-full border border-cyan-300/45 bg-cyan-400/15 px-2 py-1 text-[11px] text-cyan-100">
                    Recommended
                  </span>
                ) : null}
                <h2 className="text-2xl font-semibold text-white">{plan.name}</h2>
                <p className="mt-2 text-slate-300">{plan.description}</p>
                <p className="mt-5 text-4xl font-semibold text-white">
                  ${amount}
                  <span className="text-base font-medium text-slate-300">/user</span>
                </p>
                <p className="text-sm text-slate-400">
                  billed {cycle === 'monthly' ? 'monthly' : 'yearly'}
                </p>
                <ul className="mt-5 space-y-2 text-sm text-slate-200">
                  {plan.features.map((item) => (
                    <li key={item}>• {item}</li>
                  ))}
                </ul>
                <button
                  type="button"
                  onClick={() => openAuth('signup')}
                  className={`mt-6 w-full rounded-xl border px-4 py-2 font-semibold text-white ${
                    plan.recommended
                      ? 'hero-btn-glow border-cyan-300/70 bg-gradient-to-r from-indigo-500 via-purple-500 to-teal-400'
                      : 'border-white/35 hover:border-cyan-300/70'
                  }`}
                >
                  Choose {plan.name}
                </button>
              </article>
            );
          })}
        </div>
      </section>

      <section className="rounded-3xl border border-white/20 p-8 text-center">
        <h2 className="text-3xl font-semibold text-white">Need custom enterprise terms?</h2>
        <p className="mx-auto mt-3 max-w-2xl text-slate-300">
          We support dedicated architecture, compliance workflows, and custom SLA plans.
        </p>
        <button
          type="button"
          onClick={() => openAuth('login')}
          className="mt-6 rounded-2xl border border-white/35 px-6 py-3 font-semibold text-white hover:border-cyan-300/70"
        >
          Talk to Sales
        </button>
      </section>
    </div>
  );
}
