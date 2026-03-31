'use client';

import { useState } from 'react';
import { motion } from 'framer-motion';
import { useAuthOverlay } from '@/components/marketing/marketing-shell';

type SolutionTab = 'startups' | 'enterprises' | 'agencies';

const SOLUTIONS: Record<
  SolutionTab,
  {
    title: string;
    subtitle: string;
    benefits: string[];
    highlight: string;
  }
> = {
  startups: {
    title: 'Built for startup speed',
    subtitle: 'Ship quickly while staying organized from day one.',
    benefits: [
      'Rapid setup with ready-made workflow templates',
      'Lean task operations for product + engineering teams',
      'Real-time delivery visibility for founders',
    ],
    highlight: 'Launch cycles accelerated by 38%',
  },
  enterprises: {
    title: 'Enterprise-grade operational control',
    subtitle: 'Coordinate large distributed teams with confidence and compliance.',
    benefits: [
      'Role-based governance across business units',
      'Audit trails and reporting for critical workflows',
      'Scalable portfolio views across departments',
    ],
    highlight: 'Multi-team execution with policy controls',
  },
  agencies: {
    title: 'Client-focused agency execution',
    subtitle: 'Manage multiple client workflows without context switching.',
    benefits: [
      'Workspace segmentation per client account',
      'Priority routing by SLA and retainers',
      'Delivery transparency for internal + client stakeholders',
    ],
    highlight: 'One control surface for all client projects',
  },
};

const TAB_LABELS: Array<{ key: SolutionTab; label: string }> = [
  { key: 'startups', label: 'Startups' },
  { key: 'enterprises', label: 'Enterprises' },
  { key: 'agencies', label: 'Agencies' },
];

export default function SolutionsPage() {
  const { openAuth } = useAuthOverlay();
  const [tab, setTab] = useState<SolutionTab>('startups');

  const content = SOLUTIONS[tab];

  return (
    <div className="space-y-12 pb-8">
      <section className="rounded-3xl border border-white/15 bg-slate-900/40 p-8">
        <p className="text-sm uppercase tracking-[0.2em] text-cyan-300/80">
          Solutions
        </p>
        <h1 className="mt-3 text-4xl font-semibold text-white sm:text-5xl">
          VM TaskX adapts to your operating model
        </h1>
        <p className="mt-4 max-w-3xl text-slate-300">
          From early-stage teams to global enterprises, configure a workflow
          system that matches your scale and complexity.
        </p>
      </section>

      <section className="rounded-3xl border border-white/15 bg-slate-900/35 p-6">
        <div className="flex flex-wrap gap-2">
          {TAB_LABELS.map((item) => {
            const selected = tab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setTab(item.key)}
                className={`rounded-xl border px-4 py-2 text-sm font-medium transition ${
                  selected
                    ? 'border-cyan-300/70 bg-cyan-400/20 text-cyan-100'
                    : 'border-white/20 text-slate-300 hover:border-white/40 hover:text-white'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        <motion.div
          key={tab}
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-6 grid gap-6 lg:grid-cols-[1.05fr_0.95fr]"
        >
          <article className="rounded-2xl border border-white/15 bg-slate-950/45 p-6">
            <h2 className="text-3xl font-semibold text-white">{content.title}</h2>
            <p className="mt-3 text-slate-300">{content.subtitle}</p>

            <ul className="mt-6 space-y-2 text-slate-200">
              {content.benefits.map((benefit) => (
                <li key={benefit}>• {benefit}</li>
              ))}
            </ul>
          </article>

          <aside className="rounded-2xl border border-white/15 bg-slate-950/45 p-6">
            <p className="text-xs uppercase tracking-[0.18em] text-cyan-300/80">
              Solution Highlight
            </p>
            <div className="mt-4 rounded-2xl border border-cyan-300/40 bg-cyan-500/10 p-5">
              <p className="text-xl font-semibold text-cyan-100">{content.highlight}</p>
            </div>

            <div className="mt-5 space-y-3">
              <motion.div
                className="rounded-xl border border-indigo-300/30 bg-indigo-500/10 p-3 text-sm text-indigo-100"
                animate={{ x: [0, 8, 0] }}
                transition={{ duration: 3.8 }}
              >
                Dynamic workload balancing enabled
              </motion.div>
              <motion.div
                className="rounded-xl border border-purple-300/30 bg-purple-500/10 p-3 text-sm text-purple-100"
                animate={{ x: [8, 0, 8] }}
                transition={{ duration: 4.3 }}
              >
                Team-level visibility synced with leadership dashboards
              </motion.div>
            </div>
          </aside>
        </motion.div>
      </section>

      <section className="rounded-3xl border border-white/20 p-8 text-center">
        <h2 className="text-3xl font-semibold text-white">
          Find the right VM TaskX setup for your team
        </h2>
        <p className="mx-auto mt-3 max-w-2xl text-slate-300">
          Start with proven templates and evolve to custom operating models.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => openAuth('signup')}
            className="hero-btn-glow rounded-2xl border border-cyan-300/70 bg-gradient-to-r from-indigo-500 via-purple-500 to-teal-400 px-6 py-3 font-semibold text-white"
          >
            Start Free
          </button>
          <button
            type="button"
            onClick={() => openAuth('login')}
            className="rounded-2xl border border-white/35 px-6 py-3 font-semibold text-white hover:border-cyan-300/70"
          >
            Book Demo
          </button>
        </div>
      </section>
    </div>
  );
}
