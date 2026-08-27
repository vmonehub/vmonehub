'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, LayoutGrid, Clock, Zap, Target, ChevronRight, MoreVertical, X, Loader2 } from 'lucide-react';
import { useProjects, useAuth, useTeams } from '@/lib/hooks';

function CreateProjectModal({ onClose, onCreate }: {
  onClose: () => void;
  onCreate: (data: { name: string; description?: string; teamId: string }) => Promise<void>;
}) {
  const { teams, loadTeams, isLoading: teamsLoading } = useTeams();
  const [step, setStep] = useState<'loading' | 'need-team' | 'create'>('loading');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [teamId, setTeamId] = useState('');
  const [newTeamName, setNewTeamName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const API_URL = process.env.NEXT_PUBLIC_API_URL || '/api';

  useEffect(() => {
    loadTeams({ page: 1, limit: 50 }).then(res => {
      const list = (res as any)?.data ?? [];
      if (list.length === 0) {
        setStep('need-team');
      } else {
        setTeamId(list[0].id); // auto-select first team
        setStep('create');
      }
    }).catch(() => setStep('need-team'));
  }, [loadTeams]);

  // When teams load from state, pick first if not set
  useEffect(() => {
    if (teams.length > 0 && !teamId) setTeamId(teams[0].id);
    if (step === 'loading' && teams.length > 0) setStep('create');
  }, [teams]);

  const handleCreateTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTeamName.trim()) { setError('Team name is required.'); return; }
    setBusy(true); setError('');
    try {
      const { getAuthHeaders } = await import('@/lib/auth');
      const res = await fetch(`${API_URL}/teams`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
        body: JSON.stringify({ name: newTeamName.trim() }),
      });
      if (!res.ok) {
        const raw = await res.text();
        try { throw new Error(JSON.parse(raw)?.message || 'Failed to create team'); }
        catch { throw new Error(raw || 'Failed to create team'); }
      }
      const team = await res.json();
      setTeamId(team.id);
      setStep('create');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create team.');
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) { setError('Project name is required.'); return; }
    if (!teamId) { setError('Please select a team.'); return; }
    setBusy(true); setError('');
    try {
      await onCreate({ name: name.trim(), description: description.trim() || undefined, teamId });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create project.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="fixed inset-0 z-50 bg-[#020a09]/70 backdrop-blur-md" onClick={onClose} />
      <div className="fixed inset-0 z-50 flex items-center justify-center p-6 pointer-events-none">
        <div className="w-full max-w-lg bg-[#051a15]/60 backdrop-blur-[80px] border border-white/10 rounded-[3rem] p-12 shadow-[0_40px_120px_rgba(0,0,0,0.8)] pointer-events-auto">
          <div className="flex items-start justify-between mb-10">
            <div>
              <p className="text-[10px] font-black uppercase tracking-[0.4em] text-[var(--brand)] mb-2">
                {step === 'need-team' ? 'Step 1 of 2' : 'New Initiative'}
              </p>
              <h2 className="text-3xl font-bold text-white tracking-tighter">
                {step === 'loading' ? 'Loading...' : step === 'need-team' ? 'Create a Team First' : 'Create Project'}
              </h2>
              {step === 'need-team' && (
                <p className="text-xs text-white/30 font-bold mt-2">Projects require a team. Create one to continue.</p>
              )}
            </div>
            <button onClick={onClose} className="w-10 h-10 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center hover:bg-[var(--brand)] transition-all">
              <X size={16} />
            </button>
          </div>

          {/* Loading */}
          {step === 'loading' && (
            <div className="flex items-center justify-center py-12">
              <Loader2 size={28} className="animate-spin text-[var(--brand)]" />
            </div>
          )}

          {/* Step 1: Create team */}
          {step === 'need-team' && (
            <form onSubmit={handleCreateTeam} className="space-y-6" noValidate>
              <div className="space-y-2">
                <label className="text-[10px] font-black uppercase tracking-widest text-white/30 px-1">Team Name</label>
                <input
                  type="text"
                  value={newTeamName}
                  onChange={e => setNewTeamName(e.target.value)}
                  placeholder="e.g. Engineering Squad"
                  autoFocus
                  className="w-full px-6 py-4 rounded-[1.5rem] bg-white/[0.03] border border-white/5 text-white placeholder:text-white/10 outline-none focus:border-[var(--brand)] transition-colors text-sm"
                />
              </div>
              {error && <p className="text-rose-400 text-xs font-bold uppercase tracking-widest bg-rose-500/5 border border-rose-500/10 rounded-2xl p-3 text-center">{error}</p>}
              <div className="flex gap-4 pt-2">
                <button type="button" onClick={onClose} className="flex-1 py-4 rounded-[1.5rem] bg-white/5 border border-white/5 text-white/40 text-[10px] font-black uppercase tracking-widest hover:text-white transition-colors">Cancel</button>
                <button type="submit" disabled={busy} className="flex-1 py-4 rounded-[1.5rem] bg-[var(--brand)] text-white text-[10px] font-black uppercase tracking-widest hover:scale-[1.02] transition-all disabled:opacity-50 flex items-center justify-center gap-2">
                  {busy ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} strokeWidth={3} />}
                  {busy ? 'Creating...' : 'Create Team → Next'}
                </button>
              </div>
            </form>
          )}

          {/* Step 2: Create project */}
          {step === 'create' && (
            <form onSubmit={handleSubmit} className="space-y-6" noValidate>
              <div className="space-y-2">
                <label className="text-[10px] font-black uppercase tracking-widest text-white/30 px-1">Project Name</label>
                <input
                  type="text"
                  value={name}
                  onChange={e => setName(e.target.value)}
                  placeholder="e.g. Q2 Platform Launch"
                  autoFocus
                  className="w-full px-6 py-4 rounded-[1.5rem] bg-white/[0.03] border border-white/5 text-white placeholder:text-white/10 outline-none focus:border-[var(--brand)] transition-colors text-sm"
                />
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black uppercase tracking-widest text-white/30 px-1">Description <span className="text-white/10">(optional)</span></label>
                <textarea
                  value={description}
                  onChange={e => setDescription(e.target.value)}
                  placeholder="Briefly describe the mission..."
                  rows={3}
                  className="w-full px-6 py-4 rounded-[1.5rem] bg-white/[0.03] border border-white/5 text-white placeholder:text-white/10 outline-none focus:border-[var(--brand)] transition-colors text-sm resize-none"
                />
              </div>
              {teams.length > 0 && (
                <div className="space-y-2">
                  <label className="text-[10px] font-black uppercase tracking-widest text-white/30 px-1">Team <span className="text-rose-400">*</span></label>
                  <select
                    value={teamId}
                    onChange={e => setTeamId(e.target.value)}
                    required
                    className="w-full px-6 py-4 rounded-[1.5rem] bg-white/[0.03] border border-white/5 text-white outline-none focus:border-[var(--brand)] transition-colors text-sm appearance-none"
                  >
                    {teams.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                  </select>
                </div>
              )}
              {error && <p className="text-rose-400 text-xs font-bold uppercase tracking-widest bg-rose-500/5 border border-rose-500/10 rounded-2xl p-3 text-center">{error}</p>}
              <div className="flex gap-4 pt-2">
                <button type="button" onClick={onClose} className="flex-1 py-4 rounded-[1.5rem] bg-white/5 border border-white/5 text-white/40 text-[10px] font-black uppercase tracking-widest hover:text-white transition-colors">Cancel</button>
                <button type="submit" disabled={busy} className="flex-1 py-4 rounded-[1.5rem] bg-[var(--brand)] text-white text-[10px] font-black uppercase tracking-widest hover:scale-[1.02] active:scale-[0.98] transition-all disabled:opacity-50 flex items-center justify-center gap-2">
                  {busy ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} strokeWidth={3} />}
                  {busy ? 'Deploying...' : 'Deploy Project'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </>
  );

}

export default function ProjectsPage() {
  const router = useRouter();
  const { projects, loadProjects, createProject, isLoading } = useProjects();
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const [filter, setFilter] = useState('all');
  const [showCreate, setShowCreate] = useState(false);

  useEffect(() => {
    if (authLoading) return;
    if (!isAuthenticated) { router.push('/auth/login'); return; }
    loadProjects({ page: 1, limit: 20 });
  }, [loadProjects, isAuthenticated, authLoading, router]);

  if (authLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="w-8 h-8 border-2 border-[var(--brand)]/30 border-t-[var(--brand)] rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-12">
      {showCreate && (
        <CreateProjectModal
          onClose={() => setShowCreate(false)}
          onCreate={async (data) => { await createProject(data); }}
        />
      )}

      <header className="flex flex-col md:flex-row md:items-end justify-between gap-6 px-4">
        <div className="space-y-2">
          <p className="text-[10px] font-black uppercase tracking-[0.4em] text-[var(--brand)]">Central Registry</p>
          <h1 className="text-4xl md:text-5xl font-bold tracking-tighter text-white">Project <span className="text-white/60 font-black">Matrix</span></h1>
          <p className="text-base text-white/50 font-bold max-w-xl italic">Orchestrate your high-velocity workstreams from a single point of truth.</p>
        </div>

        <div className="flex items-center gap-4">
          <div className="flex p-1 bg-white/[0.03] border border-white/5 rounded-2xl">
            <button onClick={() => setFilter('all')} className={`px-6 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${filter === 'all' ? 'bg-[var(--brand)] text-white shadow-lg' : 'text-white/50 hover:text-white'}`}>All</button>
            <button onClick={() => setFilter('active')} className={`px-6 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${filter === 'active' ? 'bg-[var(--brand)] text-white shadow-lg' : 'text-white/50 hover:text-white'}`}>Live</button>
          </div>
          <button
            onClick={() => setShowCreate(true)}
            className="flex items-center gap-3 px-8 py-4 bg-[var(--brand)] text-white text-[10px] font-black uppercase tracking-widest rounded-2xl hover:scale-[1.02] active:scale-[0.98] transition-all shadow-[0_20px_50px_rgba(13,159,127,0.3)]"
          >
            <Plus size={16} strokeWidth={3} />
            New Project
          </button>
        </div>
      </header>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {[1, 2, 3].map(i => <div key={i} className="h-64 rounded-[3rem] bg-white/[0.01] border border-white/5 animate-pulse" />)}
        </div>
      ) : projects.length === 0 ? (
        <div className="h-96 rounded-[4rem] border border-dashed border-white/5 bg-white/[0.01] flex flex-col items-center justify-center text-center p-12">
          <div className="w-16 h-16 rounded-3xl bg-white/5 flex items-center justify-center mb-8">
            <Target className="w-8 h-8 text-white/10" />
          </div>
          <h3 className="text-xl font-bold text-white mb-2">No active workstreams</h3>
          <p className="text-sm text-white/30 max-w-sm mb-10">Start your journey by creating a high-fidelity project workspace for your team.</p>
          <button
            onClick={() => setShowCreate(true)}
            className="px-10 py-5 rounded-3xl bg-[var(--brand)] text-white text-[10px] font-black uppercase tracking-widest hover:scale-[1.02] transition-all shadow-[0_20px_50px_rgba(13,159,127,0.3)]"
          >
            Deploy First Project
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {projects.map(project => (
            <div
              key={project.id}
              className="group p-10 rounded-[3.5rem] bg-white/[0.01] border border-white/5 hover:border-[var(--brand)]/30 hover:bg-white/[0.03] transition-all cursor-pointer relative overflow-hidden"
              onClick={() => router.push(`/portal/tasks?projectId=${project.id}`)}
            >
              <div className="absolute top-0 right-0 w-48 h-48 bg-gradient-to-br from-[var(--brand)] to-transparent opacity-0 group-hover:opacity-[0.08] blur-[80px] transition-opacity duration-700" />
              <div className="flex items-start justify-between mb-10">
                <div className="w-14 h-14 rounded-2xl bg-white/5 flex items-center justify-center text-white/20 group-hover:text-[var(--brand)] group-hover:bg-[var(--brand)]/10 transition-all">
                  <LayoutGrid size={28} />
                </div>
                <button className="p-2 rounded-xl hover:bg-white/5 text-white/10 hover:text-white/40 transition-all" onClick={e => e.stopPropagation()}>
                  <MoreVertical size={20} />
                </button>
              </div>
              <div className="space-y-4">
                <h3 className="text-2xl font-bold text-white tracking-tight group-hover:text-[var(--brand)] transition-colors">{project.name}</h3>
                <div className="flex items-center gap-6">
                  <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-[#f8fafc]/50">
                    <Clock size={14} className="text-[var(--brand)]" />
                    <span>Active</span>
                  </div>
                  <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-[#f8fafc]/70">
                    <Zap size={14} className="text-[var(--brand)]" />
                    <span>{project._count?.tasks ?? 0} Tasks</span>
                  </div>
                </div>
              </div>
              <div className="mt-12 space-y-3">
                <div className="flex justify-between text-[9px] font-black uppercase tracking-widest text-[#f8fafc]/30">
                  <span>Throughput</span>
                  <span className="text-[var(--brand)] font-black">Active</span>
                </div>
                <div className="h-1.5 w-full bg-white/5 rounded-full overflow-hidden">
                  <div className="h-full w-[70%] bg-gradient-to-r from-[var(--brand)] to-[var(--brand-strong)] rounded-full shadow-[0_0_15px_rgba(13,159,127,0.4)]" />
                </div>
              </div>
              <div className="mt-10 flex items-center justify-end border-t border-white/5 pt-8">
                <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-white/30 group-hover:text-white transition-all">
                  Open <ChevronRight size={14} className="group-hover:translate-x-1 transition-transform" />
                </div>
              </div>
            </div>
          ))}

          <div
            className="group p-10 rounded-[3.5rem] border-2 border-dashed border-white/5 hover:border-[var(--brand)]/20 hover:bg-white/[0.01] transition-all cursor-pointer flex flex-col items-center justify-center gap-4 text-center"
            onClick={() => setShowCreate(true)}
          >
            <div className="w-14 h-14 rounded-2xl bg-white/5 flex items-center justify-center text-white/10 group-hover:scale-110 group-hover:bg-[var(--brand)]/10 group-hover:text-[var(--brand)] transition-all">
              <Plus size={28} />
            </div>
            <p className="text-[10px] font-black uppercase tracking-[0.2em] text-white/10 group-hover:text-white transition-colors">New Project</p>
          </div>
        </div>
      )}
    </div>
  );
}