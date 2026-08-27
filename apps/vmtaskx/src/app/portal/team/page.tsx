'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { clearAuthSession, getAuthHeaders } from '@/lib/auth';

// ─── Types ─────────────────────────────────────────────────────────────────
type TeamMember = {
  id: string;
  userId: string;
  role: 'OWNER' | 'ADMIN' | 'MANAGER' | 'MEMBER' | 'VIEWER' | 'GUEST';
  createdAt: string;
  user: {
    id: string;
    email: string;
    isActive?: boolean;
  };
};

type Team = {
  id: string;
  name: string;
  description?: string | null;
  _count?: { members: number; projects: number };
};

const ROLE_COLORS: Record<string, string> = {
  OWNER:   'text-violet-400 bg-violet-500/10 border-violet-500/20',
  ADMIN:   'text-[var(--brand)] bg-[var(--brand)]/10 border-[var(--brand)]/20',
  MANAGER: 'text-blue-400 bg-blue-500/10 border-blue-500/20',
  MEMBER:  'text-white/60 bg-white/5 border-white/10',
  VIEWER:  'text-white/40 bg-white/5 border-white/10',
  GUEST:   'text-white/30 bg-white/5 border-white/8',
};

const API_URL = process.env.NEXT_PUBLIC_API_URL || '/api';

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: { ...getAuthHeaders(), 'Content-Type': 'application/json', ...(init?.headers || {}) },
  });
  if (res.status === 401) { clearAuthSession(); throw new Error('session_expired'); }
  if (!res.ok) {
    const t = await res.text();
    try { throw new Error(JSON.parse(t)?.message || t); } catch { throw new Error(t || 'Request failed'); }
  }
  return res.json() as Promise<T>;
}

// ─── Invite / Add Member Modal ───────────────────────────────────────────────
function InviteModal({ teamId, onClose, onAdded }: { teamId: string; onClose: () => void; onAdded: () => void }) {
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<'MEMBER' | 'ADMIN' | 'MANAGER' | 'VIEWER'>('MEMBER');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setLoading(true); setError('');
    try {
      await apiFetch(`/teams/${teamId}/members`, {
        method: 'POST',
        body: JSON.stringify({ email: email.trim(), role }),
      });
      onAdded();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add member');
    } finally { setLoading(false); }
  };

  return (
    <>
      <div className="fixed inset-0 z-40 bg-black/70 backdrop-blur-sm" onClick={onClose} />
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-[#0a0f1e] border border-white/10 rounded-[2rem] p-8 shadow-2xl">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-lg font-bold text-white">Add Team Member</h2>
            <button onClick={onClose} className="p-2 rounded-xl hover:bg-white/10 text-white/40 hover:text-white transition-colors">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeWidth="2" d="M6 18L18 6M6 6l12 12"/></svg>
            </button>
          </div>
          <form onSubmit={submit} className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] font-bold tracking-widest text-white/30 uppercase">Email Address</label>
              <input
                type="email"
                autoFocus
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="member@company.com"
                required
                className="px-4 py-3 rounded-2xl bg-white/5 border border-white/10 text-sm text-white outline-none focus:border-[var(--brand)] placeholder:text-white/20"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] font-bold tracking-widest text-white/30 uppercase">Role</label>
              <select value={role} onChange={(e) => setRole(e.target.value as typeof role)}
                className="px-4 py-3 rounded-2xl bg-white/5 border border-white/10 text-sm text-white outline-none appearance-none cursor-pointer">
                <option value="MEMBER" className="bg-[#050817]">Member</option>
                <option value="MANAGER" className="bg-[#050817]">Manager</option>
                <option value="ADMIN" className="bg-[#050817]">Admin</option>
                <option value="VIEWER" className="bg-[#050817]">Viewer</option>
              </select>
            </div>
            {error && <p className="text-rose-400 text-xs bg-rose-500/10 border border-rose-500/20 rounded-xl p-3">{error}</p>}
            <div className="flex gap-3 pt-2">
              <button type="button" onClick={onClose} className="flex-1 py-3 rounded-2xl bg-white/5 text-white text-sm font-bold hover:bg-white/10 transition-colors">Cancel</button>
              <button type="submit" disabled={loading}
                className="flex-1 py-3 rounded-2xl bg-gradient-to-r from-[var(--brand)] to-emerald-400 text-white text-sm font-bold hover:scale-105 transition-all disabled:opacity-50 disabled:scale-100">
                {loading ? 'Adding…' : 'Add Member'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function TeamPage() {
  const router = useRouter();

  const [teams, setTeams] = useState<Team[]>([]);
  const [selectedTeamId, setSelectedTeamId] = useState('');
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMembers, setLoadingMembers] = useState(false);
  const [error, setError] = useState('');
  const [showInvite, setShowInvite] = useState(false);
  const [searchQ, setSearchQ] = useState('');

  useEffect(() => { void loadTeams(); }, []);
  useEffect(() => { if (selectedTeamId) void loadMembers(selectedTeamId); }, [selectedTeamId]);

  const loadTeams = async () => {
    setLoading(true); setError('');
    try {
      const res = await apiFetch<{ data: Team[] }>('/teams?page=1&limit=100');
      const list = Array.isArray(res?.data) ? res.data : [];
      setTeams(list);
      if (list.length > 0) setSelectedTeamId(list[0].id);
    } catch (err) {
      if (err instanceof Error && err.message === 'session_expired') { router.replace('/auth/login'); return; }
      setError('Unable to load teams');
    } finally { setLoading(false); }
  };

  const loadMembers = async (teamId: string) => {
    setLoadingMembers(true); setError('');
    try {
      const res = await apiFetch<{ data: TeamMember[] }>(`/teams/${teamId}/members?page=1&limit=200`);
      setMembers(Array.isArray(res?.data) ? res.data : []);
    } catch { setError('Unable to load members'); }
    finally { setLoadingMembers(false); }
  };

  const removeMember = async (userId: string) => {
    if (!confirm('Remove this member from the team?')) return;
    try {
      await apiFetch(`/teams/${selectedTeamId}/members/${userId}`, { method: 'DELETE' });
      void loadMembers(selectedTeamId);
    } catch (err) { setError(err instanceof Error ? err.message : 'Failed to remove member'); }
  };

  const selectedTeam = teams.find((t) => t.id === selectedTeamId);
  const filteredMembers = members.filter((m) =>
    !searchQ || m.user.email.toLowerCase().includes(searchQ.toLowerCase())
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-2 border-[var(--brand)]/30 border-t-[var(--brand)] rounded-full animate-spin"/>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-8">
      {/* Header */}
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div className="space-y-1.5 px-1">
          <p className="text-[10px] font-black uppercase tracking-[0.25em] text-[var(--brand)]">People & Permissions</p>
          <h1 className="text-3xl font-bold tracking-tight text-white">
            Team <span className="text-white/50 font-black">Members</span>
          </h1>
        </div>
        <div className="flex items-center gap-3">
          {/* Team selector */}
          {teams.length > 1 && (
            <div className="relative">
              <select
                value={selectedTeamId}
                onChange={(e) => setSelectedTeamId(e.target.value)}
                className="pl-4 pr-10 py-2.5 rounded-2xl bg-white/10 border border-white/20 text-sm font-bold text-white outline-none appearance-none cursor-pointer hover:bg-white/15 transition-all"
              >
                {teams.map((t) => <option key={t.id} value={t.id} className="bg-[#050817]">{t.name}</option>)}
              </select>
              <svg className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/40 pointer-events-none" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M19 9l-7 7-7-7"/></svg>
            </div>
          )}
          <button
            onClick={() => setShowInvite(true)}
            disabled={!selectedTeamId}
            className="flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-[var(--brand)] to-emerald-400 text-white text-xs font-black uppercase tracking-widest rounded-2xl shadow-[0_0_20px_rgba(16,185,129,0.25)] hover:scale-[1.03] active:scale-[0.98] transition-all disabled:opacity-40"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24"><path d="M16 21v-2a4 4 0 00-4-4H6a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/><line x1="19" y1="8" x2="19" y2="14"/><line x1="22" y1="11" x2="16" y2="11"/></svg>
            Add Member
          </button>
        </div>
      </header>

      {/* Stats row */}
      {selectedTeam && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { label: 'Team', value: selectedTeam.name, icon: '🏢' },
            { label: 'Total Members', value: members.length, icon: '👥' },
            { label: 'Projects', value: selectedTeam._count?.projects ?? '—', icon: '📁' },
            { label: 'Active', value: members.filter(m => m.user.isActive !== false).length, icon: '✅' },
          ].map((stat, i) => (
            <div key={i} className="bg-white/[0.02] border border-white/5 rounded-[1.5rem] p-5 flex items-center gap-4">
              <span className="text-2xl">{stat.icon}</span>
              <div>
                <p className="text-[10px] font-black uppercase tracking-widest text-white/30">{stat.label}</p>
                <p className="text-xl font-bold text-white">{stat.value}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Error */}
      {error && <p className="text-rose-400 text-sm bg-rose-500/10 border border-rose-500/20 rounded-2xl px-5 py-3">{error}</p>}

      {/* Members table */}
      <div className="bg-white/[0.02] border border-white/5 rounded-[2rem] overflow-hidden backdrop-blur-xl">
        {/* Table header + search */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/8">
          <p className="text-sm font-bold text-white/70">
            {loadingMembers ? 'Loading…' : `${filteredMembers.length} member${filteredMembers.length !== 1 ? 's' : ''}`}
          </p>
          <div className="relative">
            <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30" fill="none" stroke="currentColor" viewBox="0 0 24 24"><circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/></svg>
            <input
              value={searchQ}
              onChange={(e) => setSearchQ(e.target.value)}
              placeholder="Search members…"
              className="pl-9 pr-4 py-2 rounded-xl bg-white/5 border border-white/10 text-sm text-white outline-none focus:border-[var(--brand)] w-44 placeholder:text-white/20"
            />
          </div>
        </div>

        {loadingMembers ? (
          <div className="flex justify-center py-12">
            <div className="w-6 h-6 border-2 border-[var(--brand)]/30 border-t-[var(--brand)] rounded-full animate-spin"/>
          </div>
        ) : filteredMembers.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 gap-3">
            <svg className="w-12 h-12 text-white/10" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeWidth="1.5" d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75"/></svg>
            <p className="text-white/30 text-sm font-bold">No members found</p>
            <button onClick={() => setShowInvite(true)} className="text-xs text-[var(--brand)] hover:underline font-bold">
              Add the first member →
            </button>
          </div>
        ) : (
          <table className="w-full">
            <thead>
              <tr className="border-b border-white/5">
                <th className="text-left px-6 py-3 text-[10px] font-black uppercase tracking-widest text-white/30">Member</th>
                <th className="text-left px-6 py-3 text-[10px] font-black uppercase tracking-widest text-white/30">Role</th>
                <th className="text-left px-6 py-3 text-[10px] font-black uppercase tracking-widest text-white/30">Joined</th>
                <th className="px-6 py-3"/>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {filteredMembers.map((member) => (
                <tr key={member.id} className="group hover:bg-white/[0.02] transition-colors">
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-[var(--brand)] to-emerald-400 flex items-center justify-center text-sm font-black text-white shadow-[0_0_15px_rgba(16,185,129,0.2)]">
                        {member.user.email.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <p className="text-sm font-bold text-white/90 group-hover:text-[var(--brand)] transition-colors">
                          {member.user.email}
                        </p>
                        <p className="text-[10px] font-bold text-white/30 font-mono">{member.userId.slice(0, 8)}…</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <span className={`px-3 py-1.5 rounded-full text-[10px] font-black uppercase tracking-wider border ${ROLE_COLORS[member.role] || ROLE_COLORS.MEMBER}`}>
                      {member.role}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    <span className="text-xs text-white/40 font-medium">
                      {new Date(member.createdAt).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <button
                      onClick={() => removeMember(member.userId)}
                      className="opacity-0 group-hover:opacity-100 p-2 rounded-xl hover:bg-rose-500/10 text-white/20 hover:text-rose-400 transition-all"
                      title="Remove from team"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeWidth="2" d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 18h-6"/></svg>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* No teams state */}
      {teams.length === 0 && !loading && (
        <div className="flex flex-col items-center justify-center py-24 gap-4">
          <div className="w-16 h-16 rounded-full bg-white/5 flex items-center justify-center">
            <svg className="w-8 h-8 text-white/20" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeWidth="1.5" d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75"/></svg>
          </div>
          <p className="text-white/30 font-bold">No teams found</p>
          <p className="text-white/20 text-sm">Create a team first from the Projects page</p>
        </div>
      )}

      {/* Invite Modal */}
      {showInvite && selectedTeamId && (
        <InviteModal
          teamId={selectedTeamId}
          onClose={() => setShowInvite(false)}
          onAdded={() => void loadMembers(selectedTeamId)}
        />
      )}
    </div>
  );
}
