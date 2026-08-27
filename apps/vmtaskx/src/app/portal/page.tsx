'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { 
  BarChart3, 
  CheckCircle2, 
  Clock, 
  Users, 
  TrendingUp, 
  AlertCircle,
  LayoutGrid,
  Zap,
  MoreVertical,
  ChevronRight,
  Target
} from 'lucide-react';
import { useAuth, useProjects } from '@/lib/hooks';
import { getAuthHeaders, readAuthUser } from '@/lib/auth';

const API_URL = process.env.NEXT_PUBLIC_API_URL || '/api';

export default function PortalDashboard() {
  const router = useRouter();
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const { projects, loadProjects, isLoading: projectsLoading } = useProjects();
  const user = readAuthUser();
  const [dashboardData, setDashboardData] = useState<{ metrics: any; activityFeed: any[] } | null>(null);
  
  useEffect(() => {
    if (authLoading) return;
    if (!isAuthenticated) {
      router.push('/auth/login');
      return;
    }
    loadProjects({ page: 1, limit: 3 });

    fetch(`${API_URL}/tasks/dashboard-metrics`, {
      headers: getAuthHeaders(),
    })
      .then(res => res.json())
      .then(data => setDashboardData(data))
      .catch(err => console.error(err));
  }, [isAuthenticated, authLoading, loadProjects]);

  if (authLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="w-8 h-8 border-2 border-[var(--brand)]/30 border-t-[var(--brand)] rounded-full animate-spin"></div>
      </div>
    );
  }

  const metrics = [
    { label: 'Active Tasks', value: dashboardData?.metrics?.activeTasks || '0', icon: <Zap />, color: 'from-[#0d9f7f] to-[#059669]', trend: 'Live' },
    { label: 'Completion Rate', value: dashboardData?.metrics?.completionRate || '0%', icon: <CheckCircle2 />, color: 'from-[#10b981] to-[#059669]', trend: 'Live' },
    { label: 'Total Capacity', value: dashboardData?.metrics?.totalCapacity || '0', icon: <Users />, color: 'from-[#34d399] to-[#10b981]', trend: 'Live' },
    { label: 'Sprint Health', value: dashboardData?.metrics?.sprintHealth || 'N/A', icon: <TrendingUp />, color: 'from-[#059669] to-[#065f46]', trend: 'Live' },
  ];

  return (
    <div className="space-y-12">
      {/* Welcome Hero */}
      <section className="relative group overflow-hidden rounded-[3rem] bg-white/[0.01] border border-white/5 p-12 lg:p-20 shadow-2xl backdrop-blur-3xl">
        <div className="absolute top-[-50%] right-[-10%] w-[80%] h-[150%] bg-gradient-to-br from-[#0d9f7f]/10 via-emerald-500/5 to-transparent rounded-full blur-[120px] pointer-events-none group-hover:scale-110 transition-transform duration-1000"></div>
        
        <div className="relative z-10 space-y-8">
          <div className="flex items-center gap-4">
             <div className="w-2.5 h-2.5 rounded-full bg-[var(--brand)] animate-ping"></div>
             <p className="text-[10px] font-black uppercase tracking-[0.4em] text-[var(--brand)]/80">Command Surface 01</p>
          </div>
          <h1 className="text-5xl md:text-7xl font-bold tracking-tighter text-white max-w-3xl leading-[1.05]">
            Focus, <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#0d9f7f] to-[#34d399] font-black">Accelerate</span> & Deliver Results.
          </h1>
          <p className="text-lg text-white/70 max-w-2xl font-bold leading-relaxed italic">
            Welcome back, {user?.email?.split('@')[0] || 'User'}. You have 4 critical milestones to hit this week. VM TaskX systems are fully operational.
          </p>
          <div className="flex flex-wrap gap-6 pt-6">
            <button 
              onClick={() => router.push('/portal/tasks')}
              className="px-10 py-5 rounded-[1.5rem] bg-[var(--brand)] text-white text-xs font-black uppercase tracking-widest hover:scale-105 active:scale-95 transition-all shadow-[0_20px_50px_rgba(13,159,127,0.3)]"
            >
              Enter Task Board
            </button>
            <div className="px-10 py-5 rounded-[1.5rem] bg-white/10 border border-white/20 text-xs font-black uppercase tracking-widest text-white/60 hover:text-white hover:bg-white/20 cursor-pointer transition-all">
              View Roadmap
            </div>
          </div>
        </div>
      </section>

      {/* Metrics Grid */}
      <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-8">
        {metrics.map((m, idx) => (
          <div key={idx} className="group p-10 rounded-[3rem] bg-white/[0.01] border border-white/5 hover:bg-white/[0.02] transition-all hover:translate-y-[-6px] overflow-hidden relative">
            <div className={`absolute top-0 right-0 w-40 h-40 bg-gradient-to-br ${m.color} opacity-0 group-hover:opacity-[0.1] blur-3xl transition-opacity`}></div>
            <div className="flex items-start justify-between mb-10">
              <div className={`w-14 h-14 rounded-2xl bg-gradient-to-tr ${m.color} shadow-2xl flex items-center justify-center text-white`}>
                {m.icon}
              </div>
              <span className="text-[10px] font-black text-[var(--brand)]/60 uppercase tracking-widest bg-[var(--brand)]/5 px-3 py-1 rounded-full border border-[var(--brand)]/10">{m.trend}</span>
            </div>
            <div className="space-y-1">
              <p className="text-[10px] font-black tracking-[0.3em] text-white/40 uppercase">{m.label}</p>
              <p className="text-4xl font-bold text-white tracking-tighter">{m.value}</p>
            </div>
          </div>
        ))}
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-10">
        {/* Active Projects */}
        <div className="xl:col-span-2 space-y-8">
          <div className="flex items-center justify-between px-4">
            <h2 className="text-2xl font-bold text-white tracking-tighter">Active Workspaces</h2>
            <button 
              onClick={() => router.push('/portal/projects')}
              className="text-[10px] font-black uppercase tracking-widest text-white/40 hover:text-[var(--brand)] transition-colors underline decoration-[var(--brand)]/30 underline-offset-4"
            >
              System Gallery
            </button>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {projectsLoading ? (
              [1, 2].map(i => <div key={i} className="h-56 rounded-[3rem] bg-white/[0.01] border border-white/5 animate-pulse"></div>)
            ) : projects.length === 0 ? (
              <div className="col-span-2 h-56 rounded-[3rem] border border-dashed border-white/10 flex flex-col items-center justify-center text-center p-12">
                <Target className="w-10 h-10 text-white/5 mb-6" />
                <p className="text-sm text-white/20 font-bold uppercase tracking-widest">No active workspaces detected.</p>
              </div>
            ) : (
              projects.map(p => (
                <div key={p.id} className="group p-10 rounded-[3rem] bg-white/[0.01] border border-white/10 hover:border-[var(--brand)]/40 hover:bg-white/[0.02] transition-all cursor-pointer">
                  <div className="flex items-start justify-between mb-8">
                    <div className="w-14 h-14 rounded-2xl bg-white/5 flex items-center justify-center text-white/20 group-hover:text-[var(--brand)] group-hover:bg-[var(--brand)]/10 transition-all">
                      <LayoutGrid size={28} />
                    </div>
                    <MoreVertical size={20} className="text-white/10" />
                  </div>
                  <h3 className="text-xl font-bold text-white group-hover:text-[var(--brand)] transition-colors mb-3 tracking-tight">{p.name}</h3>
                  <div className="flex items-center gap-6 text-[10px] font-black uppercase tracking-[0.15em] text-white/40">
                     <span className="flex items-center gap-2"><Clock size={14}/> 2h ago</span>
                     <span className="flex items-center gap-2 text-[var(--brand)]/80"><Zap size={14}/> 12 Tasks</span>
                  </div>
                  <div className="mt-10 h-1.5 w-full bg-white/5 rounded-full overflow-hidden">
                     <div className="h-full w-[65%] bg-gradient-to-r from-[#0d9f7f] to-[#34d399] rounded-full shadow-[0_0_20px_rgba(13,159,127,0.5)] transition-all"></div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Real-time Activity Feed */}
        <div className="space-y-8">
          <div className="flex items-center justify-between px-4">
            <h2 className="text-2xl font-bold text-white tracking-tighter">System Feed</h2>
            <div className="flex items-center gap-3">
              <div className="w-2 h-2 rounded-full bg-[var(--brand)] animate-pulse"></div>
              <span className="text-[10px] font-black uppercase tracking-[0.3em] text-[var(--brand)]">Live</span>
            </div>
          </div>
          
          <div className="bg-black/20 border border-white/5 rounded-[3rem] p-10 space-y-10 backdrop-blur-3xl min-h-[500px]">
            {!dashboardData ? (
              <div className="flex justify-center items-center h-full"><div className="w-8 h-8 border-2 border-[var(--brand)]/30 border-t-[var(--brand)] rounded-full animate-spin"></div></div>
            ) : dashboardData.activityFeed.length === 0 ? (
              <p className="text-sm text-white/20 text-center py-10">No recent activity detected.</p>
            ) : (
              dashboardData.activityFeed.map((activity) => (
                <div key={activity.id} className="flex gap-6 group">
                  <div className="shrink-0 w-12 h-12 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center text-white/10 group-hover:text-[var(--brand)] group-hover:border-[var(--brand)]/20 transition-all">
                    <BarChart3 size={20} />
                  </div>
                  <div className="space-y-2">
                    <p className="text-sm font-bold text-white group-hover:text-[var(--brand)] transition-colors">
                      {activity.actor?.email} {String(activity.action).replace(/_/g, ' ').toLowerCase()} {activity.task?.title ? `on "${activity.task.title}"` : ''}
                    </p>
                    <p className="text-[10px] font-black uppercase tracking-[0.2em] text-white/30">
                      {new Date(activity.createdAt).toLocaleString()}
                    </p>
                  </div>
                </div>
              ))
            )}
            <button className="w-full py-5 mt-4 rounded-[1.5rem] bg-white/[0.02] border border-white/5 text-[10px] font-black uppercase tracking-widest text-white/20 hover:text-white hover:bg-white/5 transition-all">
              Load Historical Data
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
