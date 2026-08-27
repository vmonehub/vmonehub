'use client';

import { FormEvent, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { clearAuthSession, getAuthHeaders } from '@/lib/auth';
import dynamic from 'next/dynamic';
import { DragDropContext, Droppable, Draggable, DropResult } from '@hello-pangea/dnd';
import {
  IssueType,
  ISSUE_TYPE_COLORS,
  ISSUE_TYPE_ICONS,
  ISSUE_TYPE_LABELS,
  PRIORITY_COLORS,
  PRIORITY_LABELS,
  STATUS_COLORS,
  STATUS_LABELS,
  Task,
  TaskPriority,
  TaskStatus,
} from '@/lib/types';

const TaskDetailDrawer = dynamic(() => import('@/components/task/TaskDetailDrawer'), { ssr: false });
const ManageProjectMembersModal = dynamic(() => import('@/components/project/ManageProjectMembersModal'), { ssr: false });

type ProjectRow = { id: string; name: string; teamId?: string; team?: { id: string; name: string } | null };
type ProjectMember = { userId: string; role: string; user: { id: string; email: string } };

const STATUS_COLUMNS: Array<{ key: TaskStatus; label: string }> = [
  { key: 'TODO', label: 'To Do' },
  { key: 'IN_PROGRESS', label: 'In Progress' },
  { key: 'REVIEW', label: 'In Review' },
  { key: 'DONE', label: 'Done' },
];

export default function TaskBoardPage() {
  const router = useRouter();
  const API_URL = process.env.NEXT_PUBLIC_API_URL || '/api';

  const [projects, setProjects] = useState<ProjectRow[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState('');
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loadingProjects, setLoadingProjects] = useState(false);
  const [loadingTasks, setLoadingTasks] = useState(false);
  const [loadingCreate, setLoadingCreate] = useState(false);
  const [error, setError] = useState('');

  // Create form
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<TaskPriority>('MEDIUM');
  const [issueType, setIssueType] = useState<IssueType>('TASK');
  const [status, setStatus] = useState<TaskStatus>('TODO');
  const [dueDate, setDueDate] = useState('');
  const [assigneeId, setAssigneeId] = useState('');

  // Filters & Views
  const [viewMode, setViewMode] = useState<'board' | 'list'>('board');
  const [filterStatus, setFilterStatus] = useState<TaskStatus | 'ALL'>('ALL');
  const [filterPriority, setFilterPriority] = useState<TaskPriority | 'ALL'>('ALL');
  const [filterIssueType, setFilterIssueType] = useState<IssueType | 'ALL'>('ALL');
  const [searchQ, setSearchQ] = useState('');

  // Members for Assignee picking
  const [members, setMembers] = useState<ProjectMember[]>([]);
  const [permissions, setPermissions] = useState<string[]>([]);

  // Members modal
  const [showMembers, setShowMembers] = useState(false);

  // Detail drawer
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);

  const requestJson = async <T,>(path: string, init?: RequestInit): Promise<T> => {
    const response = await fetch(`${API_URL}${path}`, {
      ...init,
      headers: { ...getAuthHeaders(), 'Content-Type': 'application/json', ...(init?.headers || {}) },
    });
    if (response.status === 401) { clearAuthSession(); router.replace('/auth/login'); throw new Error('Session expired'); }
    if (!response.ok) {
      const raw = await response.text();
      try { const p = JSON.parse(raw); throw new Error(Array.isArray(p?.message) ? p.message.join(', ') : String(p?.message || 'Request failed')); }
      catch { throw new Error(raw || 'Request failed'); }
    }
    return response.json() as Promise<T>;
  };

  const loadProjects = async () => {
    setLoadingProjects(true);
    try {
      const payload = await requestJson<{ data?: ProjectRow[] }>('/projects?page=1&limit=100');
      const rows = Array.isArray(payload?.data) ? payload.data : [];
      setProjects(rows);
      if (rows.length > 0 && !selectedProjectId) setSelectedProjectId(rows[0].id);
    } catch { setError('Unable to load projects.'); } finally { setLoadingProjects(false); }
  };
  const [activeSprint, setActiveSprint] = useState<any>(null);
  const [usesSprints, setUsesSprints] = useState(false);

  const loadTasks = async (projectId: string) => {
    if (!projectId) { setTasks([]); setMembers([]); return; }
    setLoadingTasks(true);
    try {
      const [membersPayload, sprints, permsPayload] = await Promise.all([
        requestJson<{ data?: ProjectMember[] }>(`/projects/${projectId}/members`).catch(() => ({ data: [] })),
        requestJson<any[]>(`/projects/${projectId}/sprints`).catch(() => []),
        requestJson<{ permissions?: string[] }>(`/projects/${projectId}/permissions`).catch(() => ({ permissions: [] }))
      ]);
      setMembers(Array.isArray(membersPayload?.data) ? membersPayload.data : []);
      setPermissions(Array.isArray(permsPayload?.permissions) ? permsPayload.permissions : []);
      
      const sp = Array.isArray(sprints) ? sprints : [];
      setUsesSprints(sp.length > 0);
      const active = sp.find(s => s.status === 'ACTIVE');
      setActiveSprint(active || null);

      if (sp.length > 0 && !active) {
        setTasks([]);
      } else {
        const url = active ? `/projects/${projectId}/sprints/${active.id}/tasks` : `/tasks?projectId=${projectId}&page=1&limit=500`;
        const taskPayload = await requestJson<{ data?: Task[] } | Task[]>(url);
        setTasks(Array.isArray(taskPayload) ? taskPayload : taskPayload?.data || []);
      }
    } catch { setError('Unable to load tasks.'); } finally { setLoadingTasks(false); }
  };
  useEffect(() => { void loadProjects(); }, []);
  useEffect(() => { if (selectedProjectId) void loadTasks(selectedProjectId); }, [selectedProjectId]);

  const onStatusChange = async (taskId: string, newStatus: TaskStatus) => {
    setTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, status: newStatus } : t)));
    try { await requestJson(`/tasks/${taskId}`, { method: 'PATCH', body: JSON.stringify({ status: newStatus }) }); }
    catch { void loadTasks(selectedProjectId); }
  };

  const onDragEnd = async (result: DropResult) => {
    const { destination, source, draggableId } = result;
    if (!destination) return;
    if (destination.droppableId === source.droppableId && destination.index === source.index) return;
    
    // Optistic update
    const newStatus = destination.droppableId as TaskStatus;
    setTasks((prev) => prev.map((t) => (t.id === draggableId ? { ...t, status: newStatus } : t)));
    
    try { 
      await requestJson(`/tasks/${draggableId}`, { method: 'PATCH', body: JSON.stringify({ status: newStatus }) }); 
    } catch { 
      void loadTasks(selectedProjectId); 
    }
  };

  const createTask = async (event: FormEvent) => {
    event.preventDefault();
    if (!selectedProjectId) { setError('Please select a project first.'); return; }
    setLoadingCreate(true);
    try {
      await requestJson('/tasks', {
        method: 'POST',
        body: JSON.stringify({
          title: title.trim(), description: description.trim() || undefined,
          status, priority, issueType, dueDate: dueDate || undefined,
          assigneeId: assigneeId || undefined,
          projectId: selectedProjectId,
        }),
      });
      setTitle(''); setDescription(''); setDueDate(''); setAssigneeId('');
      setPriority('MEDIUM'); setStatus('TODO'); setIssueType('TASK');
      void loadTasks(selectedProjectId);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Create failed');
    } finally { setLoadingCreate(false); }
  };

  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (filterStatus !== 'ALL' && t.status !== filterStatus) return false;
      if (filterPriority !== 'ALL' && t.priority !== filterPriority) return false;
      if (filterIssueType !== 'ALL' && t.issueType !== filterIssueType) return false;
      if (searchQ && !t.title.toLowerCase().includes(searchQ.toLowerCase())) return false;
      return true;
    });
  }, [tasks, filterStatus, filterPriority, filterIssueType, searchQ]);

  const groupedTasks = useMemo(() => {
    const map: Record<TaskStatus, Task[]> = { TODO: [], IN_PROGRESS: [], REVIEW: [], DONE: [] };
    filteredTasks.forEach((task) => { if (map[task.status]) map[task.status].push(task); });
    return map;
  }, [filteredTasks]);

  const activeFilterCount = [filterStatus !== 'ALL', filterPriority !== 'ALL', filterIssueType !== 'ALL', searchQ !== ''].filter(Boolean).length;

  return (
    <div className="flex-1 flex flex-col h-full min-h-0">
      {/* Header */}
      <header className="mb-6 flex flex-col gap-4">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-1 px-1">
            <p className="text-[10px] font-black uppercase tracking-[0.25em] text-[var(--brand)]">Workflow Protocol</p>
            <div className="flex items-center gap-4">
              <h1 className="text-3xl font-bold tracking-tight text-white">Mission <span className="text-white/50 font-black">Control</span></h1>
              {loadingProjects && <div className="w-4 h-4 border-2 border-[var(--brand)]/30 border-t-[var(--brand)] rounded-full animate-spin"/>}
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="relative">
              <select
                value={selectedProjectId}
                onChange={(e) => setSelectedProjectId(e.target.value)}
                className="pl-4 pr-10 py-2.5 rounded-2xl bg-white/10 border border-white/20 text-sm font-bold text-white outline-none hover:bg-white/15 transition-all appearance-none cursor-pointer focus:ring-1 focus:ring-[var(--brand)]"
              >
                <option value="" disabled className="bg-[#050817]">Select Project</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id} className="bg-[#050817]">{p.name}</option>
                ))}
              </select>
              <svg className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/40 pointer-events-none" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M19 9l-7 7-7-7"/></svg>
            </div>
            <button onClick={() => void loadTasks(selectedProjectId)} className="p-2.5 rounded-2xl bg-white/10 border border-white/20 hover:bg-white/20 transition-all group">
              <svg className={`w-5 h-5 text-white/60 group-hover:text-[var(--brand)] transition-colors ${loadingTasks ? 'animate-spin' : ''}`} fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/></svg>
            </button>
            {permissions.includes('project.edit') && (
              <button onClick={() => setShowMembers(true)} className="px-6 py-2.5 rounded-2xl bg-white/10 border border-white/20 text-[10px] font-black uppercase tracking-widest text-white hover:bg-[var(--brand)] hover:border-[var(--brand)] transition-all">
                Manage Team
              </button>
            )}
          </div>
        </div>

        {/* Filter Bar */}
        <div className="flex flex-wrap items-center gap-2 px-1">
          {/* Search */}
          <div className="relative">
            <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30" fill="none" stroke="currentColor" viewBox="0 0 24 24"><circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/></svg>
            <input
              value={searchQ}
              onChange={(e) => setSearchQ(e.target.value)}
              placeholder="Search tasks…"
              className="pl-9 pr-4 py-2 rounded-2xl bg-white/5 border border-white/10 text-sm text-white outline-none focus:border-[var(--brand)] w-44 placeholder:text-white/25 transition-all focus:w-60"
            />
          </div>

          {/* Status filter */}
          <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value as TaskStatus | 'ALL')}
            className="px-3 py-2 rounded-2xl bg-white/5 border border-white/10 text-xs font-bold text-white outline-none appearance-none cursor-pointer hover:bg-white/10 transition-all">
            <option value="ALL" className="bg-[#050817]">All Status</option>
            {(Object.keys(STATUS_LABELS) as TaskStatus[]).map((s) => <option key={s} value={s} className="bg-[#050817]">{STATUS_LABELS[s]}</option>)}
          </select>

          {/* Priority filter */}
          <select value={filterPriority} onChange={(e) => setFilterPriority(e.target.value as TaskPriority | 'ALL')}
            className="px-3 py-2 rounded-2xl bg-white/5 border border-white/10 text-xs font-bold text-white outline-none appearance-none cursor-pointer hover:bg-white/10 transition-all">
            <option value="ALL" className="bg-[#050817]">All Priority</option>
            {(Object.keys(PRIORITY_LABELS) as TaskPriority[]).map((p) => <option key={p} value={p} className="bg-[#050817]">{PRIORITY_LABELS[p]}</option>)}
          </select>

          {/* Issue type filter */}
          <select value={filterIssueType} onChange={(e) => setFilterIssueType(e.target.value as IssueType | 'ALL')}
            className="px-3 py-2 rounded-2xl bg-white/5 border border-white/10 text-xs font-bold text-white outline-none appearance-none cursor-pointer hover:bg-white/10 transition-all">
            <option value="ALL" className="bg-[#050817]">All Types</option>
            {(Object.keys(ISSUE_TYPE_LABELS) as IssueType[]).map((t) => <option key={t} value={t} className="bg-[#050817]">{ISSUE_TYPE_LABELS[t]}</option>)}
          </select>

          {activeFilterCount > 0 && (
            <button
              onClick={() => { setFilterStatus('ALL'); setFilterPriority('ALL'); setFilterIssueType('ALL'); setSearchQ(''); }}
              className="px-3 py-2 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-xs font-bold text-rose-400 hover:bg-rose-500/20 transition-all"
            >
              Clear {activeFilterCount} filter{activeFilterCount > 1 ? 's' : ''}
            </button>
          )}

          <div className="ml-auto flex items-center gap-4">
            <span className="text-xs text-white/30 font-medium hidden md:block">{filteredTasks.length} task{filteredTasks.length !== 1 ? 's' : ''}</span>
            <div className="flex bg-white/5 border border-white/10 rounded-2xl p-1 shrink-0">
              <button onClick={() => setViewMode('board')} className={`px-4 py-1.5 rounded-xl text-xs font-bold transition-all ${viewMode === 'board' ? 'bg-white/10 text-white shadow-sm' : 'text-white/40 hover:text-white/60'}`}>Board</button>
              <button onClick={() => setViewMode('list')} className={`px-4 py-1.5 rounded-xl text-xs font-bold transition-all ${viewMode === 'list' ? 'bg-white/10 text-white shadow-sm' : 'text-white/40 hover:text-white/60'}`}>List</button>
            </div>
          </div>
        </div>
      </header>

      <div className="flex flex-col xl:flex-row gap-8 flex-1 min-h-0 overflow-hidden">
        {/* Create Form sidebar */}
        {permissions.includes('task.create') && (
          <div className="w-full xl:w-[300px] shrink-0">
            <section className="bg-white/[0.02] border border-white/5 rounded-[2rem] p-6 backdrop-blur-3xl sticky top-0">
            <h2 className="text-base font-bold text-white mb-5">+ New Issue</h2>
            <form onSubmit={createTask} className="flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="task-title" className="text-[10px] font-black tracking-widest text-white/30 uppercase">Title *</label>
                <input
                  id="task-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  maxLength={160}
                  placeholder="Issue title"
                  required
                  className="px-4 py-3 border border-white/10 rounded-2xl bg-white/[0.05] text-sm text-white font-bold outline-none focus:ring-1 focus:ring-[var(--brand)] placeholder:text-white/20"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] font-black tracking-widest text-white/30 uppercase">Type</label>
                <select value={issueType} onChange={(e) => setIssueType(e.target.value as IssueType)}
                  className="px-4 py-3 border border-white/10 rounded-2xl bg-white/[0.05] text-sm text-white font-bold outline-none appearance-none cursor-pointer">
                  {(Object.keys(ISSUE_TYPE_LABELS) as IssueType[]).map((t) => (
                    <option key={t} value={t} className="bg-[#050817]">{ISSUE_TYPE_ICONS[t]} {ISSUE_TYPE_LABELS[t]}</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1.5">
                  <label className="text-[10px] font-black tracking-widest text-white/30 uppercase">Priority</label>
                  <select value={priority} onChange={(e) => setPriority(e.target.value as TaskPriority)}
                    className="px-3 py-3 border border-white/10 rounded-2xl bg-white/[0.05] text-xs text-white font-bold outline-none appearance-none cursor-pointer">
                    {(Object.keys(PRIORITY_LABELS) as TaskPriority[]).map((p) => (
                      <option key={p} value={p} className="bg-[#050817]">{PRIORITY_LABELS[p]}</option>
                    ))}
                  </select>
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-[10px] font-black tracking-widest text-white/30 uppercase">Status</label>
                  <select value={status} onChange={(e) => setStatus(e.target.value as TaskStatus)}
                    className="px-3 py-3 border border-white/10 rounded-2xl bg-white/[0.05] text-xs text-white font-bold outline-none appearance-none cursor-pointer">
                    {(Object.keys(STATUS_LABELS) as TaskStatus[]).map((s) => (
                      <option key={s} value={s} className="bg-[#050817]">{STATUS_LABELS[s]}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1.5">
                  <label className="text-[10px] font-black tracking-widest text-white/30 uppercase">Assignee</label>
                  <select value={assigneeId} onChange={(e) => setAssigneeId(e.target.value)}
                    className="px-3 py-3 border border-white/10 rounded-2xl bg-white/[0.05] text-xs text-white font-bold outline-none appearance-none cursor-pointer">
                    <option value="" className="bg-[#050817]">Unassigned</option>
                    {members.map((m) => (
                      <option key={m.userId} value={m.userId} className="bg-[#050817]">{m.user.email}</option>
                    ))}
                  </select>
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-[10px] font-black tracking-widest text-white/30 uppercase">Due Date</label>
                  <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)}
                    className="px-4 py-3 border border-white/10 rounded-2xl bg-white/[0.05] text-sm text-white font-bold outline-none [color-scheme:dark]"/>
                </div>
              </div>

              {error && <p className="text-rose-400 text-xs font-bold bg-rose-500/10 p-3 rounded-2xl border border-rose-500/20">{error}</p>}

              <button disabled={loadingCreate} type="submit"
                className="mt-2 w-full px-6 py-4 text-xs font-black uppercase tracking-widest bg-gradient-to-r from-[#0d9f7f] via-[#10b981] to-[#34d399] text-white rounded-2xl shadow-[0_0_20px_rgba(16,185,129,0.3)] hover:scale-[1.02] active:scale-[0.98] transition-all disabled:opacity-50 disabled:scale-100">
                {loadingCreate ? 'Creating…' : 'Create Issue'}
              </button>
            </form>
          </section>
        </div>
        )}

        {/* Task Views */}
        {usesSprints && !activeSprint ? (
          <section className="flex-1 flex flex-col items-center justify-center p-8 bg-white/[0.02] border border-white/5 rounded-[2rem] text-center">
            <svg className="w-16 h-16 text-white/20 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 002-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"/></svg>
            <h2 className="text-xl font-bold text-white mb-2">No Active Sprint</h2>
            <p className="text-sm font-medium text-white/40 mb-6 max-w-md">This project uses sprints, but there is no active sprint running right now.</p>
            <button onClick={() => router.push('/portal/backlog')} className="px-6 py-3 bg-[var(--brand)] text-white font-bold text-sm rounded-xl shadow-lg shadow-[var(--brand)]/20 hover:scale-105 active:scale-95 transition-transform">
              Go to Backlog Planning
            </button>
          </section>
        ) : viewMode === 'board' ? (
          <section className="flex-1 overflow-x-auto pb-4 min-h-0">
            <DragDropContext onDragEnd={onDragEnd}>
              <div className="flex gap-5 min-w-max pb-8 h-full">
                {STATUS_COLUMNS.map((column) => {
                  const col = groupedTasks[column.key];
                  return (
                    <div key={column.key} className="w-[290px] shrink-0 flex flex-col h-full">
                      {/* Column header */}
                      <div className="flex items-center justify-between mb-4 px-2">
                        <div className="flex items-center gap-2">
                          <div className={`w-2 h-2 rounded-full ${STATUS_COLORS[column.key].split(' ')[0].replace('text-', 'bg-')}`}/>
                          <h3 className="text-xs font-black tracking-widest text-white/70 uppercase">{column.label}</h3>
                          <span className="text-[10px] font-black text-white/30 bg-white/5 px-1.5 py-0.5 rounded-full">{col?.length || 0}</span>
                        </div>
                      </div>

                      {/* Cards */}
                      <Droppable droppableId={column.key}>
                        {(provided, snapshot) => (
                          <div
                            ref={provided.innerRef}
                            {...provided.droppableProps}
                            className={`flex-1 flex flex-col gap-3 min-h-[400px] rounded-3xl transition-colors ${snapshot.isDraggingOver ? 'bg-white/[0.02] border-white/5 border-dashed border' : ''}`}
                          >
                            {(!col || col.length === 0) && !snapshot.isDraggingOver && (
                              <div
                                className="flex-1 border-2 border-dashed border-white/8 rounded-[2rem] flex flex-col items-center justify-center gap-2 text-[10px] font-black uppercase tracking-widest text-white/25 hover:border-[var(--brand)]/30 hover:text-white/40 transition-all cursor-pointer py-10"
                                onClick={() => { setStatus(column.key); document.getElementById('task-title')?.focus(); }}
                              >
                                <svg className="w-6 h-6 text-[var(--brand)]/30" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeWidth="2" d="M12 6v6m0 0v6m0-6h6m-6 0H6"/></svg>
                                New issue
                              </div>
                            )}

                            {col?.map((task, index) => (
                              <Draggable key={task.id} draggableId={task.id} index={index} isDragDisabled={!permissions.includes('task.edit')}>
                                {(provided, snapshot) => (
                                  <div
                                    ref={provided.innerRef}
                                    {...provided.draggableProps}
                                    {...provided.dragHandleProps}
                                    onClick={() => setSelectedTask(task)}
                                    className={`group relative bg-white/[0.03] border ${snapshot.isDragging ? 'border-[var(--brand)]/50 shadow-[0_0_20px_rgba(16,185,129,0.15)] z-50' : 'border-white/5 hover:border-white/15'} rounded-[1.5rem] p-5 shadow-sm transition-all duration-200 hover:scale-[1.02] hover:shadow-lg cursor-pointer overflow-hidden ${snapshot.isDragging ? 'rotate-2 opacity-90' : ''}`}
                                  >
                                    {/* Quick status change */}
                                    {permissions.includes('task.edit') && (
                                      <div className="absolute top-3 right-3 z-10 opacity-0 group-hover:opacity-100 transition-opacity" onClick={(e) => e.stopPropagation()}>
                                        <select
                                          value={task.status}
                                          onChange={(e) => void onStatusChange(task.id, e.target.value as TaskStatus)}
                                          className="text-[9px] font-black pl-2 pr-5 py-1 rounded-lg bg-black/80 border border-white/10 text-white outline-none cursor-pointer appearance-none"
                                        >
                                          {(Object.keys(STATUS_LABELS) as TaskStatus[]).map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
                                        </select>
                                      </div>
                                    )}

                                    <div className="flex flex-col gap-3">
                                      {/* Issue type + title */}
                                      <div className="flex items-start gap-2 pr-8">
                                        <span className={`shrink-0 mt-0.5 p-1 rounded-md ${ISSUE_TYPE_COLORS[task.issueType || 'TASK']}`}>
                                          <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                            {task.issueType === 'BUG' ? <><path d="M8 2l1.5 1.5M15.5 3.5L17 2M12 8a4 4 0 100 8 4 4 0 000-8z"/></> :
                                             task.issueType === 'EPIC' ? <path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"/> :
                                             task.issueType === 'STORY' ? <><path d="M4 19.5A2.5 2.5 0 016.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 014 19.5v-15A2.5 2.5 0 016.5 2z"/></> :
                                             <path d="M9 11l3 3L22 4M21 12v7a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h11"/>}
                                          </svg>
                                        </span>
                                        <h4 className="text-sm font-bold text-white/90 group-hover:text-[var(--brand)] transition-colors line-clamp-2">
                                          {task.title}
                                        </h4>
                                      </div>

                                      {/* Chips */}
                                      <div className="flex flex-wrap items-center gap-1.5">
                                        <span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider border border-white/5 ${PRIORITY_COLORS[task.priority]}`}>
                                          {task.priority === 'URGENT' && '🔥 '}{PRIORITY_LABELS[task.priority]}
                                        </span>
                                        {task.storyPoints != null && (
                                          <span className="px-2 py-0.5 rounded-full text-[9px] font-black bg-violet-500/10 text-violet-400 border border-violet-500/10">
                                            {task.storyPoints}pt
                                          </span>
                                        )}
                                        {(task.labels || []).slice(0, 2).map((tl) => (
                                          <span key={tl.label.id} className="px-2 py-0.5 rounded-full text-[9px] font-black" style={{ backgroundColor: `${tl.label.color}20`, color: tl.label.color }}>
                                            {tl.label.name}
                                          </span>
                                        ))}
                                      </div>

                                      {/* Footer */}
                                      <div className="flex items-center justify-between pt-2 border-t border-white/5">
                                        {task.dueDate ? (
                                          <div className="flex items-center gap-1">
                                            <svg className="w-3 h-3 text-[var(--brand)]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeWidth="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"/></svg>
                                            <span className={`text-[10px] font-black ${new Date(task.dueDate) < new Date() && task.status !== 'DONE' ? 'text-rose-400 animate-pulse' : 'text-white/40'}`}>
                                              {new Date(task.dueDate).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                                            </span>
                                          </div>
                                        ) : <span />}
                                        {task.assignee ? (
                                          <div className="w-6 h-6 rounded-full bg-gradient-to-tr from-[var(--brand)] to-emerald-400 flex items-center justify-center text-[9px] font-black text-white ring-2 ring-[var(--app-bg)]">
                                            {task.assignee.email.charAt(0).toUpperCase()}
                                          </div>
                                        ) : (
                                          <div className="w-6 h-6 rounded-full bg-white/8 border border-dashed border-white/20 flex items-center justify-center group-hover:border-[var(--brand)]/50 transition-colors">
                                            <svg className="w-3 h-3 text-white/25" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeWidth="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"/></svg>
                                          </div>
                                        )}
                                      </div>
                                    </div>
                                  </div>
                                )}
                              </Draggable>
                            ))}
                            {provided.placeholder}
                          </div>
                        )}
                      </Droppable>
                    </div>
                  );
                })}
              </div>
            </DragDropContext>
          </section>
        ) : (
          <section className="flex-1 overflow-auto pb-4 min-h-0 bg-white/[0.02] border border-white/5 rounded-3xl p-1">
            <table className="w-full text-left border-collapse whitespace-nowrap">
              <thead>
                <tr className="border-b border-white/10 text-[10px] font-black tracking-widest text-white/30 uppercase sticky top-0 bg-[#050817]/90 backdrop-blur z-10 hidden sm:table-row">
                  <th className="px-5 py-4 font-normal rounded-tl-3xl">Title</th>
                  <th className="px-5 py-4 font-normal">Status</th>
                  <th className="px-5 py-4 font-normal">Priority</th>
                  <th className="px-5 py-4 font-normal">Assignee</th>
                  <th className="px-5 py-4 font-normal rounded-tr-3xl">Due Date</th>
                </tr>
              </thead>
              <tbody>
                {filteredTasks.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-xs font-bold text-white/30 italic">No tasks found matching criteria</td>
                  </tr>
                )}
                {filteredTasks.map((task) => (
                  <tr key={task.id} 
                    className="border-b border-white/5 hover:bg-white/5 cursor-pointer transition-colors group flex flex-col sm:table-row py-3 sm:py-0"
                    onClick={() => setSelectedTask(task)}>
                    <td className="px-5 sm:py-4">
                      <div className="flex items-center gap-3">
                        <span className={`shrink-0 p-1 rounded-md hidden sm:block ${ISSUE_TYPE_COLORS[task.issueType || 'TASK']}`}>
                          <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            {task.issueType === 'BUG' ? <><path d="M8 2l1.5 1.5M15.5 3.5L17 2M12 8a4 4 0 100 8 4 4 0 000-8z"/></> :
                             task.issueType === 'EPIC' ? <path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"/> :
                             task.issueType === 'STORY' ? <><path d="M4 19.5A2.5 2.5 0 016.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 014 19.5v-15A2.5 2.5 0 016.5 2z"/></> :
                             <path d="M9 11l3 3L22 4M21 12v7a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h11"/>}
                          </svg>
                        </span>
                        <span className="font-bold text-white/90 text-sm group-hover:text-[var(--brand)] transition-colors truncate max-w-xs md:max-w-md">{task.title}</span>
                      </div>
                    </td>
                    <td className="px-5 py-2 sm:py-4" onClick={(e) => e.stopPropagation()}>
                      <select value={task.status} onChange={(e) => void onStatusChange(task.id, e.target.value as TaskStatus)}
                        disabled={!permissions.includes('task.edit')}
                        className="text-[9px] font-black pl-2 pr-5 py-1.5 rounded-lg bg-black/50 border border-white/10 text-white outline-none cursor-pointer appearance-none focus:border-[var(--brand)] disabled:opacity-50">
                        {(Object.keys(STATUS_LABELS) as TaskStatus[]).map((s) => <option key={s} value={s} className="bg-[#050817]">{STATUS_LABELS[s]}</option>)}
                      </select>
                    </td>
                    <td className="px-5 py-2 sm:py-4">
                      <span className={`px-2 py-1 rounded-full text-[9px] font-black uppercase tracking-wider border border-white/5 ${PRIORITY_COLORS[task.priority]}`}>
                        {PRIORITY_LABELS[task.priority]}
                      </span>
                    </td>
                    <td className="px-5 py-2 sm:py-4">
                      {task.assignee ? (
                        <div className="flex items-center gap-2">
                          <div className="w-5 h-5 rounded-full bg-gradient-to-tr from-[var(--brand)] to-emerald-400 flex flex-shrink-0 items-center justify-center text-[9px] font-black text-white">
                            {task.assignee.email.charAt(0).toUpperCase()}
                          </div>
                          <span className="text-[10px] text-white/50 hidden md:block truncate max-w-24">{task.assignee.email}</span>
                        </div>
                      ) : <span className="text-[10px] text-white/20 italic">Unassigned</span>}
                    </td>
                    <td className="px-5 py-2 sm:py-4">
                      {task.dueDate ? (
                        <div className="flex items-center gap-1.5">
                          <svg className="w-3 h-3 text-[var(--brand)]/50" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeWidth="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"/></svg>
                          <span className={`text-[11px] font-bold ${new Date(task.dueDate) < new Date() && task.status !== 'DONE' ? 'text-rose-400' : 'text-white/40'}`}>
                            {new Date(task.dueDate).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                          </span>
                        </div>
                      ) : <span className="text-white/20">-</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}
      </div>

      {/* Task Detail Drawer */}
      {selectedTask && (
        <TaskDetailDrawer
          task={selectedTask}
          projectId={selectedTask.projectId}
          permissions={permissions}
          onClose={() => setSelectedTask(null)}
          onUpdate={(updated) => {
            setTasks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
            setSelectedTask(updated);
          }}
        />
      )}

      {showMembers && selectedProjectId && (
        <ManageProjectMembersModal
          projectId={selectedProjectId}
          teamId={projects.find(p => p.id === selectedProjectId)?.teamId || projects.find(p => p.id === selectedProjectId)?.team?.id}
          onClose={() => setShowMembers(false)}
        />
      )}
    </div>
  );
}
