'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  clearAuthSession,
  getAuthHeaders,
  readAuthToken,
  readAuthUser,
} from '@/lib/auth';
import type {
  Task,
  Project,
  TaskComment,
  TaskActivity,
  TaskListResponse,
  ProjectListResponse,
  CommentListResponse,
  ActivityListResponse,
  CreateTaskDto,
  UpdateTaskDto,
  ListTasksQuery,
  CreateCommentDto,
  Team,
  TeamListResponse,
  User,
  Subtask,
  Attachment,
  TimeEntry,
  CreateSubtaskDto,
  UpdateSubtaskDto,
  CreateAttachmentDto,
  CreateTimeEntryDto,
  UpdateTimeEntryDto,
  TimeReport,
  ProjectMember,
} from '@/lib/types';

const API_URL = process.env.NEXT_PUBLIC_API_URL || '/api';

function isBrowser() {
  return typeof window !== 'undefined';
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: {
      ...getAuthHeaders(),
      ...(init?.headers || {}),
    },
  });

  if (response.status === 401) {
    clearAuthSession();
    if (isBrowser()) {
      window.location.href = '/auth/login';
    }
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
}

export function useAuth() {
  const [isLoading, setIsLoading] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  useEffect(() => {
    const token = readAuthToken();
    setIsAuthenticated(!!token);
    setIsLoading(false);
  }, []);

  const logout = useCallback(() => {
    clearAuthSession();
    if (isBrowser()) {
      window.location.href = '/auth/login';
    }
  }, []);

  return { isLoading, isAuthenticated, logout };
}

export function useProjects() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadProjects = useCallback(async (query?: { page?: number; limit?: number }) => {
    setIsLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (query?.page) params.set('page', String(query.page));
      if (query?.limit) params.set('limit', String(query.limit));
      
      const response = await requestJson<ProjectListResponse>(
        `/projects?${params.toString()}`
      );
      setProjects(response.data);
      return response;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to load projects';
      setError(message);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const createProject = useCallback(async (data: { name: string; description?: string; teamId: string }) => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await requestJson<Project>('/projects', {
        method: 'POST',
        body: JSON.stringify(data),
      });
      setProjects((prev) => [response, ...prev]);
      return response;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to create project';
      setError(message);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const updateProject = useCallback(async (id: string, data: { name?: string; description?: string }) => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await requestJson<Project>(`/projects/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(data),
      });
      setProjects((prev) => prev.map((p) => (p.id === id ? response : p)));
      return response;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to update project';
      setError(message);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, []);

  return {
    projects,
    isLoading,
    error,
    loadProjects,
    createProject,
    updateProject,
  };
}

export function useTeams() {
  const [teams, setTeams] = useState<Team[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadTeams = useCallback(async (query?: { page?: number; limit?: number }) => {
    setIsLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (query?.page) params.set('page', String(query.page));
      if (query?.limit) params.set('limit', String(query.limit));

      const response = await requestJson<TeamListResponse>(
        `/teams?${params.toString()}`
      );
      setTeams(response.data);
      return response;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to load teams';
      setError(message);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, []);

  return { teams, isLoading, error, loadTeams };
}

export function useProjectTasks(projectId?: string) {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadTasks = useCallback(async (query?: ListTasksQuery) => {
    setIsLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (query?.page) params.set('page', String(query.page));
      if (query?.limit) params.set('limit', String(query.limit || 100));
      if (projectId) params.set('project_id', projectId);
      if (query?.assigneeId) params.set('assigneeId', query.assigneeId);
      if (query?.status) params.set('status', query.status);
      if (query?.priority) params.set('priority', query.priority);
      if (query?.search) params.set('search', query.search);

      const response = await requestJson<TaskListResponse>(
        `/tasks?${params.toString()}`
      );
      setTasks(response.data);
      return response;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to load tasks';
      setError(message);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, [projectId]);

  const createTask = useCallback(async (data: CreateTaskDto) => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await requestJson<Task>('/tasks', {
        method: 'POST',
        body: JSON.stringify(data),
      });
      setTasks((prev) => [response, ...prev]);
      return response;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to create task';
      setError(message);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const updateTask = useCallback(async (taskId: string, data: UpdateTaskDto) => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await requestJson<Task>(`/tasks/${taskId}`, {
        method: 'PATCH',
        body: JSON.stringify(data),
      });
      setTasks((prev) => prev.map((t) => (t.id === taskId ? response : t)));
      return response;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to update task';
      setError(message);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const deleteTask = useCallback(async (taskId: string) => {
    setIsLoading(true);
    setError(null);
    try {
      await requestJson(`/tasks/${taskId}`, { method: 'DELETE' });
      setTasks((prev) => prev.filter((t) => t.id !== taskId));
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to delete task';
      setError(message);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, []);

  return {
    tasks,
    isLoading,
    error,
    loadTasks,
    createTask,
    updateTask,
    deleteTask,
  };
}

export function useTaskComments(taskId: string) {
  const [comments, setComments] = useState<TaskComment[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadComments = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await requestJson<CommentListResponse>(
        `/tasks/${taskId}/comments?limit=100`
      );
      setComments(response.data);
      return response;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to load comments';
      setError(message);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, [taskId]);

  const addComment = useCallback(async (data: CreateCommentDto) => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await requestJson<TaskComment>(`/tasks/${taskId}/comments`, {
        method: 'POST',
        body: JSON.stringify(data),
      });
      setComments((prev) => [response, ...prev]);
      return response;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to add comment';
      setError(message);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, [taskId]);

  const deleteComment = useCallback(async (commentId: string) => {
    setIsLoading(true);
    setError(null);
    try {
      await requestJson(`/tasks/${taskId}/comments/${commentId}`, {
        method: 'DELETE',
      });
      setComments((prev) => prev.filter((c) => c.id !== commentId));
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to delete comment';
      setError(message);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, [taskId]);

  return {
    comments,
    isLoading,
    error,
    loadComments,
    addComment,
    deleteComment,
  };
}

export function useTaskActivity(taskId: string) {
  const [activities, setActivities] = useState<TaskActivity[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadActivities = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await requestJson<ActivityListResponse>(
        `/tasks/${taskId}/activity?limit=50`
      );
      setActivities(response.data);
      return response;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to load activity';
      setError(message);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, [taskId]);

  return {
    activities,
    isLoading,
    error,
    loadActivities,
  };
}



export function useTaskDependencies(taskId: string) {
  const [dependencies, setDependencies] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadDependencies = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await requestJson<any[]>(`/tasks/${taskId}/dependencies`);
      setDependencies(response || []);
      return response;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to load dependencies';
      setError(message);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, [taskId]);

  const createDependency = useCallback(async (dependentTaskId: string, type: string = 'BLOCKS') => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await requestJson(`/tasks/${taskId}/dependencies`, {
        method: 'POST',
        body: JSON.stringify({ dependentTaskId, type }),
      });
      await loadDependencies();
      return response;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to create dependency';
      setError(message);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, [taskId, loadDependencies]);

  const removeDependency = useCallback(async (dependencyId: string) => {
    setIsLoading(true);
    setError(null);
    try {
      await requestJson(`/tasks/${taskId}/dependencies/${dependencyId}`, {
        method: 'DELETE',
      });
      await loadDependencies();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to remove dependency';
      setError(message);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, [taskId, loadDependencies]);

  return {
    dependencies,
    isLoading,
    error,
    loadDependencies,
    createDependency,
    removeDependency,
  };
}

export function useCustomFields(projectId: string) {
  const [customFields, setCustomFields] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadCustomFields = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await requestJson<any[]>(`/projects/${projectId}/custom-fields`);
      setCustomFields(response || []);
      return response;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to load custom fields';
      setError(message);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, [projectId]);

  const createCustomField = useCallback(async (data: {
    name: string;
    fieldType: string;
    options?: string[];
    required?: boolean;
  }) => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await requestJson(`/projects/${projectId}/custom-fields`, {
        method: 'POST',
        body: JSON.stringify(data),
      });
      await loadCustomFields();
      return response;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to create custom field';
      setError(message);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, [projectId, loadCustomFields]);

  const updateCustomField = useCallback(async (fieldId: string, data: {
    name?: string;
    fieldType?: string;
    options?: string[];
    required?: boolean;
  }) => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await requestJson(`/projects/${projectId}/custom-fields/${fieldId}`, {
        method: 'PATCH',
        body: JSON.stringify(data),
      });
      await loadCustomFields();
      return response;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to update custom field';
      setError(message);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, [projectId, loadCustomFields]);

  const deleteCustomField = useCallback(async (fieldId: string) => {
    setIsLoading(true);
    setError(null);
    try {
      await requestJson(`/projects/${projectId}/custom-fields/${fieldId}`, {
        method: 'DELETE',
      });
      await loadCustomFields();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to delete custom field';
      setError(message);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, [projectId, loadCustomFields]);

  return {
    customFields,
    isLoading,
    error,
    loadCustomFields,
    createCustomField,
    updateCustomField,
    deleteCustomField,
  };
}

export function useProjectTemplates() {
  const [templates, setTemplates] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadTemplates = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await requestJson<any[]>('/projects/templates');
      setTemplates(response || []);
      return response;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to load templates';
      setError(message);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const createTemplate = useCallback(async (data: {
    name: string;
    description?: string;
    tasks: any[];
    settings?: any;
  }) => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await requestJson('/projects/templates', {
        method: 'POST',
        body: JSON.stringify(data),
      });
      await loadTemplates();
      return response;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to create template';
      setError(message);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, [loadTemplates]);

  const applyTemplate = useCallback(async (projectId: string, templateId: string) => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await requestJson(`/projects/${projectId}/apply-template/${templateId}`, {
        method: 'POST',
      });
      return response;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to apply template';
      setError(message);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, []);

  return {
    templates,
    isLoading,
    error,
    loadTemplates,
    createTemplate,
    applyTemplate,
  };
}

export function useUsers() {
  const [users, setUsers] = useState<User[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadUsers = useCallback(async (projectId?: string) => {
    setIsLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (projectId) params.set('projectId', projectId);
      
      const user = readAuthUser();
      const tenantId = user?.tenantId;
      
      const endpoint = tenantId ? `/tenants/${tenantId}/users` : '/users';
      const response = await requestJson<{ data: User[] }>(
        `${endpoint}?${params.toString()}`
      );
      setUsers(response.data || (response as unknown as User[]));
      return response;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to load users';
      setError(message);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, []);

  return {
    users,
    isLoading,
    error,
    loadUsers,
  };
}

export function useSubtasks(taskId: string) {
  const [subtasks, setSubtasks] = useState<Subtask[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadSubtasks = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await requestJson<{ data: Subtask[] }>(
        `/tasks/${taskId}/subtasks`
      );
      setSubtasks(response.data || response);
      return response;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to load subtasks';
      setError(message);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, [taskId]);

  const createSubtask = useCallback(async (data: CreateSubtaskDto) => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await requestJson<Subtask>(`/tasks/${taskId}/subtasks`, {
        method: 'POST',
        body: JSON.stringify(data),
      });
      setSubtasks((prev) => [...prev, response]);
      return response;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to create subtask';
      setError(message);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, [taskId]);

  const updateSubtask = useCallback(async (subtaskId: string, data: UpdateSubtaskDto) => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await requestJson<Subtask>(`/tasks/${taskId}/subtasks/${subtaskId}`, {
        method: 'PATCH',
        body: JSON.stringify(data),
      });
      setSubtasks((prev) => prev.map((s) => (s.id === subtaskId ? response : s)));
      return response;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to update subtask';
      setError(message);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, [taskId]);

  const deleteSubtask = useCallback(async (subtaskId: string) => {
    setIsLoading(true);
    setError(null);
    try {
      await requestJson(`/tasks/${taskId}/subtasks/${subtaskId}`, {
        method: 'DELETE',
      });
      setSubtasks((prev) => prev.filter((s) => s.id !== subtaskId));
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to delete subtask';
      setError(message);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, [taskId]);

  return {
    subtasks,
    isLoading,
    error,
    loadSubtasks,
    createSubtask,
    updateSubtask,
    deleteSubtask,
  };
}

export function useAttachments(taskId: string) {
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadAttachments = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await requestJson<{ data: Attachment[] }>(
        `/tasks/${taskId}/attachments`
      );
      setAttachments(response.data || response);
      return response;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to load attachments';
      setError(message);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, [taskId]);

  const createAttachment = useCallback(async (data: CreateAttachmentDto) => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await requestJson<Attachment>(`/tasks/${taskId}/attachments`, {
        method: 'POST',
        body: JSON.stringify(data),
      });
      setAttachments((prev) => [response, ...prev]);
      return response;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to add attachment';
      setError(message);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, [taskId]);

  const deleteAttachment = useCallback(async (attachmentId: string) => {
    setIsLoading(true);
    setError(null);
    try {
      await requestJson(`/tasks/${taskId}/attachments/${attachmentId}`, {
        method: 'DELETE',
      });
      setAttachments((prev) => prev.filter((a) => a.id !== attachmentId));
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to delete attachment';
      setError(message);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, [taskId]);

  return {
    attachments,
    isLoading,
    error,
    loadAttachments,
    createAttachment,
    deleteAttachment,
  };
}

export function useTimeEntries(taskId: string) {
  const [timeEntries, setTimeEntries] = useState<TimeEntry[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadTimeEntries = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await requestJson<{ data: TimeEntry[] }>(
        `/tasks/${taskId}/time-entries`
      );
      setTimeEntries(response.data || response);
      return response;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to load time entries';
      setError(message);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, [taskId]);

  const createTimeEntry = useCallback(async (data: CreateTimeEntryDto) => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await requestJson<TimeEntry>(`/tasks/${taskId}/time-entries`, {
        method: 'POST',
        body: JSON.stringify(data),
      });
      setTimeEntries((prev) => [response, ...prev]);
      return response;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to log time';
      setError(message);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, [taskId]);

  const updateTimeEntry = useCallback(async (entryId: string, data: UpdateTimeEntryDto) => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await requestJson<TimeEntry>(`/tasks/${taskId}/time-entries/${entryId}`, {
        method: 'PATCH',
        body: JSON.stringify(data),
      });
      setTimeEntries((prev) => prev.map((e) => (e.id === entryId ? response : e)));
      return response;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to update time entry';
      setError(message);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, [taskId]);

  const deleteTimeEntry = useCallback(async (entryId: string) => {
    setIsLoading(true);
    setError(null);
    try {
      await requestJson(`/tasks/${taskId}/time-entries/${entryId}`, {
        method: 'DELETE',
      });
      setTimeEntries((prev) => prev.filter((e) => e.id !== entryId));
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to delete time entry';
      setError(message);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, [taskId]);

  return {
    timeEntries,
    isLoading,
    error,
    loadTimeEntries,
    createTimeEntry,
    updateTimeEntry,
    deleteTimeEntry,
  };
}

export function useTimeReports() {
  const [reports, setReports] = useState<TimeReport[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadReports = useCallback(async (query?: { projectId?: string; userId?: string; startDate?: string; endDate?: string }) => {
    setIsLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (query?.projectId) params.set('projectId', query.projectId);
      if (query?.userId) params.set('userId', query.userId);
      if (query?.startDate) params.set('startDate', query.startDate);
      if (query?.endDate) params.set('endDate', query.endDate);

      const response = await requestJson<TimeReport[]>(
        `/tasks/reports/time?${params.toString()}`
      );
      setReports(response);
      return response;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to load time reports';
      setError(message);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, []);

  return {
    reports,
    isLoading,
    error,
    loadReports,
  };
}
export function useProjectMembers(projectId: string) {
  const [members, setMembers] = useState<ProjectMember[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadMembers = useCallback(async () => {
    if (!projectId) return [];
    setIsLoading(true);
    setError(null);
    try {
      const response = await requestJson<{ data: ProjectMember[] }>(
        `/projects/${projectId}/members`
      );
      setMembers(response.data || []);
      return response.data;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to load project members';
      setError(message);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, [projectId]);

  const addMember = useCallback(async (userId: string, role: string) => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await requestJson<ProjectMember>(`/projects/${projectId}/members`, {
        method: 'POST',
        body: JSON.stringify({ userId, role }),
      });
      setMembers((prev) => [...prev, response]);
      return response;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to add member';
      setError(message);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, [projectId]);

  const updateMemberRole = useCallback(async (userId: string, role: string) => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await requestJson<ProjectMember>(`/projects/${projectId}/members/${userId}`, {
        method: 'PATCH',
        body: JSON.stringify({ role }),
      });
      setMembers((prev) => prev.map((m) => (m.userId === userId ? response : m)));
      return response;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to update member role';
      setError(message);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, [projectId]);

  const removeMember = useCallback(async (userId: string) => {
    setIsLoading(true);
    setError(null);
    try {
      await requestJson(`/projects/${projectId}/members/${userId}`, {
        method: 'DELETE',
      });
      setMembers((prev) => prev.filter((m) => m.userId !== userId));
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to remove member';
      setError(message);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, [projectId]);

  return {
    members,
    isLoading,
    error,
    loadMembers,
    addMember,
    updateMemberRole,
    removeMember,
  };
}

export function useTeamMembers(teamId?: string) {
  const [teamMembers, setTeamMembers] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadTeamMembers = useCallback(async () => {
    if (!teamId) return [];
    setIsLoading(true);
    setError(null);
    try {
      const response = await requestJson<{ data: any[] }>(`/teams/${teamId}/members`);
      setTeamMembers(response.data || []);
      return response.data;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to load team members';
      setError(message);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, [teamId]);

  return { teamMembers, isLoading, error, loadTeamMembers };
}
