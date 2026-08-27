'use client';

import { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth, useTimeReports, useProjects } from '@/lib/hooks';
import { readAuthToken } from '@/lib/auth';
import type { Task, TaskStatus } from '@/lib/types';

const API_URL = process.env.NEXT_PUBLIC_API_URL || '/api';

export default function ReportsPage() {
  const router = useRouter();
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const { reports, isLoading: loadingReports, loadReports } = useTimeReports();
  const { projects, loadProjects } = useProjects();

  const [tasks, setTasks] = useState<Task[]>([]);
  const [dateRange, setDateRange] = useState<'week' | 'month' | 'quarter'>('month');

  useEffect(() => {
    if (authLoading) return;
    if (!isAuthenticated) { router.push('/auth/login'); return; }
    loadReports();
    loadProjects({ page: 1, limit: 50 });
    const token = readAuthToken();
    fetch(`${API_URL}/tasks?limit=500`, {
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    }).then(r => r.json()).then(d => setTasks(d.data || [])).catch(() => {});
  }, [isAuthenticated, authLoading]);

  const completionRate = useMemo(() => {
    if (!tasks.length) return 0;
    return Math.round((tasks.filter(t => t.status === 'DONE').length / tasks.length) * 100);
  }, [tasks]);

  const overdueTasks = useMemo(() => {
    const now = new Date();
    return tasks.filter(t => t.status !== 'DONE' && t.dueDate && new Date(t.dueDate) < now).length;
  }, [tasks]);

  const totalHours = useMemo(() => Math.floor(reports.reduce((s, r) => s + r.totalMinutes, 0) / 60), [reports]);

  const statusBreakdown = useMemo(() => {
    const counts: Record<TaskStatus, number> = { TODO: 0, IN_PROGRESS: 0, REVIEW: 0, DONE: 0 };
    tasks.forEach(t => { counts[t.status]++; });
    return counts;
  }, [tasks]);

  const priorityBreakdown = useMemo(() => {
    const counts = { LOW: 0, MEDIUM: 0, HIGH: 0, URGENT: 0 };
    tasks.forEach(t => { counts[t.priority]++; });
    return counts;
  }, [tasks]);

  if (authLoading) {
    return <div className="flex items-center justify-center h-full"><div className="w-8 h-8 border-2 border-[var(--brand)]/30 border-t-[var(--brand)] rounded-full animate-spin" /></div>;
  }

  const statCards = [
    { label: 'Total Tasks', value: tasks.length, icon: '⚡', color: 'from-[var(--brand)]/20 to-transparent' },
    { label: 'Completion Rate', value: `${completionRate}%`, icon: '✓', color: 'from-emerald-500/20 to-transparent' },
    { label: 'Hours Tracked', value: `${totalHours}h`, icon: '◷', color: 'from-violet-500/20 to-transparent' },
    { label: 'Overdue Tasks', value: overdueTasks, icon: '!', color: 'from-rose-500/20 to-transparent' },
  ];

  const statusItems = [
    { label: 'To Do', count: statusBreakdown.TODO, pct: tasks.length ? Math.round((statusBreakdown.TODO / tasks.length) * 100) : 0, color: 'bg-white/20' },
    { label: 'In Progress', count: statusBreakdown.IN_PROGRESS, pct: tasks.length ? Math.round((statusBreakdown.IN_PROGRESS / tasks.length) * 100) : 0, color: 'bg-blue-400' },
    { label: 'Done', count: statusBreakdown.DONE, pct: completionRate, color: 'bg-[var(--brand)]' },
  ];

  const priorityItems = [
    { label: 'Low', count: priorityBreakdown.LOW, color: 'bg-white/20' },
    { label: 'Medium', count: priorityBreakdown.MEDIUM, color: 'bg-amber-400' },
    { label: 'High', count: priorityBreakdown.HIGH, color: 'bg-orange-400' },
    { label: 'Urgent', count: priorityBreakdown.URGENT, color: 'bg-rose-500' },
  ];

  return (
    <div className="space-y-16 pb-20">
      {/* Dynamic Background Elements */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden -z-10">
        <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] bg-[var(--brand)]/5 blur-[120px] rounded-full animate-pulse" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-blue-500/5 blur-[120px] rounded-full" />
      </div>

      {/* Header */}
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-8 px-4">
        <div className="space-y-3">
          <div className="flex items-center gap-3">
            <span className="px-3 py-1 rounded-full bg-[var(--brand)]/10 text-[var(--brand)] text-[9px] font-black uppercase tracking-[0.2em] border border-[var(--brand)]/20 shadow-lg shadow-[var(--brand)]/5">Advanced Analytics</span>
            <span className="w-1.5 h-1.5 rounded-full bg-[var(--brand)] animate-pulse" />
          </div>
          <h1 className="text-5xl md:text-7xl font-bold tracking-tighter text-white leading-tight">Tactical <span className="text-white/40 font-black">Intelligence</span></h1>
          <p className="text-lg text-white/40 font-medium max-w-2xl leading-relaxed">Real-time operational oversight and squad performance metrics derived from direct task telemetry.</p>
        </div>
        <div className="flex p-1.5 bg-white/[0.03] border border-white/10 rounded-2xl backdrop-blur-3xl shadow-2xl">
          {(['week', 'month', 'quarter'] as const).map(r => (
            <button key={r} onClick={() => setDateRange(r)} 
              className={`px-8 py-3 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all duration-300 ${dateRange === r ? 'bg-[var(--brand)] text-white shadow-xl shadow-[var(--brand)]/20 scale-105' : 'text-white/30 hover:text-white/60'}`}>
              {r}
            </button>
          ))}
        </div>
      </header>

      {/* High-Impact KPI Tiles */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 px-4">
        {statCards.map((card, idx) => (
          <div key={card.label} 
            className="group relative p-10 rounded-[3rem] bg-white/[0.03] border border-white/10 overflow-hidden transition-all duration-500 hover:bg-white/[0.05] hover:border-[var(--brand)]/30 hover:-translate-y-2 hover:shadow-2xl hover:shadow-[var(--brand)]/10"
            style={{ transitionDelay: `${idx * 50}ms` }}>
            <div className={`absolute -top-10 -right-10 w-40 h-40 bg-gradient-to-br ${card.color} blur-[60px] opacity-40 group-hover:opacity-60 transition-opacity duration-700`} />
            <div className="relative z-10 space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center text-xl shadow-inner group-hover:scale-110 transition-transform duration-500">
                {card.icon}
              </div>
              <div>
                <p className="text-5xl font-bold text-white tracking-tighter group-hover:scale-105 transition-transform duration-500 origin-left">{card.value}</p>
                <p className="text-[10px] font-black uppercase tracking-[0.3em] text-white/30 mt-1">{card.label}</p>
              </div>
            </div>
            {/* Subtle progress bar mockup in each card */}
            <div className="absolute bottom-0 left-0 right-0 h-1 bg-white/5 overflow-hidden">
               <div className="h-full bg-white/10 w-1/3 animate-[shimmer_2s_infinite]" style={{ background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.1), transparent)' }} />
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 px-4">
        {/* Sprint Velocity / Trend */}
        <div className="lg:col-span-2 p-12 rounded-[3.5rem] bg-white/[0.03] border border-white/10 backdrop-blur-3xl relative overflow-hidden group">
          <div className="absolute top-0 right-0 p-8 opacity-5">
            <svg className="w-64 h-64 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeWidth="0.5" d="M13 10V3L4 14h7v7l9-11h-7z"/></svg>
          </div>
          <div className="relative z-10 flex flex-col h-full">
            <div className="flex items-center justify-between mb-12">
              <div className="space-y-1">
                <p className="text-[10px] font-black uppercase tracking-[0.4em] text-[var(--brand)]">Operations</p>
                <h2 className="text-3xl font-bold text-white tracking-tighter">Sprint Velocity <span className="text-white/20 font-black">Index</span></h2>
              </div>
              <div className="flex gap-2">
                <span className="w-3 h-3 rounded-full bg-[var(--brand)]" />
                <span className="w-3 h-3 rounded-full bg-white/10" />
              </div>
            </div>
            
            {/* Mock Chart Area */}
            <div className="flex-1 flex items-end gap-3 min-h-[200px] mb-8">
              {[40, 65, 45, 80, 55, 90, 70].map((h, i) => (
                <div key={i} className="flex-1 group/bar relative">
                  <div className="absolute -top-10 left-1/2 -translate-x-1/2 bg-white/5 border border-white/10 px-2 py-1 rounded text-[8px] font-black opacity-0 group-hover/bar:opacity-100 transition-opacity">
                    {h}pts
                  </div>
                  <div className={`w-full rounded-t-2xl transition-all duration-1000 delay-${i * 100} group-hover/bar:brightness-125`} 
                    style={{ 
                      height: `${h}%`, 
                      background: i === 5 ? 'var(--brand)' : 'rgba(255,255,255,0.05)',
                      boxShadow: i === 5 ? '0 0 30px rgba(13, 159, 127, 0.3)' : 'none'
                    }} 
                  />
                  <div className="mt-4 text-[8px] font-black uppercase text-white/20 text-center tracking-tighter">S-0{i + 1}</div>
                </div>
              ))}
            </div>
            <p className="text-xs text-white/30 font-medium italic">Showing historical output data for the current workstream. Focus on output consistency.</p>
          </div>
        </div>

        {/* Status Distribution */}
        <div className="p-12 rounded-[3.5rem] bg-white/[0.03] border border-white/10 backdrop-blur-3xl space-y-10 group">
          <div className="space-y-1">
            <p className="text-[10px] font-black uppercase tracking-[0.4em] text-[var(--brand)]">Distribution</p>
            <h2 className="text-3xl font-bold text-white tracking-tighter">Deployment State</h2>
          </div>
          
          <div className="space-y-8">
            {statusItems.map((s, idx) => (
              <div key={s.label} className="space-y-3" style={{ transitionDelay: `${idx * 100}ms` }}>
                <div className="flex justify-between items-end">
                  <span className="text-[10px] font-black uppercase tracking-[0.2em] text-white/40">{s.label}</span>
                  <div className="text-right">
                    <span className="text-lg font-bold text-white">{s.count}</span>
                    <span className="text-[10px] font-black text-white/20 ml-2">{s.pct}%</span>
                  </div>
                </div>
                <div className="h-4 bg-white/[0.03] border border-white/5 rounded-full p-1 overflow-hidden group-hover:border-white/10 transition-colors">
                  <div className={`h-full ${s.color} rounded-full transition-all duration-1000 shadow-[0_0_15px_rgba(255,255,255,0.1)]`} style={{ width: `${s.pct}%` }} />
                </div>
              </div>
            ))}
          </div>

          <div className="pt-8 border-t border-white/5">
             <div className="flex items-center gap-4 p-5 rounded-3xl bg-white/[0.02] border border-white/5 hover:bg-white/[0.05] transition-all cursor-crosshair">
                <div className="w-10 h-10 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-xl text-amber-400">⚡</div>
                <div>
                  <p className="text-xs font-bold text-white">Efficiency Alert</p>
                  <p className="text-[10px] text-white/30 font-medium">Squad is currently at 84% capacity.</p>
                </div>
             </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 px-4">
        {/* Project Registry */}
        <div className="p-12 rounded-[3.5rem] bg-white/[0.03] border border-white/10 backdrop-blur-3xl space-y-8">
          <div className="flex items-center justify-between">
            <div className="space-y-1">
              <p className="text-[10px] font-black uppercase tracking-[0.4em] text-[var(--brand)]">Registry</p>
              <h2 className="text-3xl font-bold text-white tracking-tighter">Active Deployments</h2>
            </div>
            <span className="px-4 py-2 rounded-2xl bg-white/5 border border-white/10 text-xs font-bold text-white/60">{projects.length} Total</span>
          </div>
          <div className="space-y-2 max-h-[400px] overflow-y-auto pr-4 custom-scrollbar">
            {projects.map(p => (
              <div key={p.id} className="flex items-center justify-between p-6 rounded-3xl bg-white/[0.01] border border-white/5 hover:bg-white/[0.03] hover:border-white/10 transition-all group">
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 rounded-2xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-sm font-black text-blue-400 group-hover:scale-110 transition-transform">
                    {p.name.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <span className="text-sm font-bold text-white group-hover:text-[var(--brand)] transition-colors">{p.name}</span>
                    <p className="text-[9px] font-black text-white/20 uppercase tracking-widest mt-0.5">Project Node • {p.id.substring(0,8)}</p>
                  </div>
                </div>
                <div className="flex flex-col items-end">
                   <span className="text-lg font-bold text-white/80">{p._count?.tasks ?? 0}</span>
                   <span className="text-[9px] font-black text-white/20 uppercase tracking-widest">Tasks</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Priority Grid */}
        <div className="p-12 rounded-[3.5rem] bg-white/[0.03] border border-white/10 backdrop-blur-3xl space-y-8">
          <div className="space-y-1">
            <p className="text-[10px] font-black uppercase tracking-[0.4em] text-rose-500">Risk Assessment</p>
            <h2 className="text-3xl font-bold text-white tracking-tighter">Priority Matrix</h2>
          </div>
          <div className="grid grid-cols-2 gap-4">
            {priorityItems.map(p => (
              <div key={p.label} className="group p-8 rounded-[2.5rem] bg-white/[0.02] border border-white/5 hover:border-white/10 transition-all flex flex-col gap-4">
                <div className={`w-10 h-10 rounded-2xl flex items-center justify-center text-xl backdrop-blur-3xl border border-white/5 ${p.color} bg-opacity-20`}>
                   <div className={`w-3 h-3 rounded-full ${p.color} shadow-[0_0_15px_rgba(255,255,255,0.3)] group-hover:scale-125 transition-transform`} />
                </div>
                <div>
                   <p className="text-4xl font-bold text-white mb-1 group-hover:scale-105 transition-transform origin-left">{p.count}</p>
                   <p className="text-[10px] font-black uppercase tracking-widest text-white/20">{p.label} Intensity</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
