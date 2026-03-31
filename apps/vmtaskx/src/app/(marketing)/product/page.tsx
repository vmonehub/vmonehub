'use client';

import { useAuthOverlay } from '@/components/marketing/marketing-shell';

export default function ProductPage() {
  const { openAuth } = useAuthOverlay();

  return (
    <div className="space-y-10 pb-8 md:space-y-12">
      <section className="rounded-3xl border border-white/15 bg-slate-900/40 p-8">
        <p className="text-sm uppercase tracking-[0.2em] text-cyan-300/80">
          Product
        </p>
        <h1 className="mt-3 text-4xl font-semibold text-white sm:text-5xl">
          Deep feature showcase for modern delivery teams
        </h1>
        <p className="mt-4 max-w-3xl text-slate-300">
          VM TaskX combines project command, team collaboration, automation, and
          analytics into one high-performance workspace.
        </p>
      </section>

      <section className="grid gap-8 rounded-3xl border border-white/15 bg-slate-900/35 p-6 lg:grid-cols-[1fr_1fr] lg:items-center">
        <div>
          <p className="text-xs uppercase tracking-[0.18em] text-cyan-300/80">
            Task Management
          </p>
          <h2 className="mt-2 text-3xl font-semibold text-white">Kanban execution preview</h2>
          <p className="mt-3 text-slate-300">
            Move tasks across lanes with auditability, SLA tags, and instant
            progress reflection.
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-white/20 bg-slate-900/50 p-3">
            <p className="text-sm text-white/85">Todo</p>
            <div className="mt-3 space-y-2">
              <div className="rounded-xl border border-white/20 bg-slate-800/60 p-2 text-xs text-slate-100">
                API sync audit
              </div>
              <div className="rounded-xl border border-white/20 bg-slate-800/60 p-2 text-xs text-slate-100">
                Sprint dependency
              </div>
            </div>
          </div>
          <div className="rounded-2xl border border-indigo-300/30 bg-indigo-500/15 p-3">
            <p className="text-sm text-indigo-100">Doing</p>
            <div className="mt-3 space-y-2">
              <div className="rounded-xl border border-indigo-300/40 bg-indigo-500/20 p-2 text-xs text-indigo-100">
                Billing transition fix
              </div>
              <div className="rounded-xl border border-indigo-300/40 bg-indigo-500/20 p-2 text-xs text-indigo-100">
                Sprint dependency
              </div>
            </div>
          </div>
          <div className="rounded-2xl border border-teal-300/30 bg-teal-500/15 p-3">
            <p className="text-sm text-teal-100">Done</p>
            <div className="mt-3 space-y-2">
              <div className="rounded-xl border border-teal-300/40 bg-teal-500/20 p-2 text-xs text-teal-100">
                Onboarding rollout
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="grid gap-8 rounded-3xl border border-white/15 bg-slate-900/35 p-6 lg:grid-cols-[1fr_1fr] lg:items-center">
        <div>
          <p className="text-xs uppercase tracking-[0.18em] text-cyan-300/80">
            Collaboration
          </p>
          <h2 className="mt-2 text-3xl font-semibold text-white">Real-time conversation context</h2>
          <p className="mt-3 text-slate-300">
            Attach comments, mentions, and decisions directly where work happens.
          </p>
        </div>
        <div className="space-y-3">
          <div className="ml-auto max-w-[80%] rounded-2xl border border-cyan-300/40 bg-cyan-500/15 p-3 text-sm text-cyan-100">
            Can we move this task to release lane?
          </div>
          <div className="max-w-[80%] rounded-2xl border border-purple-300/40 bg-purple-500/15 p-3 text-sm text-purple-100">
            Done. Also attached validation report in comments.
          </div>
        </div>
      </section>

      <section className="grid gap-8 rounded-3xl border border-white/15 bg-slate-900/35 p-6 lg:grid-cols-[1fr_1fr] lg:items-center">
        <div>
          <p className="text-xs uppercase tracking-[0.18em] text-cyan-300/80">
            Analytics
          </p>
          <h2 className="mt-2 text-3xl font-semibold text-white">Live telemetry snapshot</h2>
          <p className="mt-3 text-slate-300">
            Understand throughput, blockers, and delivery risk across teams.
          </p>
        </div>
        <div className="rounded-2xl border border-white/15 bg-slate-900/55 p-5">
          <div className="flex h-40 items-end gap-2">
            {[40, 56, 71, 65, 83, 58].map((height, index) => (
              <div
                key={`chart-${index}`}
                className="w-full rounded-t-lg bg-gradient-to-t from-indigo-500 via-purple-500 to-teal-400"
                style={{ height: `${height}%` }}
              />
            ))}
          </div>
          <div className="mt-4 grid grid-cols-3 gap-2 text-xs">
            <div className="rounded-lg border border-white/20 bg-slate-800/60 p-2 text-slate-200">
              Throughput: +18%
            </div>
            <div className="rounded-lg border border-white/20 bg-slate-800/60 p-2 text-slate-200">
              Blockers: -12%
            </div>
            <div className="rounded-lg border border-white/20 bg-slate-800/60 p-2 text-slate-200">
              SLA: 96.4%
            </div>
          </div>
        </div>
      </section>

      <section className="grid gap-8 rounded-3xl border border-white/15 bg-slate-900/35 p-6 lg:grid-cols-[1fr_1fr] lg:items-center">
        <div>
          <p className="text-xs uppercase tracking-[0.18em] text-cyan-300/80">
            Automation
          </p>
          <h2 className="mt-2 text-3xl font-semibold text-white">Workflow flow diagrams that execute</h2>
          <p className="mt-3 text-slate-300">
            Build trigger-driven process logic without introducing operational drag.
          </p>
        </div>
        <div className="rounded-2xl border border-white/15 bg-slate-900/55 p-5">
          <div className="grid gap-3">
            {[
              'Trigger: Status Update',
              'Rule: SLA < 6h',
              'Action: Escalate + Notify',
            ].map((item) => (
              <div
                key={item}
                className="rounded-xl border border-white/20 bg-slate-800/65 p-3 text-sm text-slate-100"
              >
                {item}
              </div>
            ))}
          </div>
          <p className="mt-4 text-xs text-slate-300">
            Execution chain: Trigger {'->'} Rule evaluation {'->'} Automated action
          </p>
        </div>
      </section>

      <section className="rounded-3xl border border-white/20 p-8 text-center">
        <h2 className="text-3xl font-semibold text-white">See VM TaskX in action</h2>
        <p className="mx-auto mt-3 max-w-2xl text-slate-300">
          Explore the full product with your own projects, team structure, and
          workflow architecture.
        </p>
        <button
          type="button"
          onClick={() => openAuth('signup')}
          className="hero-btn-glow mt-6 rounded-2xl border border-cyan-300/70 bg-gradient-to-r from-indigo-500 via-purple-500 to-teal-400 px-6 py-3 font-semibold text-white"
        >
          Start Free Trial
        </button>
      </section>
    </div>
  );
}
