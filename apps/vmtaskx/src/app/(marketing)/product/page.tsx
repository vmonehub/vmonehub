'use client';

import { useAuthOverlay } from '@/components/marketing/marketing-shell';

export default function ProductPage() {
  const { openAuth } = useAuthOverlay();

  return (
    <div className="space-y-20 pb-24 md:space-y-32">
      {/* Header Context */}
      <section className="relative rounded-[4rem] border border-white/10 bg-white/[0.02] p-16 overflow-hidden group">
        <div className="absolute top-0 right-0 w-[50%] h-full bg-gradient-to-l from-[var(--brand)]/10 to-transparent blur-[120px] pointer-events-none group-hover:scale-110 transition-transform duration-1000"></div>
        <div className="relative z-10 space-y-4">
          <p className="text-[11px] font-black uppercase tracking-[0.5em] text-[var(--brand)] font-bold mb-4">
            CAPABILITY MATRIX
          </p>
          <h1 className="text-5xl font-bold text-white sm:text-7xl tracking-tighter leading-tight">
            High-fidelity<br/>command <span className="text-[var(--brand)] font-black">surface.</span>
          </h1>
          <p className="mt-8 max-w-3xl text-2xl text-white/50 font-medium leading-relaxed italic">
            VM TaskX orchestrates project command, team collaboration, and live telemetry into one unified, high-performance workspace.
          </p>
        </div>
      </section>

      {/* Task Management */}
      <section className="grid gap-12 rounded-[3.5rem] border border-white/10 bg-white/[0.02] p-12 lg:grid-cols-2 lg:items-center relative group overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_10%_0%,rgba(13,159,127,0.1),transparent_40%)]" />
        <div className="relative z-10 space-y-8">
          <p className="text-[10px] font-black uppercase tracking-[0.4em] text-[var(--brand)] font-bold">
            MISSION EXECUTION
          </p>
          <h2 className="text-4xl font-bold text-white tracking-tighter sm:text-5xl">Kanban Orchestration</h2>
          <p className="text-xl text-white/50 font-medium leading-relaxed italic">
            Move tasks with immutable auditability, SLA tracking, and real-time workload reflection.
          </p>
        </div>
        <div className="grid gap-6 sm:grid-cols-3 relative z-10">
          <div className="rounded-[2rem] border border-white/10 bg-black/60 p-6 shadow-2xl">
            <p className="text-[10px] font-black tracking-widest text-white/30 uppercase mb-6">BACKLOG</p>
            <div className="space-y-4">
              <div className="rounded-2xl border border-white/10 bg-white/5 p-4 text-xs font-bold text-white/70 shadow-xl line-clamp-1">
                API SYNC AUDIT
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/5 p-4 text-xs font-bold text-white/70 shadow-xl line-clamp-1">
                SPRINT DEPENDENCY
              </div>
            </div>
          </div>
          <div className="rounded-[2rem] border border-[var(--brand)]/30 bg-[var(--brand)]/5 p-6 shadow-2xl scale-105">
            <p className="text-[10px] font-black tracking-widest text-[var(--brand)] uppercase mb-6">ACTIVE</p>
            <div className="space-y-4">
              <div className="rounded-2xl border border-[var(--brand)]/40 bg-[var(--brand)]/20 p-4 text-xs font-black text-white shadow-[0_0_20px_rgba(13,159,127,0.2)]">
                OPERATIONS FIX
              </div>
            </div>
          </div>
          <div className="rounded-[2rem] border border-emerald-500/20 bg-emerald-500/5 p-6 shadow-2xl">
            <p className="text-[10px] font-black tracking-widest text-emerald-400 uppercase mb-6">DEPLOYED</p>
            <div className="space-y-4">
              <div className="rounded-2xl border border-emerald-500/20 bg-emerald-500/10 p-4 text-xs font-bold text-white/50 line-clamp-1">
                ROLLOUT ALPHA
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Collaboration */}
      <section className="grid gap-12 rounded-[3.5rem] border border-white/10 bg-white/[0.02] p-12 lg:grid-cols-2 lg:items-center relative group overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_90%_100%,rgba(13,159,127,0.1),transparent_40%)]" />
        <div className="relative z-10 space-y-8 lg:order-2">
          <p className="text-[10px] font-black uppercase tracking-[0.4em] text-[var(--brand)] font-bold">
            SQUAD SYNC
          </p>
          <h2 className="text-4xl font-bold text-white tracking-tighter sm:text-5xl">Live Context Stream</h2>
          <p className="text-xl text-white/50 font-medium leading-relaxed italic">
            Inject decisions, mentions, and documentation directly into the workstream without context switching.
          </p>
        </div>
        <div className="space-y-6 relative z-10 lg:order-1">
          <div className="ml-auto max-w-[85%] rounded-[2rem] rounded-tr-none border border-white/10 bg-white/5 p-8 text-sm font-bold text-white/70 shadow-2xl leading-relaxed italic">
            "Initiating cluster migration. Can we confirm the SLA markers for this sprint?"
          </div>
          <div className="mr-auto max-w-[85%] rounded-[2rem] rounded-tl-none border border-[var(--brand)]/30 bg-[var(--brand)]/10 p-8 text-sm font-black text-white shadow-[0_15px_40px_rgba(13,159,127,0.2)] leading-relaxed underline">
            PROTOCOL CONFIRMED. SLA LOCK SET TO 4H. ATTACHED LIVE TELEMETRY.
          </div>
        </div>
      </section>

      {/* Analytics */}
      <section className="grid gap-12 rounded-[3.5rem] border border-white/10 bg-white/[0.02] p-12 lg:grid-cols-2 lg:items-center relative group overflow-hidden">
        <div className="relative z-10 space-y-8">
          <p className="text-[10px] font-black uppercase tracking-[0.4em] text-[var(--brand)] font-bold">
            TELEMETRY DATA
          </p>
          <h2 className="text-4xl font-bold text-white tracking-tighter sm:text-5xl">Predictive Throughput</h2>
          <p className="text-xl text-white/50 font-medium leading-relaxed italic">
            Visualize bottlenecks, cycle stability, and mission risk with live operational dashboards.
          </p>
        </div>
        <div className="rounded-[3rem] border border-white/10 bg-black/60 p-10 shadow-[0_30px_80px_rgba(0,0,0,0.4)] relative z-10 scale-105">
          <div className="flex h-48 items-end gap-3 px-2">
            {[42, 65, 88, 71, 95, 60].map((height, index) => (
              <div
                key={`chart-${index}`}
                className="w-full rounded-t-2xl bg-gradient-to-t from-[var(--brand)] to-[var(--brand-strong)] transition-all duration-1000 shadow-[0_0_30px_rgba(13,159,127,0.3)]"
                style={{ height: `${height}%` }}
              />
            ))}
          </div>
          <div className="mt-8 grid grid-cols-3 gap-6">
            <div className="text-center p-4 rounded-2xl bg-white/5 border border-white/10">
               <p className="text-xl font-bold text-white tracking-tighter">+24%</p>
               <p className="text-[9px] font-black uppercase text-[var(--brand)] mt-1">Velocity</p>
            </div>
            <div className="text-center p-4 rounded-2xl bg-white/5 border border-white/10">
               <p className="text-xl font-bold text-white tracking-tighter">-14%</p>
               <p className="text-[9px] font-black uppercase text-[var(--brand)] mt-1">Latency</p>
            </div>
            <div className="text-center p-4 rounded-2xl bg-white/5 border border-white/10">
               <p className="text-xl font-bold text-white tracking-tighter">99%</p>
               <p className="text-[9px] font-black uppercase text-[var(--brand)] mt-1">Integrity</p>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="rounded-[4rem] border border-white/10 bg-white/[0.03] p-20 text-center relative overflow-hidden group">
        <div className="absolute inset-0 bg-gradient-to-tr from-[var(--brand)]/10 via-transparent to-[var(--brand-strong)]/5 blur-[120px] pointer-events-none group-hover:scale-110 transition-transform duration-1000"></div>
        <div className="relative z-10 space-y-10">
          <h2 className="text-5xl font-bold text-white tracking-tighter sm:text-7xl">Experience the Interface.</h2>
          <p className="mx-auto max-w-2xl text-2xl text-white/40 font-medium leading-relaxed italic">
            Deploy your mission-critical workflows with absolute operational clarity. Join the global squads scaling their delivery with VM TaskX.
          </p>
          <button
            type="button"
            onClick={() => openAuth('signup')}
            className="rounded-[3rem] bg-[var(--brand)] px-16 py-8 text-[11px] font-black uppercase tracking-[0.4em] text-white shadow-[0_45px_100px_rgba(13,159,127,0.5)] hover:scale-105 active:scale-95 transition-all"
          >
            Initiate Workspace
          </button>
        </div>
      </section>
    </div>
  );
}
