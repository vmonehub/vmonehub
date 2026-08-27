'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { clearAuthSession } from '@/lib/auth/session';
import { getTokenFromStorage, getAuthClaimsFromStorage, getAuthTenantIdFromStorage, parseAuthToken } from '@/lib/auth/token';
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
  User,
} from '@/lib/task-types';

const API_URL = process.env.NEXT_PUBLIC_API_URL || '/api';

function isBrowser() {
  return typeof window !== 'undefined';
}

function getAuthHeaders(): Record<string, string> {
  const token = getTokenFromStorage();
  const claims = getAuthClaimsFromStorage();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const tenantId = getAuthTenantIdFromStorage();
  if (tenantId) {
    headers['x-tenant-id'] = tenantId;
  }
  return headers;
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
    const token = getTokenFromStorage();
    setIsAuthenticated(!!token);
    setIsLoading(false);
  }, []);

  return { isLoading, isAuthenticated };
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

  const createProject = useCallback(async (data: { name: string; description?: string; teamId?: string }) => {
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

  return {
    projects,
    isLoading,
    error,
    loadProjects,
    createProject,
  };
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

  return {
    tasks,
    isLoading,
    error,
    loadTasks,
    createTask,
    updateTask,
  };
}