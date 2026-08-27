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
    <div className="space-y-20 pb-24 md:space-y-32">
      {/* Header Context */}
      <section className="relative rounded-[4rem] border border-white/10 bg-white/[0.02] p-16 overflow-hidden group">
        <div className="absolute top-0 right-0 w-[50%] h-full bg-gradient-to-l from-[var(--brand)]/10 to-transparent blur-[120px] pointer-events-none group-hover:scale-110 transition-transform duration-1000"></div>
        <div className="relative z-10 space-y-4">
          <p className="text-[11px] font-black uppercase tracking-[0.5em] text-[var(--brand)] font-bold mb-4">
            MISSION ADAPTATION
          </p>
          <h1 className="text-5xl font-bold text-white sm:text-7xl tracking-tighter leading-tight">
            Tailored for your<br/><span className="text-[var(--brand)] font-black">operating</span> model.
          </h1>
          <p className="mt-8 max-w-3xl text-2xl text-white/50 font-medium leading-relaxed italic">
            From hyper-growth squads to global mission clusters, configure a command system that matches your scale and complexity.
          </p>
        </div>
      </section>

      {/* Solutions Browser */}
      <section className="space-y-12">
        <div className="flex flex-wrap items-center justify-center gap-6 bg-black/40 border border-white/10 p-3 rounded-[2.5rem] max-w-fit mx-auto shadow-2xl">
          {TAB_LABELS.map((item) => {
            const selected = tab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setTab(item.key)}
                className={`rounded-[1.8rem] px-10 py-4 text-[10px] font-black uppercase tracking-[0.3em] transition-all ${
                  selected
                    ? 'bg-[var(--brand)] text-white shadow-[0_15px_30px_rgba(13,159,127,0.4)]'
                    : 'text-white/30 hover:text-white/60 hover:bg-white/5'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        <motion.div
          key={tab}
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: 'easeOut' }}
          className="grid gap-10 lg:grid-cols-[1fr_0.8fr]"
        >
          <article className="rounded-[3.5rem] border border-white/10 bg-white/[0.02] p-16 relative overflow-hidden group shadow-2xl">
            <div className="absolute top-0 left-0 w-full h-full bg-gradient-to-br from-[var(--brand)]/5 to-transparent blur-[80px] opacity-0 group-hover:opacity-100 transition-opacity"></div>
            <div className="relative z-10">
              <h2 className="text-4xl font-bold text-white tracking-tighter sm:text-5xl mb-6">{content.title}</h2>
              <p className="text-xl text-white/50 font-medium leading-relaxed italic mb-10 max-w-xl">{content.subtitle}</p>

              <ul className="space-y-6 border-t border-white/5 pt-10">
                {content.benefits.map((benefit) => (
                  <li key={benefit} className="flex items-center gap-6 text-sm font-bold text-white/70">
                    <div className="w-2 h-2 rounded-full bg-[var(--brand)] shadow-[0_0_10px_var(--brand)]"></div>
                    {benefit}
                  </li>
                ))}
              </ul>
            </div>
          </article>

          <aside className="rounded-[3.5rem] border border-white/10 bg-black/60 p-12 flex flex-col justify-between shadow-[0_30px_80px_rgba(0,0,0,0.5)]">
            <div className="space-y-8">
              <p className="text-[10px] font-black uppercase tracking-[0.4em] text-white/30 font-bold mb-4 px-1">
                OUTCOME INDEX
              </p>
              <div className="rounded-[2.5rem] border border-[var(--brand)]/30 bg-[var(--brand)]/10 p-10 shadow-[0_20px_50px_rgba(13,159,127,0.2)]">
                <p className="text-2xl font-black text-white tracking-tight leading-tight">{content.highlight}</p>
                <div className="mt-6 w-full h-1 bg-white/10 rounded-full overflow-hidden">
                   <div className="h-full bg-[var(--brand)] w-[85%] animate-pulse"></div>
                </div>
              </div>
            </div>

            <div className="space-y-6 pt-12">
              <motion.div
                className="rounded-[1.5rem] border border-white/10 bg-white/[0.04] p-6 text-[11px] font-black uppercase tracking-widest text-white/60"
                animate={{ opacity: [0.4, 1, 0.4] }}
                transition={{ duration: 4, repeat: Infinity }}
              >
                Adaptive rebalancing active
              </motion.div>
              <motion.div
                className="rounded-[1.5rem] border border-[var(--brand)]/20 bg-[var(--brand)]/5 p-6 text-[11px] font-black uppercase tracking-widest text-[var(--brand)]"
                animate={{ opacity: [1, 0.4, 1] }}
                transition={{ duration: 4.5, repeat: Infinity }}
              >
                Leaderboard sync complete
              </motion.div>
            </div>
          </aside>
        </motion.div>
      </section>

      {/* CTA Section */}
      <section className="rounded-[4rem] border border-white/10 bg-white/[0.03] p-20 text-center relative overflow-hidden group">
        <div className="absolute inset-0 bg-gradient-to-tr from-[var(--brand)]/10 via-transparent to-[var(--brand-strong)]/5 blur-[120px] pointer-events-none group-hover:scale-110 transition-transform duration-1000"></div>
        <div className="relative z-10 space-y-10">
          <h2 className="text-5xl font-bold text-white tracking-tighter sm:text-7xl">Find your setup.</h2>
          <p className="mx-auto max-w-2xl text-2xl text-white/40 font-medium leading-relaxed italic">
            Start with proven mission architectures and evolve to custom operating models.
          </p>
          <div className="flex flex-wrap justify-center gap-10">
             <button
                type="button"
                onClick={() => openAuth('signup')}
                className="px-16 py-8 rounded-[3rem] bg-[var(--brand)] text-white text-sm font-black uppercase tracking-[0.4em] shadow-[0_50px_120px_rgba(13,159,127,0.6)] hover:scale-105 active:scale-95 transition-all"
              >
                Initiate Start
              </button>
              <button
                type="button"
                onClick={() => openAuth('login')}
                className="px-16 py-8 rounded-[3rem] bg-white/10 border border-white/20 text-white/80 text-sm font-black uppercase tracking-[0.4em] hover:text-white hover:bg-white/20 transition-all"
              >
                Book Demo
              </button>
          </div>
        </div>
      </section>
    </div>
  );
}
