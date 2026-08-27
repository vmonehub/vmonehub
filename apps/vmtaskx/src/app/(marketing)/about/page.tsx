'use client';

import { useAuthOverlay } from '@/components/marketing/marketing-shell';

const TIMELINE = [
  {
    year: '2022',
    title: 'Foundation',
    detail: 'Built the first internal orchestration framework for cross-team delivery.',
  },
  {
    year: '2023',
    title: 'Platformization',
    detail: 'Expanded into a multi-tenant architecture with secure workspace controls.',
  },
  {
    year: '2024',
    title: 'Operational Intelligence',
    detail: 'Added analytics, automation triggers, and predictive signals.',
  },
  {
    year: '2026',
    title: 'VM TaskX',
    detail: 'Launched premium product experience focused on high-velocity teams.',
  },
];

export default function AboutPage() {
  const { openAuth } = useAuthOverlay();

  return (
    <div className="space-y-20 pb-24 md:space-y-32">
      {/* Header Context */}
      <section className="relative rounded-[4rem] border border-white/10 bg-white/[0.02] p-16 overflow-hidden group">
        <div className="absolute top-0 right-0 w-[50%] h-full bg-gradient-to-l from-[var(--brand)]/10 to-transparent blur-[120px] pointer-events-none group-hover:scale-110 transition-transform duration-1000"></div>
        <div className="relative z-10 space-y-4">
          <p className="text-[11px] font-black uppercase tracking-[0.5em] text-[var(--brand)] font-bold mb-4">
            MISSION HISTORY
          </p>
          <h1 className="text-5xl font-bold text-white sm:text-7xl tracking-tighter leading-tight">
            Architecting <span className="text-[var(--brand)] font-black">clarity</span><br/>for global squads.
          </h1>
          <p className="mt-8 max-w-3xl text-2xl text-white/50 font-medium leading-relaxed italic">
            VM TaskX exists to help teams execute with absolute operational integrity, speed, and confidence as work complexity scales.
          </p>
        </div>
      </section>

      {/* Timeline Section */}
      <section className="rounded-[4rem] border border-white/10 bg-white/[0.02] p-16 relative group overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_10%_0%,rgba(13,159,127,0.05),transparent_40%)]" />
        <h2 className="text-[11px] font-black uppercase tracking-[0.4em] text-white/30 font-bold mb-16 px-1">
          OPERATIONAL JOURNEY
        </h2>
        <div className="relative ml-6">
          <div className="absolute bottom-0 left-2 top-0 w-px bg-white/10" />
          <div className="space-y-12">
            {TIMELINE.map((item) => (
              <article
                key={item.year}
                className="relative rounded-[2.5rem] border border-white/10 bg-black/60 p-10 hover:border-[var(--brand)]/50 transition-all group shadow-2xl"
              >
                <div className="absolute -left-[30px] top-10 h-4 w-4 rounded-full border-4 border-[#020a09] bg-white/10 group-hover:bg-[var(--brand)] group-hover:shadow-[0_0_15px_var(--brand)] transition-all" />
                <p className="text-[10px] font-black uppercase tracking-[0.3em] text-[var(--brand)] mb-3">{item.year} PHASE</p>
                <h3 className="text-3xl font-bold text-white tracking-tighter mb-4">{item.title}</h3>
                <p className="text-lg text-white/50 font-medium leading-relaxed italic">{item.detail}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Vision/Mission Grid */}
      <section className="grid gap-10 lg:grid-cols-2">
        <article className="rounded-[3.5rem] border border-white/10 bg-white/[0.02] p-16 relative overflow-hidden group">
           <div className="absolute top-0 right-0 w-32 h-32 bg-[var(--brand)]/10 blur-[60px] opacity-0 group-hover:opacity-100 transition-opacity"></div>
           <p className="text-[10px] font-black uppercase tracking-[0.5em] text-[var(--brand)] font-bold mb-8">VISION</p>
           <h2 className="text-4xl font-bold text-white tracking-tighter mb-6 leading-tight">Strategic Advantage through Clarity</h2>
           <p className="text-xl text-white/50 font-medium leading-relaxed italic">
             We believe high-performance squads should spend zero time managing tools and absolute time delivering mission outcomes.
           </p>
        </article>

        <article className="rounded-[3.5rem] border border-white/10 bg-white/[0.02] p-16 relative overflow-hidden group">
           <div className="absolute bottom-0 left-0 w-32 h-32 bg-[var(--brand)]/10 blur-[60px] opacity-0 group-hover:opacity-100 transition-opacity"></div>
           <p className="text-[10px] font-black uppercase tracking-[0.5em] text-[var(--brand)] font-bold mb-8">MISSION</p>
           <h2 className="text-4xl font-bold text-white tracking-tighter mb-6 leading-tight">Immutable Execution Infrastructure</h2>
           <p className="text-xl text-white/50 font-medium leading-relaxed italic">
             VM TaskX builds the command surface for modern organizations to scale delivery velocity with adaptive workflow integrity.
           </p>
        </article>
      </section>

      {/* Team Section */}
      <section className="space-y-12">
        <h2 className="text-[11px] font-black uppercase tracking-[0.4em] text-white/30 font-bold px-1">
          CORE COMMAND SQUAD
        </h2>
        <div className="grid gap-10 md:grid-cols-3">
          {['Founder & CEO', 'CTO', 'Product Lead'].map((role, index) => (
            <article
              key={role}
              className="rounded-[3rem] border border-white/10 bg-black/60 p-10 hover:border-[var(--brand)]/50 transition-all group shadow-2xl text-center"
            >
              <div className="mx-auto mb-8 flex h-24 w-24 items-center justify-center rounded-full bg-stone-900 border-4 border-[#020a09] text-xl font-black text-white/40 shadow-2xl group-hover:scale-110 transition-transform">
                {index === 0 ? 'VM' : index === 1 ? 'CT' : 'PL'}
              </div>
              <h3 className="text-2xl font-bold text-white tracking-tighter mb-2">{role}</h3>
              <p className="text-sm font-bold text-white/40 uppercase tracking-widest italic leading-relaxed">
                Mission Execution Specialist
              </p>
              <div className="mt-8 pt-8 border-t border-white/5">
                 <p className="text-sm text-white/50 font-medium italic">Architecting systems for zero-friction throughput.</p>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* CTA Section */}
      <section className="rounded-[4rem] border border-white/10 bg-white/[0.03] p-20 text-center relative overflow-hidden group">
        <div className="absolute inset-0 bg-gradient-to-tr from-[var(--brand)]/10 via-transparent to-[var(--brand-strong)]/5 blur-[120px] pointer-events-none group-hover:scale-110 transition-transform duration-1000"></div>
        <div className="relative z-10 space-y-10">
          <h2 className="text-5xl font-bold text-white tracking-tighter sm:text-7xl">Initiate your journey.</h2>
          <p className="mx-auto max-w-2xl text-2xl text-white/40 font-medium leading-relaxed italic">
            Join the squads scaling their operational velocity with absolute clarity.
          </p>
          <div className="flex flex-wrap justify-center gap-10">
             <button
                type="button"
                onClick={() => openAuth('signup')}
                className="px-16 py-8 rounded-[3rem] bg-[var(--brand)] text-white text-sm font-black uppercase tracking-[0.4em] shadow-[0_50px_120px_rgba(13,159,127,0.6)] hover:scale-105 active:scale-95 transition-all"
              >
                Join the Mission
              </button>
              <button
                type="button"
                onClick={() => openAuth('login')}
                className="px-16 py-8 rounded-[3rem] bg-white/10 border border-white/20 text-white/80 text-sm font-black uppercase tracking-[0.4em] hover:text-white hover:bg-white/20 transition-all"
              >
                Secure Contact
              </button>
          </div>
        </div>
      </section>
    </div>
  );
}
