'use client';

import { useEffect, useRef, useState } from 'react';
import {
  IssueType,
  ISSUE_TYPE_COLORS,
  ISSUE_TYPE_ICONS,
  ISSUE_TYPE_LABELS,
  Label,
  PRIORITY_COLORS,
  PRIORITY_LABELS,
  STATUS_COLORS,
  STATUS_LABELS,
  Subtask,
  Task,
  TaskActivity,
  TaskComment,
  TaskPriority,
  TaskStatus,
  TimeEntry,
} from '@/lib/types';
import { getAuthHeaders, readAuthUser } from '@/lib/auth';
import LabelManager from './LabelManager';

const API_URL = process.env.NEXT_PUBLIC_API_URL || '/api';

async function req<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: { ...getAuthHeaders(), 'Content-Type': 'application/json', ...(init?.headers || {}) },
  });
  if (!res.ok) {
    const raw = await res.text();
    try { throw new Error(JSON.parse(raw)?.message || raw); } catch { throw new Error(raw || 'Request failed'); }
  }
  return res.json() as Promise<T>;
}

// ─── Types ────────────────────────────────────────────────────────────────────
type ProjectMember = {
  userId: string;
  role: string;
  user: { id: string; email: string };
};

// ─── Issue type icon ─────────────────────────────────────────────────────────
function IssueTypeIcon({ type, className = '' }: { type: IssueType; className?: string }) {
  const icons: Record<IssueType, React.ReactNode> = {
    TASK: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h11"/></svg>,
    BUG: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M8 2l1.5 1.5M15.5 3.5L17 2M12 8a4 4 0 100 8 4 4 0 000-8zM6 12H2M22 12h-4M12 4V2M12 20v2M4.9 4.9l1.4 1.4M17.7 6.3l1.4-1.4M4.9 19.1l1.4-1.4M17.7 17.7l1.4 1.4"/></svg>,
    STORY: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 19.5A2.5 2.5 0 016.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 014 19.5v-15A2.5 2.5 0 016.5 2z"/></svg>,
    EPIC: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"/></svg>,
    FEATURE: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>,
    IMPROVEMENT: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/></svg>,
    QUESTION: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 015.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>,
  };
  return <span className={`w-4 h-4 inline-flex ${className}`}>{icons[type]}</span>;
}

// ─── Priority dot ─────────────────────────────────────────────────────────────
const PRIORITY_DOT_COLORS: Record<TaskPriority, string> = {
  LOW: 'bg-slate-400',
  MEDIUM: 'bg-blue-400',
  HIGH: 'bg-orange-400',
  URGENT: 'bg-rose-500 animate-pulse',
};

// ─── Main Drawer ──────────────────────────────────────────────────────────────
interface TaskDetailDrawerProps {
  task: Task;
  projectId: string;
  permissions?: string[];
  onClose: () => void;
  onUpdate: (updated: Task) => void;
}

type DrawerTab = 'details' | 'subtasks' | 'comments' | 'attachments' | 'time' | 'activity';

export default function TaskDetailDrawer({ task: initialTask, projectId, permissions = [], onClose, onUpdate }: TaskDetailDrawerProps) {
  const [task, setTask] = useState<Task>(initialTask);
  const [tab, setTab] = useState<DrawerTab>('details');
  const [saving, setSaving] = useState(false);

  // Comments
  const [comments, setComments] = useState<TaskComment[]>([]);
  const [newComment, setNewComment] = useState('');
  const [loadingComments, setLoadingComments] = useState(false);
  const [postingComment, setPostingComment] = useState(false);

  // Subtasks
  const [subtasks, setSubtasks] = useState<Subtask[]>(initialTask.subtasks || []);
  const [newSubtask, setNewSubtask] = useState('');

  // Labels
  const [labels, setLabels] = useState<Label[]>([]);
  const [showLabelManager, setShowLabelManager] = useState(false);
  const [taskLabelIds, setTaskLabelIds] = useState<string[]>(
    (initialTask.labels || []).map((tl) => tl.label.id)
  );

  // Members / Assignee picker
  const [members, setMembers] = useState<ProjectMember[]>([]);
  const [showAssigneePicker, setShowAssigneePicker] = useState(false);

  // Attachments
  const [attachments, setAttachments] = useState<any[]>([]);
  const [loadingAttachments, setLoadingAttachments] = useState(false);
  const [uploading, setUploading] = useState(false);

  // Activity log
  const [activities, setActivities] = useState<TaskActivity[]>([]);
  const [loadingActivities, setLoadingActivities] = useState(false);

  // Time Tracking
  const [timeEntries, setTimeEntries] = useState<TimeEntry[]>(initialTask.timeEntries || []);
  const [newTimeMinutes, setNewTimeMinutes] = useState('');
  const [newTimeDesc, setNewTimeDesc] = useState('');
  const [loadingTime, setLoadingTime] = useState(false);

  // Editing
  const [editTitle, setEditTitle] = useState(false);
  const [titleVal, setTitleVal] = useState(task.title);
  const [editDesc, setEditDesc] = useState(false);
  const [descVal, setDescVal] = useState(task.description || '');

  const currentUser = readAuthUser();
  const drawerRef = useRef<HTMLDivElement>(null);
  const titleInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    void loadLabels();
    void loadMembers();
  }, [projectId]);

  useEffect(() => {
    if (tab === 'comments') void loadComments();
    if (tab === 'subtasks') void loadSubtasks();
    if (tab === 'attachments') void loadAttachments();
    if (tab === 'activity') void loadActivities();
    if (tab === 'time') void loadTimeEntries();
  }, [tab]);

  // Close on Escape
  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onClose]);

  // Close assignee picker on outside click
  useEffect(() => {
    if (!showAssigneePicker) return;
    const handler = () => setShowAssigneePicker(false);
    window.addEventListener('mousedown', handler);
    return () => window.removeEventListener('mousedown', handler);
  }, [showAssigneePicker]);

  async function patchTask(updates: Partial<Task>) {
    setSaving(true);
    try {
      const updated = await req<Task>(`/tasks/${task.id}`, { method: 'PATCH', body: JSON.stringify(updates) });
      setTask(updated);
      onUpdate(updated);
    } finally {
      setSaving(false);
    }
  }

  async function loadLabels() {
    try {
      const data = await req<Label[]>(`/projects/${projectId}/labels`);
      setLabels(Array.isArray(data) ? data : []);
    } catch { /* no labels yet */ }
  }

  async function loadMembers() {
    try {
      const data = await req<{ data: ProjectMember[] }>(`/projects/${projectId}/members`);
      setMembers(Array.isArray(data?.data) ? data.data : []);
    } catch { /* fallback to empty */ }
  }

  async function loadComments() {
    setLoadingComments(true);
    try {
      const data = await req<{ data: TaskComment[] }>(`/tasks/${task.id}/comments`);
      setComments(Array.isArray(data?.data) ? data.data : []);
    } finally { setLoadingComments(false); }
  }

  async function loadSubtasks() {
    try {
      const data = await req<Subtask[]>(`/tasks/${task.id}/subtasks`);
      setSubtasks(Array.isArray(data) ? data : []);
    } catch { /* ignore */ }
  }

  async function loadAttachments() {
    setLoadingAttachments(true);
    try {
      const data = await req<any[]>(`/tasks/${task.id}/attachments`);
      setAttachments(data);
    } catch { } finally { setLoadingAttachments(false); }
  }

  async function uploadAttachment(file: File) {
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await fetch(`${API_URL}/tasks/${task.id}/attachments`, {
        method: 'POST',
        headers: { ...getAuthHeaders() }, // No JSON content-type, browser sets it for FormData
        body: formData,
      });
      if (!res.ok) throw new Error('Upload failed');
      await loadAttachments();
    } catch (err: any) { alert(err.message); } finally { setUploading(false); }
  }

  async function deleteAttachment(id: string) {
    if (!confirm('Are you sure you want to delete this attachment?')) return;
    try {
      await req(`/tasks/${task.id}/attachments/${id}`, { method: 'DELETE' });
      setAttachments(prev => prev.filter(a => a.id !== id));
    } catch (err: any) { alert(err.message); }
  }

  async function loadActivities() {
    setLoadingActivities(true);
    try {
      const data = await req<{ data: TaskActivity[] }>(`/tasks/${task.id}/activity?limit=50`);
      setActivities(Array.isArray(data?.data) ? data.data : []);
    } finally { setLoadingActivities(false); }
  }

  async function loadTimeEntries() {
    setLoadingTime(true);
    try {
      const data = await req<TimeEntry[]>(`/tasks/${task.id}/time-entries`);
      setTimeEntries(Array.isArray(data) ? data : []);
    } catch { /* ignore */ } finally { setLoadingTime(false); }
  }

  async function addTimeEntry() {
    const mins = parseInt(newTimeMinutes);
    if (!mins || mins <= 0) return;
    try {
      await req(`/tasks/${task.id}/time-entries`, {
        method: 'POST',
        body: JSON.stringify({ minutes: mins, description: newTimeDesc.trim() || undefined })
      });
      setNewTimeMinutes('');
      setNewTimeDesc('');
      void loadTimeEntries();
    } catch { /* ignore */ }
  }

  async function deleteTimeEntry(id: string) {
    if (!confirm('Delete this time entry?')) return;
    try {
      await req(`/tasks/${task.id}/time-entries/${id}`, { method: 'DELETE' });
      setTimeEntries(prev => prev.filter(e => e.id !== id));
    } catch { /* ignore */ }
  }

  async function postComment() {
    if (!newComment.trim()) return;
    setPostingComment(true);
    try {
      await req(`/tasks/${task.id}/comments`, { method: 'POST', body: JSON.stringify({ content: newComment.trim() }) });
      setNewComment('');
      void loadComments();
    } finally { setPostingComment(false); }
  }

  async function addSubtask() {
    if (!newSubtask.trim()) return;
    try {
      await req(`/tasks/${task.id}/subtasks`, { method: 'POST', body: JSON.stringify({ title: newSubtask.trim() }) });
      setNewSubtask('');
      void loadSubtasks();
    } catch { /* ignore */ }
  }

  async function toggleSubtask(subtaskId: string, completed: boolean) {
    setSubtasks((prev) => prev.map((s) => s.id === subtaskId ? { ...s, completed } : s));
    try {
      await req(`/tasks/${task.id}/subtasks/${subtaskId}`, { method: 'PATCH', body: JSON.stringify({ completed }) });
    } catch { void loadSubtasks(); }
  }

  async function toggleLabel(labelId: string) {
    const isOn = taskLabelIds.includes(labelId);
    const newIds = isOn ? taskLabelIds.filter((id) => id !== labelId) : [...taskLabelIds, labelId];
    setTaskLabelIds(newIds);
    await patchTask({ labelIds: newIds } as Partial<Task>);
  }

  async function assignTo(userId: string | null) {
    setShowAssigneePicker(false);
    await patchTask({ assigneeId: userId } as Partial<Task>);
  }

  async function saveTitle() {
    if (titleVal.trim() && titleVal !== task.title) {
      await patchTask({ title: titleVal.trim() } as Partial<Task>);
    }
    setEditTitle(false);
  }

  async function saveDesc() {
    if (descVal !== task.description) {
      await patchTask({ description: descVal || null } as Partial<Task>);
    }
    setEditDesc(false);
  }

  const completedCount = subtasks.filter((s) => s.completed).length;

  return (
    <>
      {/* Backdrop */}
      <div className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm" onClick={onClose} />

      {/* Drawer */}
      <div
        ref={drawerRef}
        className="fixed right-0 top-0 bottom-0 z-50 w-full max-w-2xl flex flex-col bg-[#0a0f1e] border-l border-white/10 shadow-2xl overflow-hidden"
        style={{ animation: 'slideInRight 0.25s ease-out' }}
      >
        <style>{`@keyframes slideInRight { from { transform: translateX(100%); opacity: 0; } to { transform: translateX(0); opacity: 1; } }`}</style>

        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/8 shrink-0">
          <div className="flex items-center gap-3">
            <span className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold ${ISSUE_TYPE_COLORS[task.issueType || 'TASK']}`}>
              <IssueTypeIcon type={task.issueType || 'TASK'} className="w-3.5 h-3.5" />
              {ISSUE_TYPE_LABELS[task.issueType || 'TASK']}
            </span>
            {saving && <span className="text-xs text-white/30 font-medium animate-pulse">Saving…</span>}
          </div>
          <button onClick={onClose} className="p-2 rounded-xl hover:bg-white/10 text-white/50 hover:text-white transition-colors">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeWidth="2" d="M6 18L18 6M6 6l12 12"/></svg>
          </button>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto">
          {/* Title */}
          <div className="px-6 pt-6 pb-4">
            {editTitle ? (
              <input
                ref={titleInputRef}
                autoFocus
                value={titleVal}
                onChange={(e) => setTitleVal(e.target.value)}
                onBlur={() => void saveTitle()}
                onKeyDown={(e) => { if (e.key === 'Enter') void saveTitle(); if (e.key === 'Escape') setEditTitle(false); }}
                className="w-full text-xl font-bold text-white bg-white/5 border border-[var(--brand)]/50 rounded-xl px-4 py-2 outline-none focus:ring-1 focus:ring-[var(--brand)]"
              />
            ) : (
              <h2 className={`text-xl font-bold text-white ${permissions.includes('task.edit') ? 'cursor-pointer hover:text-[var(--brand)] transition-colors' : ''}`} onClick={() => { if (permissions.includes('task.edit')) { setEditTitle(true); setTitleVal(task.title); } }} title={permissions.includes('task.edit') ? "Click to edit" : ""}>
                {task.title}
              </h2>
            )}
          </div>

          {/* Meta grid */}
          <div className="px-6 pb-4 grid grid-cols-2 gap-x-8 gap-y-4 border-b border-white/8">
            {/* Status */}
            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] font-bold tracking-widest text-white/30 uppercase">Status</label>
              <select value={task.status} onChange={(e) => void patchTask({ status: e.target.value as TaskStatus })} disabled={!permissions.includes('task.edit')}
                className={`text-xs font-bold px-3 py-2 rounded-xl border border-white/10 bg-transparent outline-none cursor-pointer appearance-none ${STATUS_COLORS[task.status]} disabled:opacity-50`}>
                {(Object.keys(STATUS_LABELS) as TaskStatus[]).map((s) => <option key={s} value={s} className="bg-[#0a0f1e] text-white">{STATUS_LABELS[s]}</option>)}
              </select>
            </div>

            {/* Priority */}
            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] font-bold tracking-widest text-white/30 uppercase">Priority</label>
              <select value={task.priority} onChange={(e) => void patchTask({ priority: e.target.value as TaskPriority })} disabled={!permissions.includes('task.edit')}
                className={`text-xs font-bold px-3 py-2 rounded-xl border border-white/10 bg-transparent outline-none cursor-pointer appearance-none ${PRIORITY_COLORS[task.priority]} disabled:opacity-50`}>
                {(Object.keys(PRIORITY_LABELS) as TaskPriority[]).map((p) => <option key={p} value={p} className="bg-[#0a0f1e] text-white">{PRIORITY_LABELS[p]}</option>)}
              </select>
            </div>

            {/* Issue Type */}
            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] font-bold tracking-widest text-white/30 uppercase">Issue Type</label>
              <select value={task.issueType || 'TASK'} onChange={(e) => void patchTask({ issueType: e.target.value as IssueType })} disabled={!permissions.includes('task.edit')}
                className="text-xs font-bold px-3 py-2 rounded-xl border border-white/10 bg-transparent text-white outline-none cursor-pointer appearance-none disabled:opacity-50">
                {(Object.keys(ISSUE_TYPE_LABELS) as IssueType[]).map((t) => <option key={t} value={t} className="bg-[#0a0f1e] text-white">{ISSUE_TYPE_ICONS[t]} {ISSUE_TYPE_LABELS[t]}</option>)}
              </select>
            </div>

            {/* Assignee — clickable picker */}
            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] font-bold tracking-widest text-white/30 uppercase">Assignee</label>
              <div className="relative" onMouseDown={(e) => e.stopPropagation()}>
                <button
                  disabled={!permissions.includes('task.edit')}
                  onClick={() => setShowAssigneePicker(!showAssigneePicker)}
                  className="flex items-center gap-2 w-full text-left hover:bg-white/5 rounded-xl px-2 py-1.5 transition-colors group disabled:opacity-50"
                >
                  {task.assignee ? (
                    <>
                      <div className="w-7 h-7 rounded-full bg-gradient-to-tr from-[var(--brand)] to-emerald-400 flex items-center justify-center text-[11px] font-bold text-white shrink-0">
                        {task.assignee.email.charAt(0).toUpperCase()}
                      </div>
                      <span className="text-xs font-bold text-white/80 truncate flex-1">{task.assignee.email}</span>
                      <svg className="w-3 h-3 text-white/30 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeWidth="2" d="M19 9l-7 7-7-7"/></svg>
                    </>
                  ) : (
                    <>
                      <div className="w-7 h-7 rounded-full bg-white/8 border border-dashed border-white/20 flex items-center justify-center group-hover:border-[var(--brand)]/50 transition-colors">
                        <svg className="w-3.5 h-3.5 text-white/30" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeWidth="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"/></svg>
                      </div>
                      <span className="text-xs text-white/30 italic">Unassigned — click to assign</span>
                    </>
                  )}
                </button>
                {showAssigneePicker && (
                  <div className="absolute top-full left-0 mt-1 z-30 bg-[#0d1426] border border-white/10 rounded-2xl p-2 shadow-2xl w-64 max-h-56 overflow-y-auto">
                    {task.assignee && (
                      <button onClick={() => void assignTo(null)}
                        className="w-full flex items-center gap-2 px-3 py-2 rounded-xl hover:bg-rose-500/10 text-xs text-rose-400 font-bold transition-colors">
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeWidth="2" d="M18 6L6 18M6 6l12 12"/></svg>
                        Unassign
                      </button>
                    )}
                    {members.map((m) => (
                      <button key={m.userId} onClick={() => void assignTo(m.userId)}
                        className={`w-full flex items-center gap-2 px-3 py-2 rounded-xl hover:bg-white/5 text-xs font-bold transition-colors ${task.assignee?.id === m.userId ? 'text-[var(--brand)]' : 'text-white/70'}`}>
                        <div className="w-6 h-6 rounded-full bg-gradient-to-tr from-[var(--brand)] to-emerald-400 flex items-center justify-center text-[9px] font-black text-white shrink-0">
                          {m.user.email.charAt(0).toUpperCase()}
                        </div>
                        <span className="truncate flex-1 text-left">{m.user.email}</span>
                        {task.assignee?.id === m.userId && <svg className="w-3 h-3 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeWidth="2.5" d="M5 13l4 4L19 7"/></svg>}
                      </button>
                    ))}
                    {members.length === 0 && <p className="text-xs text-white/30 text-center py-3 italic">No project members yet</p>}
                  </div>
                )}
              </div>
            </div>

            {/* Due Date */}
            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] font-bold tracking-widest text-white/30 uppercase">Due Date</label>
              <input type="date" disabled={!permissions.includes('task.edit')} value={task.dueDate ? task.dueDate.slice(0, 10) : ''} onChange={(e) => void patchTask({ dueDate: e.target.value || null })}
                className="text-xs font-bold px-3 py-2 rounded-xl border border-white/10 bg-transparent text-white outline-none [color-scheme:dark] cursor-pointer disabled:opacity-50"/>
            </div>

            {/* Start Date */}
            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] font-bold tracking-widest text-white/30 uppercase">Start Date</label>
              <input type="date" disabled={!permissions.includes('task.edit')} value={task.startDate ? task.startDate.slice(0, 10) : ''} onChange={(e) => void patchTask({ startDate: e.target.value || null })}
                className="text-xs font-bold px-3 py-2 rounded-xl border border-white/10 bg-transparent text-white outline-none [color-scheme:dark] cursor-pointer disabled:opacity-50"/>
            </div>

            {/* Story Points */}
            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] font-bold tracking-widest text-white/30 uppercase">Story Points</label>
              <input type="number" min={0} placeholder="—" disabled={!permissions.includes('task.edit')} value={task.storyPoints ?? ''}
                onChange={(e) => void patchTask({ storyPoints: e.target.value ? Number(e.target.value) : undefined })}
                className="text-xs font-bold px-3 py-2 rounded-xl border border-white/10 bg-transparent text-white outline-none w-24 [appearance:textfield] disabled:opacity-50"/>
            </div>

            {/* Project */}
            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] font-bold tracking-widest text-white/30 uppercase">Project</label>
              <span className="text-xs font-bold text-white/60">{task.project?.name || '—'}</span>
            </div>
          </div>

          <div className="px-6 py-4 border-b border-white/8">
            <div className="flex items-center justify-between mb-3">
              <label className="text-[10px] font-bold tracking-widest text-white/30 uppercase">Labels</label>
              {permissions.includes('task.edit') && (
                <button onClick={() => setShowLabelManager(true)} className="text-[10px] text-[var(--brand)] hover:underline font-bold">Manage Labels</button>
              )}
            </div>
            
            {labels.length === 0 ? (
              <p className="text-[10px] text-white/30 italic">No labels in project.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {labels.map((lbl) => {
                  const active = taskLabelIds.includes(lbl.id);
                  return (
                    <button key={lbl.id} disabled={!permissions.includes('task.edit')} onClick={() => void toggleLabel(lbl.id)}
                      className={`px-3 py-1 rounded-full text-[10px] font-black border transition-all ${active ? 'border-transparent text-white shadow-md scale-105' : 'border-white/20 text-white/50 hover:border-white/40 hover:text-white/80'} disabled:opacity-50`}
                      style={active ? { backgroundColor: lbl.color, boxShadow: `0 0 12px ${lbl.color}60` } : { color: lbl.color, borderColor: `${lbl.color}40` }}>
                      {lbl.name}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Tabs */}
          <div className="flex border-b border-white/8 px-6 gap-1 mt-2 overflow-x-auto no-scrollbar">
            {(['details', 'subtasks', 'comments', 'attachments', 'time', 'activity'] as DrawerTab[]).map((t) => (
              <button key={t} onClick={() => setTab(t)}
                className={`px-4 py-2.5 text-xs font-bold uppercase tracking-widest border-b-2 transition-colors whitespace-nowrap ${tab === t ? 'border-[var(--brand)] text-[var(--brand)]' : 'border-transparent text-white/40 hover:text-white'}`}>
                {t === 'subtasks' ? `Subtasks ${subtasks.length > 0 ? `(${completedCount}/${subtasks.length})` : ''}` :
                 t === 'attachments' ? `Files ${attachments.length > 0 ? `(${attachments.length})` : ''}` :
                 t === 'time' ? `Time ${timeEntries.length > 0 ? `(${Math.floor(timeEntries.reduce((a, b) => a + b.minutes, 0) / 60)}h ${timeEntries.reduce((a, b) => a + b.minutes, 0) % 60}m)` : ''}` :
                 t === 'activity' ? 'History' : t.charAt(0).toUpperCase() + t.slice(1)}
              </button>
            ))}
          </div>

          {/* Tab Content */}
          <div className="px-6 py-5">
            {/* Details */}
            {tab === 'details' && (
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-[10px] font-bold tracking-widest text-white/30 uppercase">Description</label>
                  {!editDesc && permissions.includes('task.edit') && <button onClick={() => { setEditDesc(true); setDescVal(task.description || ''); }} className="text-[10px] text-[var(--brand)] hover:underline font-bold">Edit</button>}
                </div>
                {editDesc ? (
                  <div className="flex flex-col gap-2">
                    <textarea autoFocus value={descVal} onChange={(e) => setDescVal(e.target.value)} rows={6}
                      className="w-full text-sm text-white bg-white/5 border border-[var(--brand)]/40 rounded-xl px-4 py-3 outline-none focus:ring-1 focus:ring-[var(--brand)] resize-none leading-relaxed"
                      placeholder="Add a description…"/>
                    <div className="flex gap-2">
                      <button onClick={() => void saveDesc()} className="px-4 py-2 bg-[var(--brand)] text-white text-xs font-bold rounded-lg hover:bg-emerald-400 transition-colors">Save</button>
                      <button onClick={() => setEditDesc(false)} className="px-4 py-2 bg-white/10 text-white text-xs font-bold rounded-lg hover:bg-white/20 transition-colors">Cancel</button>
                    </div>
                  </div>
                ) : (
                  <div className={`text-sm text-white/60 leading-relaxed min-h-16 p-3 rounded-xl ${permissions.includes('task.edit') ? 'cursor-pointer hover:text-white/80 transition-colors hover:bg-white/5' : ''}`}
                    onClick={() => { if (permissions.includes('task.edit')) { setEditDesc(true); setDescVal(task.description || ''); } }}>
                    {task.description || <span className="italic text-white/25">No description yet. {permissions.includes('task.edit') && 'Click to add…'}</span>}
                  </div>
                )}
              </div>
            )}

            {/* Subtasks */}
            {tab === 'subtasks' && (
              <div className="flex flex-col gap-3">
                {subtasks.length > 0 && (
                  <div className="w-full bg-white/5 rounded-full h-1.5 mb-2">
                    <div className="bg-[var(--brand)] h-1.5 rounded-full transition-all" style={{ width: `${(completedCount / subtasks.length) * 100}%` }}/>
                  </div>
                )}
                {subtasks.map((s) => (
                  <label key={s.id} className="flex items-center gap-3 group cursor-pointer">
                    <div onClick={() => void toggleSubtask(s.id, !s.completed)}
                      className={`w-5 h-5 rounded border-2 flex items-center justify-center shrink-0 transition-all ${s.completed ? 'bg-[var(--brand)] border-[var(--brand)]' : 'border-white/30 hover:border-[var(--brand)]'}`}>
                      {s.completed && <svg className="w-3 h-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeWidth="3" d="M5 13l4 4L19 7"/></svg>}
                    </div>
                    <span className={`text-sm transition-all ${s.completed ? 'line-through text-white/30' : 'text-white/80'}`}>{s.title}</span>
                  </label>
                ))}
                {permissions.includes('task.edit') && (
                  <div className="flex gap-2 mt-2 pt-3 border-t border-white/8">
                    <input value={newSubtask} onChange={(e) => setNewSubtask(e.target.value)}
                      onKeyDown={(e) => { if (e.key === 'Enter') void addSubtask(); }}
                      placeholder="Add subtask…"
                      className="flex-1 text-sm px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-white outline-none focus:border-[var(--brand)] placeholder:text-white/20"/>
                    <button onClick={() => void addSubtask()} className="px-4 py-2 bg-[var(--brand)] text-white text-xs font-bold rounded-xl hover:bg-emerald-400 transition-colors">Add</button>
                  </div>
                )}
              </div>
            )}

            {/* Comments */}
            {tab === 'comments' && (
              <div className="flex flex-col gap-4">
                {loadingComments && <div className="flex justify-center py-6"><div className="w-5 h-5 border-2 border-[var(--brand)]/30 border-t-[var(--brand)] rounded-full animate-spin"/></div>}
                {comments.map((c) => (
                  <div key={c.id} className="flex gap-3">
                    <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-[var(--brand)] to-emerald-400 flex items-center justify-center text-xs font-bold text-white shrink-0">
                      {(c.user?.email || 'U').charAt(0).toUpperCase()}
                    </div>
                    <div className="flex-1">
                      <div className="flex items-baseline gap-2 mb-1">
                        <span className="text-xs font-bold text-white/70">{c.user?.email || 'Unknown'}</span>
                        <span className="text-[10px] text-white/25">{new Date(c.createdAt).toLocaleString()}</span>
                      </div>
                      <p className="text-sm text-white/70 leading-relaxed bg-white/5 rounded-xl px-4 py-3">{c.content}</p>
                    </div>
                  </div>
                ))}
                {!loadingComments && comments.length === 0 && <p className="text-sm text-white/25 italic text-center py-4">No comments yet.</p>}
                {permissions.includes('comment.create') && (
                  <div className="pt-3 border-t border-white/8 flex gap-3 items-start">
                    <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-[var(--brand)] to-emerald-400 flex items-center justify-center text-xs font-bold text-white shrink-0">
                      {(currentUser?.email || 'U').charAt(0).toUpperCase()}
                    </div>
                    <div className="flex-1 flex flex-col gap-2">
                      <textarea value={newComment} onChange={(e) => setNewComment(e.target.value)}
                        onKeyDown={(e) => { if (e.key === 'Enter' && e.ctrlKey) void postComment(); }}
                        placeholder="Write a comment… (Ctrl+Enter to post)" rows={3}
                        className="w-full text-sm px-4 py-3 rounded-xl bg-white/5 border border-white/10 text-white outline-none focus:border-[var(--brand)] resize-none placeholder:text-white/20"/>
                      <button onClick={() => void postComment()} disabled={postingComment || !newComment.trim()}
                        className="self-end px-4 py-2 bg-[var(--brand)] text-white text-xs font-bold rounded-xl hover:bg-emerald-400 disabled:opacity-40 transition-colors">
                        {postingComment ? 'Posting…' : 'Post Comment'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Attachments */}
            {tab === 'attachments' && (
              <div className="flex flex-col gap-4">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold tracking-widest text-white/30 uppercase">Files</span>
                  {permissions.includes('task.edit') && (
                    <div className="relative">
                      <input type="file" onChange={(e) => { const f = e.target.files?.[0]; if (f) void uploadAttachment(f); }} className="hidden" id="file-upload" disabled={uploading}/>
                      <label htmlFor="file-upload" className={`px-4 py-1.5 bg-white/5 border border-white/10 rounded-lg text-[10px] font-black uppercase tracking-widest text-white/60 hover:bg-white/10 hover:text-white cursor-pointer transition-all ${uploading ? 'opacity-50 cursor-wait' : ''}`}>
                        {uploading ? 'Uploading…' : 'Attach File'}
                      </label>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-2">
                  {loadingAttachments ? (
                    <div className="flex justify-center py-6"><div className="w-5 h-5 border-2 border-[var(--brand)]/30 border-t-[var(--brand)] rounded-full animate-spin"/></div>
                  ) : attachments.length === 0 ? (
                    <div className="text-center py-10 bg-white/5 border-2 border-dashed border-white/10 rounded-2xl">
                      <p className="text-xs text-white/30 italic">No attachments for this task.</p>
                    </div>
                  ) : (
                    attachments.map((a) => (
                      <div key={a.id} className="flex items-center justify-between bg-white/5 border border-white/10 rounded-xl px-4 py-3 group hover:bg-white/10 transition-all">
                        <div className="flex items-center gap-3 overflow-hidden">
                          <div className="w-8 h-8 rounded-lg bg-white/5 flex items-center justify-center shrink-0">
                            <svg className="w-4 h-4 text-white/40" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeWidth="2" d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.414a4 4 0 00-5.656-5.656l-6.415 6.414a6 6 0 108.486 8.486L20.5 13"/></svg>
                          </div>
                          <div className="flex flex-col min-w-0">
                            <span className="text-xs font-bold text-white/90 truncate">{a.fileName}</span>
                            <span className="text-[10px] text-white/30 uppercase font-black tracking-widest">{Math.round(a.fileSize / 1024)} KB</span>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                          <a href={a.fileUrl} target="_blank" rel="noreferrer" className="p-2 hover:bg-white/10 rounded-lg text-white/40 hover:text-[var(--brand)] transition-colors">
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeWidth="2" d="M4 16v1a2 2 0 002 2h12a2 2 0 002-2v-1M7 10l5 5m0 0l5-5m-5 5V3"/></svg>
                          </a>
                          {permissions.includes('task.edit') && (
                            <button onClick={() => void deleteAttachment(a.id)} className="p-2 hover:bg-rose-500/20 rounded-lg text-white/40 hover:text-rose-500 transition-colors">
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/></svg>
                            </button>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {/* Time Tracking */}
            {tab === 'time' && (
              <div className="flex flex-col gap-4">
                {loadingTime && <div className="flex justify-center py-6"><div className="w-5 h-5 border-2 border-[var(--brand)]/30 border-t-[var(--brand)] rounded-full animate-spin"/></div>}
                
                {permissions.includes('task.edit') && (
                  <div className="flex flex-col gap-2 bg-white/5 p-4 rounded-2xl border border-white/10">
                    <span className="text-[10px] font-bold tracking-widest text-white/30 uppercase mb-1">Log Time</span>
                    <div className="flex gap-2">
                      <input type="number" min={1} placeholder="Mins" value={newTimeMinutes} onChange={e => setNewTimeMinutes(e.target.value)}
                        className="w-20 text-sm px-3 py-2 rounded-xl bg-black/20 border border-white/10 text-white outline-none focus:border-[var(--brand)] placeholder:text-white/20"/>
                      <input type="text" placeholder="Description (optional)" value={newTimeDesc} onChange={e => setNewTimeDesc(e.target.value)}
                        onKeyDown={e => { if (e.key === 'Enter') void addTimeEntry(); }}
                        className="flex-1 text-sm px-3 py-2 rounded-xl bg-black/20 border border-white/10 text-white outline-none focus:border-[var(--brand)] placeholder:text-white/20"/>
                      <button onClick={() => void addTimeEntry()} disabled={!newTimeMinutes || parseInt(newTimeMinutes) <= 0}
                        className="px-4 py-2 bg-[var(--brand)] text-white text-xs font-bold rounded-xl hover:bg-emerald-400 disabled:opacity-40 transition-colors">
                        Add
                      </button>
                    </div>
                  </div>
                )}

                <div className="flex flex-col gap-2">
                  {timeEntries.map(e => (
                    <div key={e.id} className="flex items-center justify-between bg-white/[0.02] border border-white/5 rounded-xl px-4 py-3 group hover:bg-white/[0.05] transition-all">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-[var(--brand)] to-emerald-400 flex items-center justify-center text-[10px] font-black text-white shrink-0">
                          {(e.user?.email || 'U').charAt(0).toUpperCase()}
                        </div>
                        <div className="flex flex-col">
                          <span className="text-xs font-bold text-white/80">{e.user?.email || 'User'} <span className="text-white/30 font-normal ml-2">{new Date(e.createdAt).toLocaleDateString()}</span></span>
                          {e.description && <span className="text-xs text-white/50">{e.description}</span>}
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-sm font-black text-[var(--brand)] tracking-wider bg-[var(--brand)]/10 px-3 py-1 rounded-full">{Math.floor(e.minutes / 60)}h {e.minutes % 60}m</span>
                        {permissions.includes('task.edit') && (
                          <button onClick={() => void deleteTimeEntry(e.id)} className="opacity-0 group-hover:opacity-100 p-1.5 hover:bg-rose-500/20 rounded-lg text-white/20 hover:text-rose-500 transition-all">
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/></svg>
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                  {!loadingTime && timeEntries.length === 0 && <p className="text-sm text-white/25 italic text-center py-4">No time logged yet.</p>}
                </div>
              </div>
            )}

            {/* Activity Log */}
            {tab === 'activity' && (
              <div className="flex flex-col gap-3">
                {loadingActivities && <div className="flex justify-center py-6"><div className="w-5 h-5 border-2 border-[var(--brand)]/30 border-t-[var(--brand)] rounded-full animate-spin"/></div>}
                {activities.map((a) => (
                  <div key={a.id} className="flex items-start gap-3">
                    <div className="w-7 h-7 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-[10px] font-black text-white/50 shrink-0 mt-0.5">
                      {(a.actor?.email || 'S').charAt(0).toUpperCase()}
                    </div>
                    <div className="flex-1 bg-white/[0.02] rounded-xl px-3 py-2">
                      <div className="flex items-baseline gap-2 flex-wrap">
                        <span className="text-xs font-bold text-white/60">{a.actor?.email || 'System'}</span>
                        <span className="text-[10px] text-white/25">{new Date(a.createdAt).toLocaleString()}</span>
                      </div>
                      <p className="text-xs text-white/50 mt-0.5">
                        {String(a.action).replace(/_/g, ' ').toLowerCase()}
                        {a.fromValue && a.toValue ? ` from "${a.fromValue}" → "${a.toValue}"` : ''}
                      </p>
                    </div>
                  </div>
                ))}
                {!loadingActivities && activities.length === 0 && <p className="text-sm text-white/25 italic text-center py-4">No activity recorded yet</p>}
              </div>
            )}

          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-white/8 shrink-0 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className={`w-2 h-2 rounded-full ${PRIORITY_DOT_COLORS[task.priority]}`} />
            <span className="text-xs text-white/40">Created {new Date(task.createdAt).toLocaleDateString()}</span>
          </div>
          <span className="text-xs text-white/25 font-mono">{task.id.slice(0, 8)}…</span>
        </div>
      </div>

      {showLabelManager && (
        <LabelManager
          projectId={projectId}
          labels={labels}
          onLabelsUpdated={loadLabels}
          onClose={() => setShowLabelManager(false)}
        />
      )}
    </>
  );
}
