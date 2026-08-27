'use client';

import { useMemo, useState, useEffect, useRef, useCallback, memo } from 'react';
import { useAuthOverlay } from '@/components/marketing/marketing-shell';
import { LayoutGrid, Zap, CheckCircle2, TrendingUp, BarChart3, Activity, Shield, Users, ArrowRight } from 'lucide-react';

type BoardLane = 'todo' | 'inProgress' | 'done';
type BoardTask = {
  id: string;
  title: string;
  priority: 'Low' | 'Medium' | 'High';
};

const FLOW_STEPS = [
  {
    title: 'Initialize Workspace',
    text: 'Deploy dedicated mission clusters with enterprise-grade isolation in seconds.',
  },
  {
    title: 'Collaborative Sync',
    text: 'Orchestrate high-throughput delivery across globally distributed squads.',
  },
  {
    title: 'Telemetry Tracking',
    text: 'Monitor mission-critical metrics and SLA throughput with live data streams.',
  },
  {
    title: 'Strategic Outcomes',
    text: 'Achieve absolute clarity with automated performance indexing and audit trails.',
  },
];

const STORY_FEATURES = [
  {
    title: 'Unified Control Surface',
    summary: 'Plan, execute, and monitor operations from a single high-fidelity command center.',
    bullets: ['Cross-team visibility', 'Dependency mapping', 'Real-time throughput'],
    metric: '98%',
    metricLabel: 'Clarity Index',
  },
  {
    title: 'Execution Intelligence',
    summary: 'Adaptive workload balancing with intelligent prioritization signals.',
    bullets: ['Risk forecasting', 'Auto-balancing', 'Latency reduction'],
    metric: '42%',
    metricLabel: 'Cycle Acceleration',
  },
  {
    title: 'Operational Integrity',
    summary: 'Absolute transparency into every workstream with immutable audit paths.',
    bullets: ['Live dashboards', 'Audit-ready history', 'Role-based access'],
    metric: '3.4x',
    metricLabel: 'Delivery Velocity',
  },
];

const TESTIMONIALS = [
  {
    quote: 'VM TaskX redefined how we perceive operational throughput.',
    role: 'Lead Architect, FinTech Operations',
  },
  {
    quote: 'The level of clarity provided by the Command Surface is unparalleled.',
    role: 'Director of PMO, Global Logistics',
  },
  {
    quote: 'We scaled from 10 to 100 squads with zero increase in management overhead.',
    role: 'CTO, Scaling Enterprise',
  },
  {
    quote: 'It feels like a live mission control center for our entire business.',
    role: 'Head of Growth, SaaS Startup',
  },
];

const INITIAL_BOARD: Record<BoardLane, BoardTask[]> = {
  todo: [
    { id: 't-1', title: 'Design onboarding protocol', priority: 'High' },
    { id: 't-2', title: 'Define Q2 mission metrics', priority: 'Medium' },
  ],
  inProgress: [
    { id: 't-3', title: 'Implement automation clusters', priority: 'High' },
  ],
  done: [{ id: 't-4', title: 'Archive legacy data streams', priority: 'Low' }],
};

const LANE_META: Record<BoardLane, { title: string; tone: string }> = {
  todo: { title: 'Backlog', tone: 'border-white/5 bg-white/[0.01]' },
  inProgress: {
    title: 'Operating',
    tone: 'border-[var(--brand)]/20 bg-[var(--brand)]/5',
  },
  done: { title: 'Deployed', tone: 'border-emerald-500/20 bg-emerald-500/5' },
};

function cloneBoard(): Record<BoardLane, BoardTask[]> {
  return {
    todo: INITIAL_BOARD.todo.map((task) => ({ ...task })),
    inProgress: INITIAL_BOARD.inProgress.map((task) => ({ ...task })),
    done: INITIAL_BOARD.done.map((task) => ({ ...task })),
  };
}

/* ─── Particle Network Canvas (cyan/dark theme) ─── */
const ParticleCanvas = memo(function ParticleCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const mouse = useRef({ x: -1000, y: -1000 });
  const animRef = useRef<number>(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => { canvas.width = canvas.offsetWidth; canvas.height = canvas.offsetHeight; };
    resize();
    window.addEventListener('resize', resize);

    const N = 55;
    const nodes = Array.from({ length: N }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      vx: (Math.random() - 0.5) * 0.45,
      vy: (Math.random() - 0.5) * 0.45,
      r: Math.random() * 2.5 + 1.2,
    }));

    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const mx = mouse.current.x, my = mouse.current.y;

      for (const n of nodes) {
        const dx = mx - n.x, dy = my - n.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < 200) { n.x -= (dx / dist) * 1.2; n.y -= (dy / dist) * 1.2; }
        n.x += n.vx; n.y += n.vy;
        if (n.x < 0 || n.x > canvas.width) n.vx *= -1;
        if (n.y < 0 || n.y > canvas.height) n.vy *= -1;

        ctx.beginPath();
        ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(13,159,127,0.75)';
        ctx.shadowBlur = 10;
        ctx.shadowColor = '#0d9f7f';
        ctx.fill();
        ctx.shadowBlur = 0;
      }

      for (let i = 0; i < N; i++) {
        for (let j = i + 1; j < N; j++) {
          const dx = nodes[i].x - nodes[j].x, dy = nodes[i].y - nodes[j].y;
          const d = Math.sqrt(dx * dx + dy * dy);
          if (d < 145) {
            ctx.beginPath();
            ctx.moveTo(nodes[i].x, nodes[i].y);
            ctx.lineTo(nodes[j].x, nodes[j].y);
            ctx.strokeStyle = `rgba(13,159,127,${(1 - d / 145) * 0.3})`;
            ctx.lineWidth = 1;
            ctx.stroke();
          }
        }
      }
      animRef.current = requestAnimationFrame(draw);
    };

    const onMouse = (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      mouse.current = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    };
    canvas.addEventListener('mousemove', onMouse);
    draw();

    return () => {
      cancelAnimationFrame(animRef.current);
      window.removeEventListener('resize', resize);
      canvas.removeEventListener('mousemove', onMouse);
    };
  }, []);

  return (
    <canvas ref={canvasRef} style={{
      position: 'absolute', inset: 0, width: '100%', height: '100%',
      pointerEvents: 'none', zIndex: 0,
    }} />
  );
});

/* ─── 3D Tilt Card ─── */
function TiltCard({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  const cardRef = useRef<HTMLDivElement>(null);
  const shimmerRef = useRef<HTMLDivElement>(null);

  const onMove = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = e.clientX - rect.left, y = e.clientY - rect.top;
    const cx = rect.width / 2, cy = rect.height / 2;
    const rx = ((y - cy) / cy) * -10, ry = ((x - cx) / cx) * 10;
    el.style.transform = `perspective(900px) rotateX(${rx}deg) rotateY(${ry}deg) scale(1.02)`;
    if (shimmerRef.current) {
      shimmerRef.current.style.background = `radial-gradient(circle at ${x}px ${y}px, rgba(255,255,255,0.1) 0%, transparent 65%)`;
      shimmerRef.current.style.opacity = '1';
    }
  }, []);

  const onLeave = useCallback(() => {
    const el = cardRef.current;
    if (!el) return;
    el.style.transform = 'perspective(900px) rotateX(0deg) rotateY(0deg) scale(1)';
    if (shimmerRef.current) shimmerRef.current.style.opacity = '0';
  }, []);

  return (
    <div ref={cardRef} className={className}
      style={{ transition: 'transform 0.15s ease, box-shadow 0.3s ease', position: 'relative', overflow: 'hidden', transformStyle: 'preserve-3d' }}
      onMouseMove={onMove} onMouseLeave={onLeave}>
      <div ref={shimmerRef} style={{
        position: 'absolute', inset: 0, opacity: 0, pointerEvents: 'none',
        transition: 'opacity 0.3s ease', zIndex: 10, borderRadius: 'inherit',
      }} />
      {children}
    </div>
  );
}

/* ─── Aurora Wave (dark theme) ─── */
function AuroraWave() {
  return (
    <div style={{ width: '100%', overflow: 'hidden', lineHeight: 0, margin: '-1rem 0', pointerEvents: 'none' }} aria-hidden="true">
      <svg viewBox="0 0 1440 200" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg"
        style={{ width: '100%', height: '200px', display: 'block' }}>
        <defs>
          <radialGradient id="tx1" cx="20%" cy="50%" r="60%">
            <stop offset="0%" stopColor="#0d9f7f" stopOpacity="0.3" />
            <stop offset="100%" stopColor="transparent" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="tx2" cx="80%" cy="50%" r="55%">
            <stop offset="0%" stopColor="#6366f1" stopOpacity="0.25" />
            <stop offset="100%" stopColor="transparent" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="tx3" cx="50%" cy="60%" r="50%">
            <stop offset="0%" stopColor="#a855f7" stopOpacity="0.2" />
            <stop offset="100%" stopColor="transparent" stopOpacity="0" />
          </radialGradient>
        </defs>
        <ellipse cx="290" cy="100" rx="370" ry="85" fill="url(#tx1)" style={{ animation: 'txAurora1 8s ease-in-out infinite alternate' }} />
        <ellipse cx="1150" cy="100" rx="330" ry="78" fill="url(#tx2)" style={{ animation: 'txAurora2 10s ease-in-out infinite alternate' }} />
        <ellipse cx="720" cy="120" rx="300" ry="65" fill="url(#tx3)" style={{ animation: 'txAurora3 7s ease-in-out infinite alternate' }} />
      </svg>
      <style>{`
        @keyframes txAurora1 { 0% { transform: translateX(0) scale(1); } 100% { transform: translateX(45px) scale(1.12); } }
        @keyframes txAurora2 { 0% { transform: translateX(0) scale(1); } 100% { transform: translateX(-50px) scale(0.93); } }
        @keyframes txAurora3 { 0% { transform: translateX(0) scale(1); } 100% { transform: translateX(25px) scale(1.06); } }
        .tx-holo { position: relative; isolation: isolate; }
        .tx-holo::before { content: ''; position: absolute; inset: -2px; border-radius: inherit; background: linear-gradient(135deg, #0d9f7f, #6366f1, #a855f7, #ec4899, #0d9f7f); background-size: 400% 400%; opacity: 0; transition: opacity 0.4s ease; z-index: -1; }
        .tx-holo:hover::before { opacity: 1; animation: txHolo 3s linear infinite; }
        .tx-holo:hover { box-shadow: 0 0 30px rgba(13,159,127,0.2), 0 20px 60px rgba(0,0,0,0.3) !important; }
        @keyframes txHolo { 0% { background-position: 0% 50%; } 50% { background-position: 100% 50%; } 100% { background-position: 0% 50%; } }
        .tx-glitch { position: relative; display: inline-block; }
        .tx-glitch::before, .tx-glitch::after { content: attr(data-text); position: absolute; inset: 0; background: transparent; }
        .tx-glitch::before { left: -2px; color: #0d9f7f; clip-path: polygon(0 0, 100% 0, 100% 35%, 0 35%); animation: txGlitchT 5s step-end infinite; opacity: 0; }
        .tx-glitch::after { left: 2px; color: #f43f5e; clip-path: polygon(0 65%, 100% 65%, 100% 100%, 0 100%); animation: txGlitchB 5s step-end infinite; opacity: 0; }
        @keyframes txGlitchT { 0%,83%,100%{opacity:0;transform:translate(0,0)} 84%{opacity:.8;transform:translate(-3px,-2px)} 86%{opacity:.8;transform:translate(3px,0)} 88%{opacity:0} }
        @keyframes txGlitchB { 0%,83%,100%{opacity:0;transform:translate(0,0)} 85%{opacity:.7;transform:translate(3px,2px)} 87%{opacity:.7;transform:translate(-3px,0)} 89%{opacity:0} }
        @media (prefers-reduced-motion: reduce) { .tx-holo::before, .tx-glitch::before, .tx-glitch::after { animation: none !important; } }
      `}</style>
    </div>
  );
}

function DashboardPreview() {
  const tasks = useMemo(
    () => [
      { title: 'Project Alpha Sync', meta: '9 blocks active' },
      { title: 'Cluster Deployment', meta: 'Stability 99.9%' },
      { title: 'Throughput Audit', meta: '12 events pending' },
    ],
    [],
  );

  const bars = [42, 68, 85, 55, 75];
  const active = 1;

  return (
    <div className="glass-panel pointer-events-none relative h-[450px] w-full overflow-hidden rounded-[3rem] p-10 md:h-[520px] shadow-[0_50px_120px_rgba(0,0,0,0.6)]">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_10%_0%,rgba(13,159,127,0.25),transparent_40%),radial-gradient(circle_at_90%_100%,rgba(16,185,129,0.15),transparent_40%)]" />

      <div className="relative z-10 grid h-full grid-rows-[auto_1fr_auto] gap-8">
        <div className="flex items-center justify-between">
          <div className="space-y-1">
            <p className="text-[10px] font-black uppercase tracking-[0.4em] text-[var(--brand)]">
              CORE COMMAND 01
            </p>
            <h3 className="text-2xl font-bold text-white tracking-tighter">Throughput Visualizer</h3>
          </div>
          <div className="flex items-center gap-3 bg-black/60 border border-white/10 rounded-full px-5 py-2">
             <div className="w-2 h-2 rounded-full bg-[var(--brand)] animate-pulse shadow-[0_0_10px_var(--brand)]"></div>
             <span className="text-[10px] font-black uppercase tracking-widest text-[#f8fafc]/70">LIVE STREAM</span>
          </div>
        </div>
 
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1.1fr_0.9fr]">
          <div className="space-y-4">
            {tasks.map((task, index) => (
              <article
                key={task.title}
                className={`rounded-[2rem] border px-6 py-5 transition-all duration-700 ${
                  active === index
                    ? 'border-[var(--brand)]/40 bg-[var(--brand)]/10 shadow-[0_15px_40px_rgba(13,159,127,0.15)] translate-x-3'
                    : 'border-white/10 bg-black/40 text-[#f8fafc]/60'
                }`}
              >
                <h4 className="font-bold text-lg mb-1">{task.title}</h4>
                <p className="text-xs font-bold opacity-80 italic">{task.meta}</p>
              </article>
            ))}
          </div>
 
          <div className="rounded-[2.5rem] border border-white/10 bg-black/50 p-8 flex flex-col justify-between relative group">
            <div className="absolute top-0 right-0 p-6 opacity-40">
               <Activity size={24} className="text-[var(--brand)]" />
            </div>
            <p className="text-[10px] font-black uppercase tracking-[0.3em] text-[#f8fafc]/30 mb-8 font-bold">
              DELIVERY INDEX
            </p>
            <div className="flex h-40 items-end gap-3.5">
              {bars.map((value, index) => (
                <div
                  key={`bar-${index}`}
                  className="w-full rounded-t-2xl bg-gradient-to-t from-[var(--brand)] to-[var(--brand-strong)] transition-all duration-1000 shadow-[0_0_30px_rgba(13,159,127,0.4)]"
                  style={{ height: `${value}%` }}
                />
              ))}
            </div>
          </div>
        </div>
 
        <div className="rounded-[1.5rem] border border-white/10 bg-white/[0.04] p-5 flex items-center gap-4">
           <Zap size={16} className="text-[var(--brand)] animate-pulse" />
           <p className="text-[11px] font-bold uppercase tracking-widest text-[#f8fafc]/60">
             SYSTEM SUGGESTION: OPTIMIZE <span className="text-white font-black">CLUSTER 07</span> FOR REDUCED LATENCY
           </p>
        </div>
      </div>
    </div>
  );
}
 
function WorkflowStep({
  index,
  title,
  text,
}: {
  index: number;
  title: string;
  text: string;
}) {
  return (
    <TiltCard className="group rounded-[3rem] border border-white/10 bg-white/[0.02] p-10 hover:bg-white/[0.04] transition-all relative overflow-hidden tx-holo">
      <div className="absolute top-0 right-0 w-32 h-32 bg-[var(--brand)]/20 blur-[80px] opacity-0 group-hover:opacity-100 transition-opacity"></div>
      <p className="text-[10px] font-black uppercase tracking-[0.5em] text-[var(--brand)] font-bold mb-6 px-1">
        PHASE 0{index + 1}
      </p>
      <h3 className="text-3xl font-bold text-white tracking-tighter mb-4 leading-tight">{title}</h3>
      <p className="text-lg text-[#f8fafc]/60 font-bold leading-relaxed">{text}</p>
    </TiltCard>
  );
}

export default function HomePage() {
  const { openAuth } = useAuthOverlay();

  const [board, setBoard] = useState(() => cloneBoard());
  const [draggingId, setDraggingId] = useState<string | null>(null);

  const moveTaskToLane = (taskId: string, destination: BoardLane) => {
    setBoard((current) => {
      const next = {
        todo: [...current.todo],
        inProgress: [...current.inProgress],
        done: [...current.done],
      };

      let moving: BoardTask | null = null;
      let fromLane: BoardLane | null = null;

      (Object.keys(next) as BoardLane[]).forEach((lane) => {
        const taskIndex = next[lane].findIndex((task) => task.id === taskId);
        if (taskIndex >= 0) {
          moving = next[lane][taskIndex];
          fromLane = lane;
          next[lane].splice(taskIndex, 1);
        }
      });

      if (!moving || !fromLane) return current;
      if (fromLane === destination) return current;

      next[destination].push(moving);
      return next;
    });
  };

  const cycleLane = (taskId: string) => {
    const laneOrder: BoardLane[] = ['todo', 'inProgress', 'done'];
    const allEntries = laneOrder.flatMap((lane) =>
      board[lane].map((task) => ({ lane, task })),
    );
    const found = allEntries.find((entry) => entry.task.id === taskId);
    if (!found) return;
    const laneIndex = laneOrder.indexOf(found.lane);
    const nextLane = laneOrder[(laneIndex + 1) % laneOrder.length];
    moveTaskToLane(taskId, nextLane);
  };

  return (
    <div className="space-y-40 pb-32 md:space-y-48">
      {/* 🌪️ Hero Context */}
      <section className="grid gap-16 lg:grid-cols-[1.1fr_0.9fr] lg:items-center relative overflow-hidden" style={{ minHeight: '600px' }}>
        {/* Particle Canvas */}
        <div style={{ position: 'absolute', inset: 0, zIndex: 0, pointerEvents: 'none' }}>
          <ParticleCanvas />
        </div>
        <div className="absolute top-[-20%] left-[-10%] w-[60%] h-[150%] bg-[var(--brand)]/5 blur-[150px] -z-10 rounded-full"></div>
        <div className="space-y-12 relative z-10">
          <div className="inline-flex items-center gap-4 bg-white/[0.02] border border-white/5 px-6 py-3 rounded-full group cursor-default">
             <div className="w-2.5 h-2.5 rounded-full bg-[var(--brand)] animate-ping"></div>
             <p className="text-[11px] font-black uppercase tracking-[0.4em] text-white/90 group-hover:text-[var(--brand)] transition-colors">
               Enterprise OS 0.4 Launch
             </p>
          </div>

          <h1 className="text-balance text-7xl font-bold leading-[1.02] tracking-tighter text-white sm:text-8xl lg:text-9xl tx-glitch"
            data-text="Focus. Build. Ship Results.">
            Focus. <span className="text-white/60">Build.</span>
            <br />
            Ship <span className="text-[var(--brand)]">Results.</span>
          </h1>

          <p className="max-w-2xl text-2xl text-white/60 font-medium leading-relaxed italic">
            VM TaskX is the premier command surface for high-velocity squads. Build mission-critical workflows with absolute operational clarity.
          </p>

          <div className="flex flex-wrap gap-8 pt-6">
            <button
              type="button"
              onClick={() => openAuth('signup')}
              className="px-12 py-6 rounded-[2rem] bg-[var(--brand)] text-white text-sm font-black uppercase tracking-[0.2em] shadow-[0_35px_80px_rgba(13,159,127,0.4)] hover:scale-105 active:scale-95 transition-all"
            >
              Start Free Trial
            </button>
            <button
              type="button"
              onClick={() => openAuth('login')}
              className="px-12 py-6 rounded-[2rem] bg-white/10 border border-white/20 text-white/80 text-sm font-black uppercase tracking-[0.2em] hover:text-white hover:bg-white/20 transition-all"
            >
              Interactive Demo
            </button>
          </div>
        </div>

        <div className="relative group perspective-1000 z-10">
          <div className="absolute inset-0 bg-gradient-to-tr from-[var(--brand)]/20 to-transparent blur-[120px] rounded-full group-hover:scale-110 transition-transform duration-1000"></div>
          <div className="relative transform-gpu transition-all duration-1000 group-hover:rotate-1">
             <DashboardPreview />
          </div>
        </div>
      </section>

      {/* Aurora Wave Divider */}
      <AuroraWave />

      {/* 🌊 Workflow Protocol */}
      <section className="space-y-16">
        <div className="text-center md:text-left space-y-4">
          <p className="text-[11px] font-black uppercase tracking-[0.5em] text-[var(--brand)] font-bold">
            OPERATIONAL FRAMEWORK
          </p>
          <h2 className="text-5xl font-bold text-white sm:text-7xl tracking-tighter tx-glitch"
            data-text="Initiate → Sync → Deploy">
            Initiate <ArrowRight className="inline mx-4 opacity-30" /> Sync <ArrowRight className="inline mx-4 opacity-30" /> Deploy
          </h2>
        </div>
        <div className="grid gap-8 sm:grid-cols-2 xl:grid-cols-4">
          {FLOW_STEPS.map((step, index) => (
            <WorkflowStep
              key={step.title}
              index={index}
              title={step.title}
              text={step.text}
            />
          ))}
        </div>
      </section>

      {/* 🧠 AI Engine Section */}
      <section className="grid gap-16 rounded-[4rem] border border-white/10 bg-white/[0.02] p-12 lg:p-20 lg:grid-cols-2 lg:items-center relative overflow-hidden group tx-holo">
        <div className="absolute top-0 right-0 w-full h-full bg-gradient-to-l from-[var(--brand)]/20 to-transparent blur-[120px] pointer-events-none transition-all duration-1000"></div>
        
        <div className="space-y-10 relative z-10">
          <p className="text-[11px] font-black uppercase tracking-[0.5em] text-[var(--brand)] font-bold">
            INTELLIGENCE CORE
          </p>
          <h2 className="text-5xl font-bold text-white sm:text-7xl tracking-tighter leading-[1.05] tx-glitch"
            data-text="Adaptive throughput optimization">
            Adaptive throughput <span className="text-[var(--brand)] font-black">optimization</span>
          </h2>
          <p className="text-2xl text-white/50 font-medium leading-relaxed max-w-xl">
            The TaskX engine continuously analyzes operational signals to predict bottlenecks before they impact your delivery velocity.
          </p>
          <div className="flex items-center gap-10">
             <div className="space-y-1">
                <p className="text-4xl font-bold text-white">42%</p>
                <p className="text-[10px] font-black uppercase tracking-widest text-[var(--brand)]">Faster Cycling</p>
             </div>
             <div className="w-px h-12 bg-white/20"></div>
             <div className="space-y-1">
                <p className="text-4xl font-bold text-white">99%</p>
                <p className="text-[10px] font-black uppercase tracking-widest text-[var(--brand)]">Efficiency Index</p>
             </div>
          </div>
        </div>

        <div className="relative overflow-hidden rounded-[3rem] border border-white/10 bg-black/60 p-12 backdrop-blur-[120px] min-h-[400px] shadow-2xl transition-all hover:bg-black/80">
          <svg
            viewBox="0 0 420 200"
            className="h-64 w-full opacity-60 group-hover:opacity-100 transition-opacity duration-1000"
            preserveAspectRatio="none"
          >
            <path
              d="M0,155 C45,140 65,115 95,120 C140,128 150,40 210,62 C250,76 280,120 310,84 C336,54 360,40 420,12"
              fill="none"
              stroke="var(--brand)"
              strokeWidth="5"
              className="graph-path shadow-[0_0_40px_var(--brand)]"
            />
          </svg>

          <div className="absolute top-12 right-12 flex items-center gap-4 px-6 py-3 rounded-2xl bg-rose-500/20 border border-rose-500/30 shadow-2xl">
             <div className="w-2.5 h-2.5 rounded-full bg-rose-400 animate-pulse"></div>
             <p className="text-[11px] font-black uppercase tracking-[0.2em] text-rose-100">SLA RISK: DETECTED</p>
          </div>
          
          <div className="absolute bottom-12 left-12 p-8 rounded-[2rem] bg-white/[0.05] border border-white/10 backdrop-blur-2xl max-w-[280px]">
             <Shield size={24} className="text-[var(--brand)] mb-6 animate-pulse" />
             <p className="text-sm font-bold text-white/70 leading-relaxed tracking-tight underline cursor-pointer hover:text-[var(--brand)] transition-colors">AUTOMATIC REBALANCING TRIGGERED FOR CLUSTER BRAVO</p>
          </div>
        </div>
      </section>

      {/* Aurora Wave Divider */}
      <AuroraWave />

      {/* 🚀 Interactive Simulation */}
      <section className="space-y-16">
        <div className="flex flex-wrap items-end justify-between gap-8 px-4">
          <div className="space-y-4">
            <p className="text-[11px] font-black uppercase tracking-[0.5em] text-[var(--brand)]">
              EXPERIENCE THE INTERFACE
            </p>
            <h2 className="text-5xl font-bold text-white tracking-tighter">Mission Control Simulation</h2>
          </div>
          <button
            type="button"
            onClick={() => setBoard(cloneBoard())}
            className="rounded-2xl border border-white/20 bg-white/10 px-8 py-4 text-[11px] font-black uppercase tracking-widest text-white/70 hover:text-white hover:bg-white/20 transition-all shadow-xl"
          >
            Reset Environment
          </button>
        </div>

        <div className="grid items-start gap-10 lg:grid-cols-3">
          {(Object.keys(board) as BoardLane[]).map((lane) => (
            <section
              key={lane}
              onDragOver={(event) => event.preventDefault()}
              onDrop={(event) => {
                event.preventDefault();
                const taskId = event.dataTransfer.getData('text/task-id');
                if (!taskId) return;
                moveTaskToLane(taskId, lane);
                setDraggingId(null);
              }}
              className={`rounded-[3.5rem] border p-10 min-h-[500px] transition-all duration-500 ${LANE_META[lane].tone} shadow-2xl`}
            >
              <h3 className="mb-10 text-[11px] font-black uppercase tracking-[0.4em] text-white/30 px-4">
                {LANE_META[lane].title}
              </h3>

              {board[lane].length === 0 ? (
                <div className="h-48 rounded-[2.5rem] border border-dashed border-white/10 bg-white/[0.02] flex items-center justify-center text-[11px] font-black uppercase tracking-widest text-white/10">
                  Static Space
                </div>
              ) : (
                <div className="space-y-6">
                  {board[lane].map((task) => (
                    <TiltCard
                      key={task.id}
                      className={`group rounded-[2.5rem] border border-white/10 bg-black/60 p-8 tx-holo ${
                        draggingId === task.id ? 'opacity-20' : 'opacity-100'
                      }`}
                    >
                      <article
                        draggable
                        onDragStart={(event) => {
                          event.dataTransfer.setData('text/task-id', task.id);
                          setDraggingId(task.id);
                        }}
                        onDragEnd={() => setDraggingId(null)}
                      >
                        <h4 className="text-xl font-bold text-white/90 group-hover:text-white transition-colors tracking-tight leading-snug">{task.title}</h4>
                        <div className="mt-8 flex items-center justify-between pt-6 border-t border-white/10">
                          <span className="text-[10px] font-black uppercase tracking-widest text-white/40 group-hover:text-[var(--brand)] transition-colors">{task.priority} Priority</span>
                          <button
                            type="button"
                            onClick={() => cycleLane(task.id)}
                            className="rounded-[1.2rem] border border-[var(--brand)]/40 bg-[var(--brand)]/20 px-5 py-2.5 text-[10px] font-black uppercase tracking-widest text-[var(--brand)] hover:bg-[var(--brand)] hover:text-white transition-all shadow-[0_10px_30px_rgba(13,159,127,0.4)] font-bold"
                          >
                            Execute
                          </button>
                        </div>
                      </article>
                    </TiltCard>
                  ))}
                </div>
              )}
            </section>
          ))}
        </div>
      </section>

      {/* 🤝 Trust Section */}
      <section className="relative overflow-hidden rounded-[5rem] border border-white/10 p-20 md:p-32 text-center group bg-white/[0.02] backdrop-blur-3xl shadow-2xl tx-holo">
        <div className="absolute inset-0 bg-gradient-to-br from-[var(--brand)]/20 via-transparent to-[var(--brand-strong)]/10 blur-[150px] pointer-events-none group-hover:scale-110 transition-transform duration-1000"></div>
        <div className="relative z-10 mx-auto max-w-4xl space-y-12">
          <div className="flex justify-center -space-x-4 mb-8 scale-110">
             {[1,2,3,4].map(i => (
               <div key={i} className="w-16 h-16 rounded-full bg-stone-900 border-4 border-[#020a09] flex items-center justify-center text-sm font-black text-white/40 shadow-2xl">
                  {String.fromCharCode(64 + i)}
               </div>
             ))}
          </div>
          <h2 className="text-balance text-6xl font-bold text-white sm:text-8xl tracking-tighter leading-tight tx-glitch"
            data-text="Deploy your operations with confidence.">
            Deploy your <span className="text-[var(--brand)] font-black">operations</span> with confidence.
          </h2>
          <p className="text-2xl text-white/60 font-medium leading-relaxed max-w-2xl mx-auto italic">
            Join the global squads scaling their delivery velocity with VM TaskX.
          </p>
          <div className="flex flex-wrap justify-center gap-8 pt-10">
            <button
              type="button"
              onClick={() => openAuth('signup')}
              className="px-16 py-8 rounded-[3rem] bg-[var(--brand)] text-white text-sm font-black uppercase tracking-[0.4em] shadow-[0_50px_120px_rgba(13,159,127,0.6)] hover:scale-105 active:scale-95 transition-all"
            >
              Get Started Now
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
