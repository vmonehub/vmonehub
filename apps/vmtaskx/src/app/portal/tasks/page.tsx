'use client';

import { FormEvent, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { clearAuthSession, getAuthHeaders } from '@/lib/auth';

type TaskStatus = 'TODO' | 'IN_PROGRESS' | 'DONE';
type TaskPriority = 'LOW' | 'MEDIUM' | 'HIGH';

type ProjectRow = {
  id: string;
  name: string;
  team?: {
    id: string;
    name: string;
  } | null;
};

type TaskRow = {
  id: string;
  title: string;
  description?: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  dueDate?: string | null;
  project?: {
    id: string;
    name: string;
  } | null;
  assignee?: {
    id: string;
    email: string;
  } | null;
};

const STATUS_COLUMNS: Array<{ key: TaskStatus; label: string; className: string }> = [
  { key: 'TODO', label: 'To Do', className: 'todo' },
  { key: 'IN_PROGRESS', label: 'In Progress', className: 'in-progress' },
  { key: 'DONE', label: 'Done', className: 'done' },
];

export default function TaskBoardPage() {
  const router = useRouter();
  const API_URL = process.env.NEXT_PUBLIC_API_URL || '/api';

  const [projects, setProjects] = useState<ProjectRow[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState('');
  const [tasks, setTasks] = useState<TaskRow[]>([]);
  const [loadingProjects, setLoadingProjects] = useState(false);
  const [loadingTasks, setLoadingTasks] = useState(false);
  const [loadingCreate, setLoadingCreate] = useState(false);
  const [error, setError] = useState('');

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<TaskPriority>('MEDIUM');
  const [status, setStatus] = useState<TaskStatus>('TODO');
  const [dueDate, setDueDate] = useState('');
  const [assigneeId, setAssigneeId] = useState('');

  const requestJson = async <T,>(path: string, init?: RequestInit): Promise<T> => {
    const response = await fetch(`${API_URL}${path}`, {
      ...init,
      headers: {
        ...getAuthHeaders(),
        ...(init?.headers || {}),
      },
    });

    if (response.status === 401) {
      clearAuthSession();
      router.replace('/auth/login');
      throw new Error('Your session has expired. Please login again.');
    }

    if (!response.ok) {
      const raw = await response.text();
      try {
        const parsed = JSON.parse(raw);
        const message = Array.isArray(parsed?.message)
          ? parsed.message.join(', ')
          : String(parsed?.message || 'Request failed');
        throw new Error(message);
      } catch {
        throw new Error(raw || 'Request failed');
      }
    }

    return (await response.json()) as T;
  };

  const loadProjects = async () => {
    setLoadingProjects(true);
    setError('');
    try {
      const payload = await requestJson<{ data?: ProjectRow[] }>('/projects?page=1&limit=100');
      const rows = Array.isArray(payload?.data) ? payload.data : [];
      setProjects(rows);

      const nextProjectId = rows[0]?.id || '';
      setSelectedProjectId((current) => current || nextProjectId);
      if (!rows.length) {
        setTasks([]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load projects');
    } finally {
      setLoadingProjects(false);
    }
  };

  const loadTasks = async (projectId?: string) => {
    setLoadingTasks(true);
    setError('');
    try {
      const query = new URLSearchParams({ page: '1', limit: '200' });
      const normalizedProjectId = String(projectId || '').trim();
      if (normalizedProjectId) {
        query.set('project_id', normalizedProjectId);
      }

      const payload = await requestJson<{ data?: TaskRow[] }>(`/tasks?${query.toString()}`);
      setTasks(Array.isArray(payload?.data) ? payload.data : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load tasks');
    } finally {
      setLoadingTasks(false);
    }
  };

  useEffect(() => {
    void loadProjects();
  }, []);

  useEffect(() => {
    void loadTasks(selectedProjectId || undefined);
  }, [selectedProjectId]);

  const groupedTasks = useMemo(() => {
    const grouped: Record<TaskStatus, TaskRow[]> = {
      TODO: [],
      IN_PROGRESS: [],
      DONE: [],
    };

    for (const task of tasks) {
      const statusKey = task.status;
      if (!grouped[statusKey]) continue;
      grouped[statusKey].push(task);
    }

    return grouped;
  }, [tasks]);

  const onCreateTask = async (event: FormEvent) => {
    event.preventDefault();

    const normalizedProjectId = String(selectedProjectId || '').trim();
    if (!normalizedProjectId) {
      setError('Select a project before creating tasks.');
      return;
    }

    const normalizedTitle = title.trim();
    if (!normalizedTitle) {
      setError('Task title is required.');
      return;
    }

    setLoadingCreate(true);
    setError('');

    try {
      const body: Record<string, unknown> = {
        projectId: normalizedProjectId,
        title: normalizedTitle,
        status,
        priority,
      };

      const normalizedDescription = description.trim();
      if (normalizedDescription) {
        body.description = normalizedDescription;
      }

      const normalizedAssignee = assigneeId.trim();
      if (normalizedAssignee) {
        body.assigneeId = normalizedAssignee;
      }

      if (dueDate) {
        body.dueDate = new Date(`${dueDate}T00:00:00.000Z`).toISOString();
      }

      await requestJson('/tasks', {
        method: 'POST',
        body: JSON.stringify(body),
      });

      setTitle('');
      setDescription('');
      setPriority('MEDIUM');
      setStatus('TODO');
      setDueDate('');
      setAssigneeId('');

      await loadTasks(normalizedProjectId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create task');
    } finally {
      setLoadingCreate(false);
    }
  };

  const onStatusChange = async (taskId: string, nextStatus: TaskStatus) => {
    try {
      await requestJson(`/tasks/${taskId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });

      setTasks((current) =>
        current.map((task) =>
          task.id === taskId
            ? {
                ...task,
                status: nextStatus,
              }
            : task,
        ),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update task status');
    }
  };

  return (
    <>
      <section className="panel">
        <h3>Workspace</h3>
        <div className="filters">
          <div className="field">
            <label htmlFor="project-select">Project</label>
            <select
              id="project-select"
              value={selectedProjectId}
              onChange={(event) => setSelectedProjectId(event.target.value)}
              disabled={loadingProjects}
            >
              <option value="">All accessible projects</option>
              {projects.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.name}
                  {project.team?.name ? ` (${project.team.name})` : ''}
                </option>
              ))}
            </select>
          </div>

          <button
            className="btn btn-ghost"
            type="button"
            onClick={() => {
              void loadProjects();
              void loadTasks(selectedProjectId || undefined);
            }}
          >
            Refresh
          </button>
        </div>
      </section>

      <section className="panel">
        <h3>Create Task</h3>
        <form className="form-grid" onSubmit={onCreateTask}>
          <div className="field">
            <label htmlFor="title">Title</label>
            <input
              id="title"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              maxLength={160}
              placeholder="Task title"
              required
            />
          </div>

          <div className="field">
            <label htmlFor="description">Description</label>
            <textarea
              id="description"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              maxLength={2000}
              placeholder="Optional task description"
            />
          </div>

          <div className="filters">
            <div className="field">
              <label htmlFor="priority">Priority</label>
              <select
                id="priority"
                value={priority}
                onChange={(event) => setPriority(event.target.value as TaskPriority)}
              >
                <option value="LOW">Low</option>
                <option value="MEDIUM">Medium</option>
                <option value="HIGH">High</option>
              </select>
            </div>

            <div className="field">
              <label htmlFor="status">Status</label>
              <select
                id="status"
                value={status}
                onChange={(event) => setStatus(event.target.value as TaskStatus)}
              >
                <option value="TODO">To Do</option>
                <option value="IN_PROGRESS">In Progress</option>
                <option value="DONE">Done</option>
              </select>
            </div>
          </div>

          <div className="filters">
            <div className="field">
              <label htmlFor="dueDate">Due date</label>
              <input
                id="dueDate"
                type="date"
                value={dueDate}
                onChange={(event) => setDueDate(event.target.value)}
              />
            </div>

            <div className="field">
              <label htmlFor="assigneeId">Assignee user id (optional)</label>
              <input
                id="assigneeId"
                value={assigneeId}
                onChange={(event) => setAssigneeId(event.target.value)}
                placeholder="UUID"
              />
            </div>
          </div>

          <button className="btn btn-primary" disabled={loadingCreate} type="submit">
            {loadingCreate ? 'Creating task...' : 'Create Task'}
          </button>
        </form>
      </section>

      <section className="panel">
        <h3>Task Board</h3>
        {error ? <p className="error-text">{error}</p> : null}
        {loadingTasks ? <p className="empty">Loading tasks...</p> : null}

        {!loadingTasks ? (
          <div className="board">
            {STATUS_COLUMNS.map((column) => (
              <article key={column.key} className={`board-col ${column.className}`}>
                <h4>
                  {column.label} ({groupedTasks[column.key].length})
                </h4>

                {groupedTasks[column.key].length === 0 ? (
                  <p className="empty">No tasks</p>
                ) : (
                  groupedTasks[column.key].map((task) => (
                    <div className="task-card" key={task.id}>
                      <strong>{task.title}</strong>
                      {task.description ? <p className="empty">{task.description}</p> : null}

                      <div className="task-meta">
                        <span>Priority: {task.priority}</span>
                        <span>{task.project?.name || 'Project'}</span>
                      </div>

                      <div className="task-meta">
                        <span>{task.assignee?.email || 'Unassigned'}</span>
                        <span>
                          {task.dueDate
                            ? `Due ${new Date(task.dueDate).toLocaleDateString()}`
                            : 'No due date'}
                        </span>
                      </div>

                      <div className="task-actions">
                        <select
                          value={task.status}
                          onChange={(event) =>
                            void onStatusChange(task.id, event.target.value as TaskStatus)
                          }
                        >
                          <option value="TODO">To Do</option>
                          <option value="IN_PROGRESS">In Progress</option>
                          <option value="DONE">Done</option>
                        </select>
                      </div>
                    </div>
                  ))
                )}
              </article>
            ))}
          </div>
        ) : null}
      </section>
    </>
  );
}
