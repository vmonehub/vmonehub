'use client';

import { useState } from 'react';
import { Label } from '@/lib/types';
import { getAuthHeaders } from '@/lib/auth';

const API_URL = process.env.NEXT_PUBLIC_API_URL || '/api';

async function req<T=any>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: { ...getAuthHeaders(), 'Content-Type': 'application/json', ...(init?.headers || {}) },
  });
  if (!res.ok) {
    const raw = await res.text();
    try { throw new Error(JSON.parse(raw)?.message || raw); } catch { throw new Error(raw || 'Request failed'); }
  }
  return (res.status !== 204 ? res.json() : null) as Promise<T>;
}

interface LabelManagerProps {
  projectId: string;
  labels: Label[];
  onLabelsUpdated: () => void;
  onClose: () => void;
}

const PRESET_COLORS = [
  '#ef4444', '#f97316', '#f59e0b', '#84cc16', 
  '#22c55e', '#10b981', '#14b8a6', '#06b6d4',
  '#0ea5e9', '#3b82f6', '#6366f1', '#8b5cf6',
  '#a855f7', '#d946ef', '#ec4899', '#f43f5e'
];

export default function LabelManager({ projectId, labels, onLabelsUpdated, onClose }: LabelManagerProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  
  const [isCreating, setIsCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [newColor, setNewColor] = useState(PRESET_COLORS[5]);

  async function createLabel(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim()) return;
    setLoading(true);
    setError('');
    
    try {
      await req(`/projects/${projectId}/labels`, {
        method: 'POST',
        body: JSON.stringify({ name: newName.trim(), color: newColor })
      });
      setNewName('');
      setIsCreating(false);
      onLabelsUpdated();
    } catch (err: any) {
      setError(err.message || 'Failed to create label');
    } finally {
      setLoading(false);
    }
  }

  async function deleteLabel(labelId: string) {
    if (!confirm('Are you sure you want to delete this label?')) return;
    setLoading(true);
    setError('');
    
    try {
      await req(`/projects/${projectId}/labels/${labelId}`, { method: 'DELETE' });
      onLabelsUpdated();
    } catch (err: any) {
      setError(err.message || 'Failed to delete label');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#03050c]/80 backdrop-blur-sm p-4">
      <div className="bg-[#050817] border border-white/10 rounded-3xl shadow-2xl w-full max-w-md overflow-hidden flex flex-col max-h-[80vh]">
        {/* Header */}
        <div className="px-6 py-4 flex items-center justify-between border-b border-white/5 bg-white/[0.02]">
          <h2 className="text-sm font-bold text-white uppercase tracking-widest">Project Labels</h2>
          <button onClick={onClose} className="p-2 -mr-2 text-white/40 hover:text-white transition-colors hover:rotate-90">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12"/></svg>
          </button>
        </div>

        {/* Content */}
        <div className="p-6 flex-1 overflow-y-auto custom-scrollbar flex flex-col gap-6">
          {error && <p className="text-xs font-bold text-rose-400 bg-rose-500/10 p-3 rounded-xl border border-rose-500/20">{error}</p>}

          <div className="flex flex-col gap-3">
            {labels.length === 0 ? (
              <p className="text-xs font-bold text-white/30 italic text-center py-4">No labels created for this project.</p>
            ) : (
              labels.map((lbl) => (
                <div key={lbl.id} className="flex items-center justify-between p-3 rounded-xl bg-white/[0.02] border border-white/5 hover:border-white/10 transition-colors group">
                  <div className="flex items-center gap-3">
                    <div className="w-4 h-4 rounded-full shadow-sm" style={{ backgroundColor: lbl.color }} />
                    <span className="text-sm font-bold text-white/90">{lbl.name}</span>
                  </div>
                  <button 
                    onClick={() => deleteLabel(lbl.id)}
                    disabled={loading}
                    className="p-1.5 text-rose-400/50 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors opacity-0 group-hover:opacity-100 disabled:opacity-50"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/></svg>
                  </button>
                </div>
              ))
            )}
          </div>

          {/* Create Form */}
          {isCreating ? (
            <form onSubmit={createLabel} className="flex flex-col gap-4 bg-white/[0.03] p-4 rounded-2xl border border-[var(--brand)]/20 shadow-[0_0_20px_rgba(16,185,129,0.05)]">
              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] font-black tracking-widest text-white/30 uppercase">Label Name</label>
                <input 
                  autoFocus
                  required
                  maxLength={30}
                  value={newName} 
                  onChange={(e) => setNewName(e.target.value)} 
                  placeholder="e.g. Marketing"
                  className="px-4 py-2 border border-white/10 rounded-xl bg-black/30 text-sm text-white font-bold outline-none focus:border-[var(--brand)] focus:bg-black w-full"
                />
              </div>

              <div className="flex flex-col gap-2">
                <label className="text-[10px] font-black tracking-widest text-white/30 uppercase">Color</label>
                <div className="flex flex-wrap gap-2">
                  {PRESET_COLORS.map(c => (
                    <button 
                      key={c}
                      type="button"
                      onClick={() => setNewColor(c)}
                      className={`w-6 h-6 rounded-full transition-all focus:outline-none ${newColor === c ? 'ring-2 ring-white scale-110 shadow-lg' : 'hover:scale-110 opacity-70 hover:opacity-100'}`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-2 mt-2 pt-4 border-t border-white/5">
                <button type="button" onClick={() => setIsCreating(false)} className="flex-1 py-2 text-xs font-bold text-white/50 hover:text-white transition-colors">Cancel</button>
                <button type="submit" disabled={loading} className="flex-1 py-2 rounded-xl bg-gradient-to-r from-[var(--brand)] to-emerald-400 text-xs font-black text-white hover:scale-105 active:scale-95 transition-all disabled:opacity-50">Save Label</button>
              </div>
            </form>
          ) : (
            <button onClick={() => setIsCreating(true)} className="w-full py-4 rounded-2xl border-2 border-dashed border-white/10 text-xs tracking-widest font-bold text-white/50 uppercase hover:text-[var(--brand)] hover:border-[var(--brand)]/30 hover:bg-[var(--brand)]/5 transition-all">
              + Create Label
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
