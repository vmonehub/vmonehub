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
    <div className="space-y-10 pb-8 md:space-y-12">
      <section className="rounded-3xl border border-white/15 bg-slate-900/40 p-8">
        <p className="text-sm uppercase tracking-[0.2em] text-cyan-300/80">
          About
        </p>
        <h1 className="mt-3 text-4xl font-semibold text-white sm:text-5xl">
          Building intelligent work systems for modern organizations
        </h1>
        <p className="mt-4 max-w-3xl text-slate-300">
          VM TaskX exists to help teams execute with clarity, confidence, and
          speed as work complexity grows.
        </p>
      </section>

      <section className="rounded-3xl border border-white/15 bg-slate-900/35 p-6">
        <h2 className="text-3xl font-semibold text-white">Company journey</h2>
        <div className="relative mt-8 pl-6">
          <span className="absolute bottom-0 left-2 top-0 w-px bg-gradient-to-b from-indigo-400/70 via-purple-400/70 to-teal-300/70" />
          <div className="space-y-8">
            {TIMELINE.map((item) => (
              <article
                key={item.year}
                className="relative rounded-2xl border border-white/15 bg-slate-950/45 p-5"
              >
                <span className="absolute -left-[26px] top-6 h-3 w-3 rounded-full border border-cyan-300/70 bg-slate-900" />
                <p className="text-sm text-cyan-200">{item.year}</p>
                <h3 className="mt-1 text-xl font-semibold text-white">{item.title}</h3>
                <p className="mt-2 text-slate-300">{item.detail}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="grid gap-6 rounded-3xl border border-white/15 bg-slate-900/35 p-6 lg:grid-cols-2">
        <article className="rounded-2xl border border-white/15 bg-slate-950/45 p-6">
          <p className="text-xs uppercase tracking-[0.16em] text-cyan-300/80">Vision</p>
          <h2 className="mt-2 text-3xl font-semibold text-white">
            Turn workflow management into strategic advantage
          </h2>
          <p className="mt-3 text-slate-300">
            We believe teams should spend less time managing tools and more time
            delivering outcomes.
          </p>
        </article>

        <article className="rounded-2xl border border-white/15 bg-slate-950/45 p-6">
          <p className="text-xs uppercase tracking-[0.16em] text-cyan-300/80">Mission</p>
          <h2 className="mt-2 text-3xl font-semibold text-white">
            Build AI-ready execution infrastructure for every organization
          </h2>
          <p className="mt-3 text-slate-300">
            VM TaskX creates operational clarity across teams with reliable,
            secure, and adaptive workflow systems.
          </p>
        </article>
      </section>

      <section className="rounded-3xl border border-white/15 bg-slate-900/35 p-6">
        <h2 className="text-3xl font-semibold text-white">Founding team</h2>
        <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {['Founder & CEO', 'CTO', 'Product Lead'].map((role, index) => (
            <article
              key={role}
              className="rounded-2xl border border-white/15 bg-slate-950/45 p-5"
            >
              <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500/50 via-purple-500/50 to-teal-400/50 text-lg font-semibold text-white">
                {index === 0 ? 'FC' : index === 1 ? 'CT' : 'PL'}
              </div>
              <h3 className="text-lg font-semibold text-white">{role}</h3>
              <p className="mt-2 text-sm text-slate-300">
                Building systems that help teams move faster with less friction.
              </p>
            </article>
          ))}
        </div>
      </section>

      <section className="rounded-3xl border border-white/20 p-8 text-center">
        <h2 className="text-3xl font-semibold text-white">Join the VM TaskX journey</h2>
        <p className="mx-auto mt-3 max-w-2xl text-slate-300">
          Explore careers, partnerships, and product collaboration opportunities.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => openAuth('signup')}
            className="hero-btn-glow rounded-2xl border border-cyan-300/70 bg-gradient-to-r from-indigo-500 via-purple-500 to-teal-400 px-6 py-3 font-semibold text-white"
          >
            Get Started
          </button>
          <button
            type="button"
            onClick={() => openAuth('login')}
            className="rounded-2xl border border-white/35 px-6 py-3 font-semibold text-white hover:border-cyan-300/70"
          >
            Contact Us
          </button>
        </div>
      </section>
    </div>
  );
}
