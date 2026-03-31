'use client';

import { useMemo, useState } from 'react';
import { useAuthOverlay } from '@/components/marketing/marketing-shell';

type BoardLane = 'todo' | 'inProgress' | 'done';
type BoardTask = {
  id: string;
  title: string;
  priority: 'Low' | 'Medium' | 'High';
};

const FLOW_STEPS = [
  {
    title: 'Create Task',
    text: 'Spin up work items with dependencies, deadlines, and owners in seconds.',
  },
  {
    title: 'Assign',
    text: 'Route tasks to the right teams with role-based controls and approvals.',
  },
  {
    title: 'Track',
    text: 'Monitor status, blockers, and SLA health through live visual telemetry.',
  },
  {
    title: 'Complete',
    text: 'Close the loop with audit logs, reporting, and performance insights.',
  },
];

const STORY_FEATURES = [
  {
    title: 'Unified Planning',
    summary: 'Plan sprints, projects, and operations from one command surface.',
    bullets: ['Cross-team roadmap', 'Dependency visibility', 'Outcome tracking'],
    metric: '98%',
    metricLabel: 'Planning clarity',
  },
  {
    title: 'Execution Intelligence',
    summary: 'Automate priority and work balancing with intelligent workload signals.',
    bullets: ['Auto-prioritization', 'Risk alerts', 'Capacity forecasting'],
    metric: '42%',
    metricLabel: 'Faster cycle time',
  },
  {
    title: 'Operational Trust',
    summary: 'Give leaders real-time confidence with complete, transparent delivery.',
    bullets: ['Live dashboards', 'Audit-ready timeline', 'Role-aware insights'],
    metric: '3.4x',
    metricLabel: 'Delivery predictability',
  },
];

const TESTIMONIALS = [
  {
    quote: 'VM TaskX replaced three tools and still feels faster than one.',
    role: 'Product Director, SaaS Startup',
  },
  {
    quote: 'Our enterprise program office now tracks 60+ squads without chaos.',
    role: 'PMO Lead, Enterprise Group',
  },
  {
    quote: 'The workflow automation alone saved us hours every week.',
    role: 'Operations Manager, Agency',
  },
  {
    quote: 'It feels like a live product environment before anyone logs in.',
    role: 'CTO, Scaling Team',
  },
];

const INITIAL_BOARD: Record<BoardLane, BoardTask[]> = {
  todo: [
    { id: 't-1', title: 'Design onboarding workflow', priority: 'High' },
    { id: 't-2', title: 'Define Q2 delivery metrics', priority: 'Medium' },
  ],
  inProgress: [
    { id: 't-3', title: 'Implement project automation rules', priority: 'High' },
  ],
  done: [{ id: 't-4', title: 'Migrate legacy task archives', priority: 'Low' }],
};

const LANE_META: Record<BoardLane, { title: string; tone: string }> = {
  todo: { title: 'Todo', tone: 'border-slate-400/40 bg-slate-500/10' },
  inProgress: {
    title: 'In Progress',
    tone: 'border-indigo-400/50 bg-indigo-500/15',
  },
  done: { title: 'Done', tone: 'border-teal-400/50 bg-teal-500/15' },
};

function cloneBoard(): Record<BoardLane, BoardTask[]> {
  return {
    todo: INITIAL_BOARD.todo.map((task) => ({ ...task })),
    inProgress: INITIAL_BOARD.inProgress.map((task) => ({ ...task })),
    done: INITIAL_BOARD.done.map((task) => ({ ...task })),
  };
}

function DashboardPreview() {
  const tasks = useMemo(
    () => [
      { title: 'Sprint planning', meta: '9 tasks due today' },
      { title: 'Client migration', meta: '4 blockers resolved' },
      { title: 'Automation rollout', meta: '12 triggers active' },
    ],
    [],
  );

  const bars = [34, 59, 78, 42, 66];
  const active = 1;

  return (
    <div className="glass-panel pointer-events-none relative h-[420px] w-full overflow-hidden rounded-3xl p-5 md:h-[440px]">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(99,102,241,0.2),transparent_46%),radial-gradient(circle_at_85%_20%,rgba(45,212,191,0.2),transparent_44%)]" />

      <div className="relative z-10 grid h-full grid-rows-[auto_1fr_auto] gap-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-slate-300">
              Live Workspace
            </p>
            <h3 className="text-lg font-semibold text-white">Delivery Control Center</h3>
          </div>
          <span className="rounded-full border border-teal-300/50 bg-teal-400/20 px-3 py-1 text-xs text-teal-200">
            Real-time sync
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 lg:grid-cols-[1.1fr_0.9fr]">
          <div className="space-y-3">
            {tasks.map((task, index) => (
              <article
                key={task.title}
                className={`rounded-2xl border px-4 py-3 transition ${
                  active === index
                    ? 'border-cyan-300/60 bg-cyan-400/15'
                    : 'border-white/20 bg-slate-900/30'
                }`}
              >
                <h4 className="font-medium text-white">{task.title}</h4>
                <p className="text-sm text-slate-300">{task.meta}</p>
              </article>
            ))}
          </div>

          <div className="rounded-2xl border border-white/15 bg-slate-900/35 p-4">
            <p className="text-xs uppercase tracking-[0.16em] text-slate-300">
              Throughput
            </p>
            <div className="mt-4 flex h-32 items-end gap-2">
              {bars.map((value, index) => (
                <div
                  key={`bar-${index}`}
                  className="w-full rounded-t-lg bg-gradient-to-t from-indigo-500 via-purple-500 to-teal-400"
                  style={{ height: `${value}%` }}
                />
              ))}
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-white/15 bg-slate-900/35 p-3 text-sm text-slate-200">
          AI Suggestion: move <span className="text-cyan-200">Client migration</span>{' '}
          to priority lane based on SLA risk.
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
    <article
      className="workflow-step rounded-3xl border border-white/20 bg-slate-900/40 p-6"
    >
      <p className="text-xs uppercase tracking-[0.2em] text-cyan-300/90">
        Step {index + 1}
      </p>
      <h3 className="mt-2 text-2xl font-semibold text-white">{title}</h3>
      <p className="mt-2 text-slate-300">{text}</p>
    </article>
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

  const activeStory = STORY_FEATURES[0];

  return (
    <div className="space-y-10 pb-8 md:space-y-12">
      <section className="grid gap-8 lg:grid-cols-[1.08fr_0.92fr] lg:items-center">
        <div className="space-y-7">
          <p className="inline-flex rounded-full border border-cyan-300/30 bg-cyan-300/10 px-4 py-1 text-xs uppercase tracking-[0.2em] text-cyan-200">
            Intelligent Work Management Platform
          </p>

          <h1 className="text-balance text-4xl font-semibold leading-tight text-white sm:text-5xl lg:text-6xl">
            Work Smarter.
            <br />
            Deliver Faster.
            <br />
            Scale Without Chaos.
          </h1>

          <p className="max-w-2xl text-lg text-slate-300">
            VM TaskX is a premium SaaS command center for modern teams. Build
            workflows, automate task orchestration, and monitor performance with a
            product-like experience before login.
          </p>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => openAuth('signup')}
              className="hero-btn-glow rounded-2xl border border-cyan-300/70 bg-gradient-to-r from-indigo-500 via-purple-500 to-teal-400 px-6 py-3 font-semibold text-white"
            >
              Get Started Free
            </button>
            <button
              type="button"
              onClick={() => openAuth('login')}
              className="rounded-2xl border border-white/30 px-6 py-3 font-semibold text-white transition hover:border-cyan-300/70 hover:text-cyan-100"
            >
              Book Demo
            </button>
          </div>
        </div>

        <div>
          <DashboardPreview />
        </div>
      </section>

      <section className="space-y-6">
        <div>
          <p className="text-sm uppercase tracking-[0.2em] text-cyan-300/80">
            How Work Flows in VM TaskX
          </p>
          <h2 className="mt-2 text-3xl font-semibold text-white sm:text-4xl">
            Create → Assign → Track → Complete
          </h2>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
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

      <section className="grid gap-8 rounded-3xl border border-white/15 bg-slate-900/30 p-6 lg:grid-cols-[1fr_1fr] lg:items-center">
        <div className="space-y-4">
          <p className="text-sm uppercase tracking-[0.2em] text-cyan-300/80">
            AI + Automation
          </p>
          <h2 className="text-3xl font-semibold text-white sm:text-4xl">
            Priority intelligence with adaptive automation
          </h2>
          <p className="text-slate-300">
            VM TaskX continuously analyzes delivery context and recommends the
            next best action, reducing bottlenecks before they impact outcomes.
          </p>
        </div>

        <div className="relative overflow-hidden rounded-3xl border border-white/15 bg-slate-950/60 p-5">
          <svg
            viewBox="0 0 420 200"
            className="h-52 w-full"
            preserveAspectRatio="none"
          >
            <defs>
              <linearGradient id="lineGradient" x1="0%" x2="100%" y1="0%" y2="0%">
                <stop offset="0%" stopColor="#818cf8" />
                <stop offset="50%" stopColor="#c084fc" />
                <stop offset="100%" stopColor="#2dd4bf" />
              </linearGradient>
            </defs>
            <path
              d="M0,155 C45,140 65,115 95,120 C140,128 150,40 210,62 C250,76 280,120 310,84 C336,54 360,40 420,12"
              fill="none"
              stroke="url(#lineGradient)"
              strokeWidth="4"
              className="graph-path"
            />
          </svg>

          <div className="floating-ui-card right-5 top-8">
            SLA risk: <span className="text-rose-300">High</span>
          </div>
          <div className="floating-ui-card left-8 top-24">
            Reassign 3 tasks to remove bottleneck
          </div>
          <div className="floating-ui-card bottom-8 left-16">
            Confidence score: <span className="text-teal-200">92%</span>
          </div>
        </div>
      </section>

      <section className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_420px]">
        <div className="space-y-6 md:space-y-7">
          <p className="text-sm uppercase tracking-[0.2em] text-cyan-300/80">
            Execution Storytelling
          </p>
          {STORY_FEATURES.map((feature, index) => (
            <article
              key={feature.title}
              data-index={index}
              className="rounded-3xl border border-white/15 bg-slate-900/30 p-5 md:p-6"
            >
              <h3 className="text-2xl font-semibold text-white md:text-3xl">{feature.title}</h3>
              <p className="mt-3 max-w-2xl text-slate-300">{feature.summary}</p>
              <ul className="mt-6 space-y-2 text-slate-200">
                {feature.bullets.map((bullet) => (
                  <li key={bullet}>• {bullet}</li>
                ))}
              </ul>
            </article>
          ))}
        </div>

        <aside className="lg:self-start">
          <div className="glass-panel rounded-3xl p-6">
            <p className="text-xs uppercase tracking-[0.2em] text-cyan-300/80">
              Feature Highlight
            </p>
            <h3 className="mt-2 text-2xl font-semibold text-white">
              {activeStory.title}
            </h3>
            <p className="mt-3 text-slate-300">{activeStory.summary}</p>
            <div className="mt-6 rounded-2xl border border-cyan-300/30 bg-cyan-300/10 p-5 text-center">
              <p className="text-4xl font-semibold text-cyan-100">{activeStory.metric}</p>
              <p className="mt-1 text-sm text-cyan-200/80">{activeStory.metricLabel}</p>
            </div>
          </div>
        </aside>
      </section>

      <section className="rounded-3xl border border-white/15 bg-slate-900/35 p-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-sm uppercase tracking-[0.2em] text-cyan-300/80">
              Product Simulation
            </p>
            <h2 className="mt-2 text-3xl font-semibold text-white">Interactive Kanban Demo</h2>
          </div>
          <p className="max-w-xl text-sm text-slate-300">
            Drag cards across lanes or click “Advance” to simulate movement.
          </p>
          <button
            type="button"
            onClick={() => setBoard(cloneBoard())}
            className="rounded-xl border border-white/30 px-3 py-2 text-xs font-medium text-slate-200 hover:border-cyan-300/60 hover:text-white"
          >
            Reset Board
          </button>
        </div>

        <div className="mt-6 grid items-start gap-4 lg:grid-cols-3">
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
              className={`rounded-2xl border p-4 ${LANE_META[lane].tone}`}
            >
              <h3 className="mb-3 text-sm font-semibold uppercase tracking-[0.12em] text-white/90">
                {LANE_META[lane].title}
              </h3>

              {board[lane].length === 0 ? (
                <div className="rounded-xl border border-dashed border-white/20 bg-slate-900/35 p-4 text-sm text-slate-300">
                  No tasks in this lane.
                </div>
              ) : (
                <div className="space-y-3">
                  {board[lane].map((task) => (
                    <article
                      key={task.id}
                      draggable
                      onDragStart={(event) => {
                        event.dataTransfer.setData('text/task-id', task.id);
                        setDraggingId(task.id);
                      }}
                      onDragEnd={() => setDraggingId(null)}
                      className={`rounded-xl border border-white/20 bg-slate-900/45 p-3 transition ${
                        draggingId === task.id ? 'task-dragging' : ''
                      }`}
                    >
                      <p className="font-medium text-white">{task.title}</p>
                      <div className="mt-2 flex items-center justify-between">
                        <span className="text-xs text-slate-300">{task.priority} priority</span>
                        <button
                          type="button"
                          onClick={() => cycleLane(task.id)}
                          className="rounded-lg border border-cyan-300/40 px-2 py-1 text-xs text-cyan-200 hover:border-cyan-200"
                        >
                          Advance
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          ))}
        </div>
      </section>

      <section className="space-y-5">
        <div>
          <p className="text-sm uppercase tracking-[0.2em] text-cyan-300/80">
            Customer Voices
          </p>
          <h2 className="mt-2 text-3xl font-semibold text-white">Teams scaling with VM TaskX</h2>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {TESTIMONIALS.map((item) => (
            <article
              key={item.role}
              className="testimonial-card rounded-2xl border border-white/15 bg-slate-900/55 p-5"
            >
              <p className="text-slate-100">“{item.quote}”</p>
              <p className="mt-3 text-sm text-cyan-200/80">{item.role}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="relative overflow-hidden rounded-[2rem] border border-white/20 p-10 text-center">
        <div className="cta-mesh absolute inset-0" />
        <div className="relative z-10 mx-auto max-w-3xl space-y-5">
          <h2 className="text-balance text-4xl font-semibold text-white sm:text-5xl">
            Ready to transform your workflow?
          </h2>
          <p className="text-lg text-slate-200">
            Start your free trial or schedule a guided walkthrough with our team.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => openAuth('signup')}
              className="hero-btn-glow rounded-2xl border border-cyan-300/70 bg-gradient-to-r from-indigo-500 via-purple-500 to-teal-400 px-6 py-3 font-semibold text-white"
            >
              Start Free Trial
            </button>
            <button
              type="button"
              onClick={() => openAuth('login')}
              className="rounded-2xl border border-white/35 px-6 py-3 font-semibold text-white hover:border-cyan-300/70"
            >
              Schedule Demo
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
