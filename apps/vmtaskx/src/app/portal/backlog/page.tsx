'use client';

import { useEffect, useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { clearAuthSession, getAuthHeaders } from '@/lib/auth';
import { DragDropContext, Droppable, Draggable, DropResult } from '@hello-pangea/dnd';
import { Sprint, Task, ISSUE_TYPE_ICONS, PRIORITY_COLORS } from '@/lib/types';
import dynamic from 'next/dynamic';
import { X, Plus, Zap, Target, Loader2 } from 'lucide-react';

const TaskDetailDrawer = dynamic(() => import('@/components/task/TaskDetailDrawer'), { ssr: false });

type ProjectRow = { id: string; name: string };

export default function BacklogPage() {
  const router = useRouter();
  const API_URL = process.env.NEXT_PUBLIC_API_URL || '/api';

  const [projects, setProjects] = useState<ProjectRow[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState('');
  const [sprints, setSprints] = useState<Sprint[]>([]);
  const [sprintTasks, setSprintTasks] = useState<Record<string, Task[]>>({});
  const [backlogTasks, setBacklogTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Selection
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);

  // New Sprint Modal State
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newSprintName, setNewSprintName] = useState('');
  const [isCreatingSprint, setIsCreatingSprint] = useState(false);
  const sprintInputRef = useRef<HTMLInputElement>(null);

  const requestJson = async <T,>(path: string, init?: RequestInit): Promise<T> => {
    const response = await fetch(`${API_URL}${path}`, {
      ...init,
      headers: { ...getAuthHeaders(), 'Content-Type': 'application/json', ...(init?.headers || {}) },
    });
    if (response.status === 401) { clearAuthSession(); router.replace('/auth/login'); throw new Error('Session expired'); }
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.message || 'Request failed');
    }
    return response.status !== 204 ? response.json() as Promise<T> : null as T;
  };

  const loadProjects = async () => {
    try {
      const payload = await requestJson<{ data?: ProjectRow[] }>('/projects?page=1&limit=100');
      const rows = Array.isArray(payload?.data) ? payload.data : [];
      setProjects(rows);
      if (rows.length > 0) setSelectedProjectId(rows[0].id);
    } catch { } 
  };

  const loadPlanningData = async (projectId: string) => {
    if (!projectId) return;
    setLoading(true);
    try {
      // Fetch Sprints
      const sprintsData = await requestJson<Sprint[]>(`/projects/${projectId}/sprints`);
      setSprints(Array.isArray(sprintsData) ? sprintsData : []);
      
      // Fetch Backlog
      const backlogData = await requestJson<Task[]>(`/projects/${projectId}/sprints/backlog`);
      setBacklogTasks(Array.isArray(backlogData) ? backlogData : []);

      // Fetch Tasks per sprint
      const tasksPerSprint: Record<string, Task[]> = {};
      await Promise.all(
        (Array.isArray(sprintsData) ? sprintsData : []).map(async (sprint) => {
          const tasks = await requestJson<Task[]>(`/projects/${projectId}/sprints/${sprint.id}/tasks`);
          tasksPerSprint[sprint.id] = Array.isArray(tasks) ? tasks : [];
        })
      );
      setSprintTasks(tasksPerSprint);
    } catch { } finally { setLoading(false); }
  };

  useEffect(() => { void loadProjects(); }, []);
  useEffect(() => { if (selectedProjectId) void loadPlanningData(selectedProjectId); }, [selectedProjectId]);

  const startSprint = async (sprintId: string) => {
    if (!confirm('Start this sprint? Only one can be active at a time.')) return;
    try {
      await requestJson(`/projects/${selectedProjectId}/sprints/${sprintId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'ACTIVE' })
      });
      void loadPlanningData(selectedProjectId);
    } catch (e: any) { alert(e.message); }
  };

  const completeSprint = async (sprintId: string) => {
    if (!confirm('Complete this sprint? Unfinished tasks will remain assigned to it unless you move them.')) return;
    try {
      await requestJson(`/projects/${selectedProjectId}/sprints/${sprintId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'COMPLETED' })
      });
      void loadPlanningData(selectedProjectId);
    } catch (e: any) { alert(e.message); }
  };

  const handleCreateSprint = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!selectedProjectId) { alert('Please select a project first.'); return; }
    if (!newSprintName.trim()) return;

    setIsCreatingSprint(true);
    try {
      await requestJson(`/projects/${selectedProjectId}/sprints`, {
        method: 'POST',
        body: JSON.stringify({ name: newSprintName.trim() })
      });
      setNewSprintName('');
      setShowCreateModal(false);
      void loadPlanningData(selectedProjectId);
    } catch (e: any) { 
      console.error('Sprint creation failed:', e);
      alert(`Failed to create sprint: ${e.message}`); 
    } finally {
      setIsCreatingSprint(false);
    }
  };

  const onDragEnd = async (result: DropResult) => {
    const { destination, source, draggableId } = result;
    if (!destination) return;
    if (destination.droppableId === source.droppableId && destination.index === source.index) return;

    const sourceIsBacklog = source.droppableId === 'backlog';
    const destIsBacklog = destination.droppableId === 'backlog';

    // 1. Find Task
    let taskToMove: Task | undefined;
    if (sourceIsBacklog) taskToMove = backlogTasks[source.index];
    else taskToMove = sprintTasks[source.droppableId]?.[source.index];

    if (!taskToMove) return;

    // 2. Optimistic Update
    if (sourceIsBacklog) {
      setBacklogTasks(prev => { const n = [...prev]; n.splice(source.index, 1); return n; });
    } else {
      setSprintTasks(prev => {
        const list = [...(prev[source.droppableId] || [])];
        list.splice(source.index, 1);
        return { ...prev, [source.droppableId]: list };
      });
    }

    if (destIsBacklog) {
      setBacklogTasks(prev => { const n = [...prev]; n.splice(destination.index, 0, taskToMove!); return n; });
    } else {
      setSprintTasks(prev => {
        const list = [...(prev[destination.droppableId] || [])];
        list.splice(destination.index, 0, taskToMove!);
        return { ...prev, [destination.droppableId]: list };
      });
    }

    // 3. API
    const newSprintId = destIsBacklog ? null : destination.droppableId;
    try {
      await requestJson(`/tasks/${draggableId}`, {
        method: 'PATCH',
        body: JSON.stringify({ sprintId: newSprintId })
      });
    } catch {
      void loadPlanningData(selectedProjectId);
    }
  };

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Header */}
      <header className="flex-none p-6 border-b border-white/5 bg-white/[0.01] flex items-center justify-between">
        <h1 className="text-xl font-bold">Backlog & Sprints</h1>
        <div className="flex gap-4">
          <select value={selectedProjectId} onChange={(e) => setSelectedProjectId(e.target.value)}
            className="bg-white/5 border border-white/10 rounded-xl px-4 py-2 text-sm font-bold w-48 appearance-none focus:outline-none focus:ring-2 focus:ring-[var(--brand)]">
            {projects.map(p => <option key={p.id} value={p.id} className="bg-black text-white">{p.name}</option>)}
          </select>
          <button onClick={() => { setShowCreateModal(true); setTimeout(() => sprintInputRef.current?.focus(), 100); }} 
            className="bg-[var(--brand)] text-white px-5 py-2 rounded-xl text-sm font-bold shadow-lg shadow-[var(--brand)]/20 hover:scale-105 active:scale-95 transition-transform flex items-center gap-2">
            <Plus size={16} />
            + Create Sprint
          </button>
        </div>
      </header>

      {/* Main Container */}
      <div className="flex-1 overflow-y-auto p-6 space-y-8 custom-scrollbar">
        {loading ? (
          <div className="text-center py-20 opacity-50 font-bold uppercase tracking-widest text-xs">Loading Planning Data...</div>
        ) : (
          <DragDropContext onDragEnd={onDragEnd}>
            {/* Sprints */}
            {sprints.map(s => (
              <Droppable key={s.id} droppableId={s.id}>
                {(provided) => (
                  <div ref={provided.innerRef} {...provided.droppableProps} className="bg-[#050817] border border-white/10 rounded-3xl p-4 md:p-6 shadow-2xl">
                    <div className="flex items-center justify-between mb-4 border-b border-white/5 pb-4">
                      <div className="flex items-center gap-3">
                        <h2 className="text-lg font-black">{s.name}</h2>
                        <span className={`text-[10px] uppercase font-black tracking-widest px-2 py-0.5 rounded-full ${s.status === 'ACTIVE' ? 'bg-[var(--brand)]/10 text-[var(--brand)] border border-[var(--brand)]/30' : s.status === 'COMPLETED' ? 'bg-slate-500/10 text-slate-400' : 'bg-white/5 text-white/40'}`}>
                          {s.status}
                        </span>
                      </div>
                      {s.status === 'PLANNING' && (
                        <button onClick={() => startSprint(s.id)} className="text-xs font-bold text-white bg-white/10 hover:bg-[var(--brand)] px-4 py-1.5 rounded-full transition-all">Start Sprint</button>
                      )}
                      {s.status === 'ACTIVE' && (
                        <button onClick={() => completeSprint(s.id)} className="text-xs font-bold text-white bg-rose-500/80 hover:bg-rose-500 px-4 py-1.5 rounded-full transition-all">Complete Sprint</button>
                      )}
                    </div>
                    
                    <div className={`min-h-[50px] flex flex-col gap-2`}>
                      {(sprintTasks[s.id] || []).length === 0 && <p className="text-xs text-white/20 italic p-4 text-center border-2 border-dashed border-white/5 rounded-xl">Plan a sprint by dragging issues here.</p>}
                      {(sprintTasks[s.id] || []).map((t, idx) => (
                        <Draggable key={t.id} draggableId={t.id} index={idx}>
                          {(provided) => (
                             <div ref={provided.innerRef} {...provided.draggableProps} {...provided.dragHandleProps} onClick={() => setSelectedTask(t)}
                                className="group flex items-center justify-between p-3 rounded-xl bg-white/[0.02] border border-white/5 hover:border-white/20 cursor-grab active:cursor-grabbing hover:bg-white/[0.05] transition-all">
                                <div className="flex items-center gap-3">
                                  <span className={`w-5 h-5 flex items-center justify-center rounded-md border border-white/10 ${t.issueType === 'STORY' ? 'bg-emerald-500/20 text-emerald-400' : t.issueType === 'BUG' ? 'bg-rose-500/20 text-rose-400' : 'bg-blue-500/20 text-blue-400'}`}>
                                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-3 h-3"><path d="M12 2L2 22h20L12 2z"/></svg>
                                  </span>
                                  <span className="text-xs font-bold text-white/50 w-16">{t.id.slice(0, 8)}</span>
                                  <span className="text-sm font-bold">{t.title}</span>
                                </div>
                                <div className="flex items-center gap-2">
                                  <span className={`w-2 h-2 rounded-full ${PRIORITY_COLORS[t.priority] || 'bg-slate-400'}`} />
                                  <div className="w-6 h-6 rounded-full bg-gradient-to-tr from-[#0d9f7f] to-emerald-400 flex items-center justify-center text-[8px] font-black">{t.assignee?.email?.[0].toUpperCase() || '?'}</div>
                                </div>
                             </div>
                          )}
                        </Draggable>
                      ))}
                      {provided.placeholder}
                    </div>
                  </div>
                )}
              </Droppable>
            ))}

            {/* Backlog */}
            <Droppable droppableId="backlog">
              {(provided) => (
                <div ref={provided.innerRef} {...provided.droppableProps} className="bg-black/20 border border-white/5 rounded-3xl p-4 md:p-6 pb-20">
                  <div className="flex items-center justify-between mb-4 border-b border-white/5 pb-4">
                    <h2 className="text-lg font-black text-white/60">Backlog <span className="text-sm text-white/30 ml-2">({backlogTasks.length})</span></h2>
                  </div>
                  
                  <div className={`min-h-[100px] flex flex-col gap-2`}>
                    {backlogTasks.length === 0 && sprints.length > 0 && <p className="text-xs text-white/20 italic p-4 text-center">Your backlog is empty.</p>}
                    {backlogTasks.map((t, idx) => (
                      <Draggable key={t.id} draggableId={t.id} index={idx}>
                        {(provided) => (
                           <div ref={provided.innerRef} {...provided.draggableProps} {...provided.dragHandleProps} onClick={() => setSelectedTask(t)}
                              className="group flex items-center justify-between p-3 rounded-xl bg-white/[0.01] border border-white/5 hover:border-white/20 cursor-grab active:cursor-grabbing transition-all">
                              <div className="flex items-center gap-3">
                                <span className={`w-5 h-5 flex items-center justify-center rounded-md border border-white/10 ${t.issueType === 'STORY' ? 'bg-emerald-500/20 text-emerald-400' : t.issueType === 'BUG' ? 'bg-rose-500/20 text-rose-400' : 'bg-blue-500/20 text-blue-400'}`}>
                                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-3 h-3"><path d="M12 2L2 22h20L12 2z"/></svg>
                                </span>
                                <span className="text-xs font-bold text-white/50 w-16">{t.id.slice(0, 8)}</span>
                                <span className="text-sm font-bold text-white/80">{t.title}</span>
                              </div>
                              <div className="flex items-center gap-2">
                                <span className={`w-2 h-2 rounded-full ${PRIORITY_COLORS[t.priority] || 'bg-slate-400'}`} />
                                <div className="w-6 h-6 rounded-full bg-gradient-to-tr from-[#0d9f7f] to-emerald-400 flex items-center justify-center text-[8px] font-black opacity-50">{t.assignee?.email?.[0].toUpperCase() || '?'}</div>
                              </div>
                           </div>
                        )}
                      </Draggable>
                    ))}
                    {provided.placeholder}
                  </div>
                </div>
              )}
            </Droppable>
          </DragDropContext>
        )}
      </div>
      
      {/* Create Sprint Modal */}
      {showCreateModal && (
        <>
          <div className="fixed inset-0 z-[60] bg-[#020a09]/70 backdrop-blur-md" onClick={() => setShowCreateModal(false)} />
          <div className="fixed inset-0 z-[70] flex items-center justify-center p-6 sm:p-12 pointer-events-none">
            <div className="w-full max-w-xl bg-[#0b1411] border border-white/10 rounded-[3rem] p-10 md:p-16 shadow-[0_40px_160px_rgba(0,0,0,0.9)] pointer-events-auto animate-in zoom-in-95 duration-300">
              <div className="flex items-start justify-between mb-8">
                <div>
                  <p className="text-[10px] font-black uppercase tracking-[0.4em] text-[var(--brand)] mb-2">Phase Planning</p>
                  <h2 className="text-3xl font-bold text-white tracking-tighter">Initiate Sprint</h2>
                </div>
                <button onClick={() => setShowCreateModal(false)} className="w-10 h-10 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center hover:bg-rose-500 transition-all group">
                  <X size={16} className="text-white/40 group-hover:text-white" />
                </button>
              </div>

              <form onSubmit={handleCreateSprint} className="space-y-6">
                <div className="space-y-3">
                  <label className="text-[10px] font-black uppercase tracking-[0.3em] text-white/30 px-1">Sprint Designation</label>
                  <div className="relative group">
                    <input
                      ref={sprintInputRef}
                      value={newSprintName}
                      onChange={(e) => setNewSprintName(e.target.value)}
                      placeholder="e.g. Sprint Gamma, Phase 4 Overhaul"
                      required
                      className="w-full px-8 py-5 rounded-[2rem] bg-white/[0.03] border border-white/10 text-white outline-none focus:border-[var(--brand)] transition-all font-bold placeholder:text-white/10"
                    />
                    <div className="absolute right-6 top-1/2 -translate-y-1/2 opacity-20">
                      <Zap size={18} className="text-[var(--brand)]" />
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-4 bg-[var(--brand)]/5 p-6 rounded-[2rem] border border-[var(--brand)]/10">
                  <div className="w-10 h-10 rounded-2xl bg-[var(--brand)]/10 flex items-center justify-center text-[var(--brand)] border border-[var(--brand)]/20 shadow-inner shrink-0">
                    <Target size={18} />
                  </div>
                  <p className="text-xs text-white/40 font-medium leading-relaxed">
                    A new sprint will be initialized in <span className="text-[var(--brand)] font-bold">PLANNING</span> status. Drag backlog items to begin mobilization.
                  </p>
                </div>

                <button
                  type="submit"
                  disabled={isCreatingSprint || !newSprintName.trim()}
                  className="w-full h-20 bg-[var(--brand)] text-white text-[11px] font-black uppercase tracking-[0.3em] rounded-[2.5rem] hover:scale-105 active:scale-95 transition-all shadow-[0_30px_60px_rgba(13,159,127,0.3)] flex items-center justify-center gap-3 disabled:opacity-50 disabled:scale-100"
                >
                  {isCreatingSprint ? (
                    <Loader2 size={18} className="animate-spin" />
                  ) : (
                    <Zap size={18} className="fill-white" />
                  )}
                  {isCreatingSprint ? 'Synchronizing Intelligence...' : 'Generate Sprint'}
                </button>
              </form>
            </div>
          </div>
        </>
      )}

      {/* Detail Drawer */}
      {selectedTask && (
        <TaskDetailDrawer
          task={selectedTask}
          projectId={selectedProjectId}
          onClose={() => setSelectedTask(null)}
          onUpdate={(updated) => { void loadPlanningData(selectedProjectId); }}
        />
      )}
    </div>
  );
}
