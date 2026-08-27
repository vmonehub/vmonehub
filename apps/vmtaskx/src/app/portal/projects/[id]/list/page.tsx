'use client';

import { useState, useEffect, useMemo } from 'react';
import { useRouter, useParams } from 'next/navigation';
import {
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Search,
  Filter,
  Plus,
  ChevronLeft,
  MoreVertical,
  Clock,
  Calendar as CalendarIcon,
} from 'lucide-react';
import { useProjectTasks, useAuth, useUsers } from '@/lib/hooks';
import { Button, Input, Modal, Textarea, Select, Avatar, Badge, LoadingSpinner } from '@/components/ui';
import { cn, formatDate, isOverdue, isDueSoon } from '@/lib/utils';
import type { Task, TaskStatus, TaskPriority, User as UserType } from '@/lib/types';
import { PRIORITY_LABELS, STATUS_LABELS, PRIORITY_COLORS, STATUS_COLORS } from '@/lib/types';

type SortField = 'title' | 'status' | 'priority' | 'dueDate' | 'assignee' | 'createdAt';
type SortOrder = 'asc' | 'desc';

export default function ProjectListView() {
  const params = useParams();
  const router = useRouter();
  const projectId = params.id as string;
  const { isAuthenticated } = useAuth();
  
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<TaskStatus | ''>('');
  const [priorityFilter, setPriorityFilter] = useState<TaskPriority | ''>('');
  const [assigneeFilter, setAssigneeFilter] = useState('');
  
  const [sortField, setSortField] = useState<SortField>('createdAt');
  const [sortOrder, setSortOrder] = useState<SortOrder>('desc');
  
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskDescription, setNewTaskDescription] = useState('');
  const [newTaskPriority, setNewTaskPriority] = useState<TaskPriority>('MEDIUM');
  const [newTaskStatus, setNewTaskStatus] = useState<TaskStatus>('TODO');
  const [newTaskDueDate, setNewTaskDueDate] = useState('');
  const [newTaskAssigneeId, setNewTaskAssigneeId] = useState('');
  
  const [creating, setCreating] = useState(false);

  const { tasks, isLoading, error, loadTasks, createTask, updateTask } = useProjectTasks(projectId);
  const { users, loadUsers } = useUsers();

  useEffect(() => {
    if (!isAuthenticated) {
      router.push('/auth/login');
      return;
    }
    loadTasks({ page: 1, limit: 200 });
    loadUsers(projectId);
  }, [isAuthenticated, projectId]);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortOrder('asc');
    }
  };

  const filteredAndSortedTasks = useMemo(() => {
    let filtered = tasks.filter(task => {
      if (searchQuery && !task.title.toLowerCase().includes(searchQuery.toLowerCase())) {
        return false;
      }
      if (statusFilter && task.status !== statusFilter) {
        return false;
      }
      if (priorityFilter && task.priority !== priorityFilter) {
        return false;
      }
      if (assigneeFilter && task.assigneeId !== assigneeFilter) {
        return false;
      }
      return true;
    });

    filtered.sort((a, b) => {
      let comparison = 0;
      switch (sortField) {
        case 'title':
          comparison = a.title.localeCompare(b.title);
          break;
        case 'status':
          comparison = a.status.localeCompare(b.status);
          break;
        case 'priority':
          const priorityOrder = { URGENT: 0, HIGH: 1, MEDIUM: 2, LOW: 3 };
          comparison = priorityOrder[a.priority] - priorityOrder[b.priority];
          break;
        case 'dueDate':
          const aDate = a.dueDate ? new Date(a.dueDate).getTime() : 0;
          const bDate = b.dueDate ? new Date(b.dueDate).getTime() : 0;
          comparison = aDate - bDate;
          break;
        case 'assignee':
          const aAssignee = a.assignee?.email || '';
          const bAssignee = b.assignee?.email || '';
          comparison = aAssignee.localeCompare(bAssignee);
          break;
        case 'createdAt':
          comparison = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
          break;
      }
      return sortOrder === 'asc' ? comparison : -comparison;
    });

    return filtered;
  }, [tasks, searchQuery, statusFilter, priorityFilter, assigneeFilter, sortField, sortOrder]);

  const handleCreateTask = async () => {
    if (!newTaskTitle.trim()) return;
    setCreating(true);
    try {
      await createTask({
        projectId,
        title: newTaskTitle.trim(),
        description: newTaskDescription.trim() || undefined,
        priority: newTaskPriority,
        status: newTaskStatus,
        dueDate: newTaskDueDate ? new Date(newTaskDueDate).toISOString() : undefined,
        assigneeId: newTaskAssigneeId || undefined,
      });
      setShowCreateModal(false);
      setNewTaskTitle('');
      setNewTaskDescription('');
      setNewTaskPriority('MEDIUM');
      setNewTaskStatus('TODO');
      setNewTaskDueDate('');
      setNewTaskAssigneeId('');
    } catch (err) {
      console.error(err);
    } finally {
      setCreating(false);
    }
  };

  const SortIcon = ({ field }: { field: SortField }) => {
    if (sortField !== field) return <ArrowUpDown className="w-4 h-4 text-gray-400" />;
    return sortOrder === 'asc' ? <ArrowUp className="w-4 h-4" /> : <ArrowDown className="w-4 h-4" />;
  };

  if (!isAuthenticated) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--task-bg-secondary)]">
      <div className="bg-white border-b border-[var(--task-border)] px-6 py-4">
        <div className="max-w-7xl mx-auto">
          <div className="flex items-center gap-4 mb-4">
            <button
              onClick={() => router.push(`/portal/projects/${projectId}`)}
              className="p-2 hover:bg-[var(--task-hover)] rounded-lg"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <div>
              <h1 className="text-xl font-bold text-[var(--task-text)]">List View</h1>
              <p className="text-sm text-[var(--task-text-secondary)]">
                {filteredAndSortedTasks.length} tasks
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <div className="relative flex-1 min-w-[200px] max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--task-text-secondary)]" />
              <input
                type="text"
                placeholder="Search tasks..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full h-9 pl-9 pr-4 rounded-lg border border-[var(--task-border)] bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[var(--task-primary)]"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as TaskStatus | '')}
              className="h-9 px-3 rounded-lg border border-[var(--task-border)] bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[var(--task-primary)]"
            >
              <option value="">All Status</option>
              <option value="TODO">To Do</option>
              <option value="IN_PROGRESS">In Progress</option>
              <option value="DONE">Done</option>
            </select>

            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value as TaskPriority | '')}
              className="h-9 px-3 rounded-lg border border-[var(--task-border)] bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[var(--task-primary)]"
            >
              <option value="">All Priority</option>
              <option value="LOW">Low</option>
              <option value="MEDIUM">Medium</option>
              <option value="HIGH">High</option>
              <option value="URGENT">Urgent</option>
            </select>

            <select
              value={assigneeFilter}
              onChange={(e) => setAssigneeFilter(e.target.value)}
              className="h-9 px-3 rounded-lg border border-[var(--task-border)] bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[var(--task-primary)]"
            >
              <option value="">All Assignees</option>
              {users.map(user => (
                <option key={user.id} value={user.id}>{user.email}</option>
              ))}
            </select>

            <Button onClick={() => setShowCreateModal(true)}>
              <Plus className="w-4 h-4" />
              Add Task
            </Button>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-6 py-6">
        {error && (
          <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-lg text-red-700">
            {error}
          </div>
        )}

        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <LoadingSpinner size="lg" />
          </div>
        ) : (
          <div className="bg-white rounded-xl border border-[var(--task-border)] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-[var(--task-bg-secondary)] border-b border-[var(--task-border)]">
                  <tr>
                    <th
                      className="text-left px-4 py-3 text-sm font-medium text-[var(--task-text-secondary)] cursor-pointer hover:text-[var(--task-text)]"
                      onClick={() => handleSort('title')}
                    >
                      <div className="flex items-center gap-2">
                        Task
                        <SortIcon field="title" />
                      </div>
                    </th>
                    <th
                      className="text-left px-4 py-3 text-sm font-medium text-[var(--task-text-secondary)] cursor-pointer hover:text-[var(--task-text)]"
                      onClick={() => handleSort('status')}
                    >
                      <div className="flex items-center gap-2">
                        Status
                        <SortIcon field="status" />
                      </div>
                    </th>
                    <th
                      className="text-left px-4 py-3 text-sm font-medium text-[var(--task-text-secondary)] cursor-pointer hover:text-[var(--task-text)]"
                      onClick={() => handleSort('priority')}
                    >
                      <div className="flex items-center gap-2">
                        Priority
                        <SortIcon field="priority" />
                      </div>
                    </th>
                    <th
                      className="text-left px-4 py-3 text-sm font-medium text-[var(--task-text-secondary)] cursor-pointer hover:text-[var(--task-text)]"
                      onClick={() => handleSort('assignee')}
                    >
                      <div className="flex items-center gap-2">
                        Assignee
                        <SortIcon field="assignee" />
                      </div>
                    </th>
                    <th
                      className="text-left px-4 py-3 text-sm font-medium text-[var(--task-text-secondary)] cursor-pointer hover:text-[var(--task-text)]"
                      onClick={() => handleSort('dueDate')}
                    >
                      <div className="flex items-center gap-2">
                        Due Date
                        <SortIcon field="dueDate" />
                      </div>
                    </th>
                    <th className="text-left px-4 py-3 text-sm font-medium text-[var(--task-text-secondary)]">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filteredAndSortedTasks.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-12 text-center text-sm text-[var(--task-text-secondary)]">
                        No tasks found
                      </td>
                    </tr>
                  ) : (
                    filteredAndSortedTasks.map(task => (
                      <tr
                        key={task.id}
                        className="border-b border-[var(--task-border)] hover:bg-[var(--task-hover)] transition-colors"
                      >
                        <td className="px-4 py-3">
                          <div>
                            <span className="font-medium text-[var(--task-text)]">{task.title}</span>
                            {task.description && (
                              <p className="text-xs text-[var(--task-text-secondary)] mt-1 line-clamp-1">
                                {task.description}
                              </p>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <span className={cn('text-xs px-2 py-0.5 rounded', STATUS_COLORS[task.status])}>
                            {STATUS_LABELS[task.status]}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <span className={cn('text-xs px-2 py-0.5 rounded', PRIORITY_COLORS[task.priority])}>
                            {PRIORITY_LABELS[task.priority]}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          {task.assignee ? (
                            <div className="flex items-center gap-2">
                              <Avatar src={task.assignee.profileImageUrl} name={task.assignee.email} size="sm" />
                              <span className="text-sm text-[var(--task-text-secondary)]">{task.assignee.email}</span>
                            </div>
                          ) : (
                            <span className="text-sm text-[var(--task-text-secondary)]">Unassigned</span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          {task.dueDate ? (
                            <span className={cn(
                              'text-sm flex items-center gap-1',
                              isOverdue(task.dueDate) && task.status !== 'DONE' ? 'text-red-600' :
                              isDueSoon(task.dueDate) ? 'text-orange-600' : 'text-[var(--task-text-secondary)]'
                            )}>
                              <CalendarIcon className="w-4 h-4" />
                              {formatDate(task.dueDate)}
                            </span>
                          ) : (
                            <span className="text-sm text-[var(--task-text-secondary)]">-</span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <button className="p-1 hover:bg-[var(--task-hover)] rounded">
                            <MoreVertical className="w-4 h-4 text-[var(--task-text-secondary)]" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      <Modal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        title="Create New Task"
        size="md"
      >
        <div className="space-y-4">
          <Input
            label="Task Title"
            placeholder="Enter task title"
            value={newTaskTitle}
            onChange={(e) => setNewTaskTitle(e.target.value)}
            required
          />
          <Textarea
            label="Description (optional)"
            placeholder="Task description"
            value={newTaskDescription}
            onChange={(e) => setNewTaskDescription(e.target.value)}
            rows={3}
          />
          <div className="grid grid-cols-2 gap-4">
            <Select
              label="Priority"
              value={newTaskPriority}
              onChange={(e) => setNewTaskPriority(e.target.value as TaskPriority)}
              options={[
                { value: 'LOW', label: 'Low' },
                { value: 'MEDIUM', label: 'Medium' },
                { value: 'HIGH', label: 'High' },
                { value: 'URGENT', label: 'Urgent' },
              ]}
            />
            <Select
              label="Status"
              value={newTaskStatus}
              onChange={(e) => setNewTaskStatus(e.target.value as TaskStatus)}
              options={[
                { value: 'TODO', label: 'To Do' },
                { value: 'IN_PROGRESS', label: 'In Progress' },
                { value: 'DONE', label: 'Done' },
              ]}
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Due Date"
              type="date"
              value={newTaskDueDate}
              onChange={(e) => setNewTaskDueDate(e.target.value)}
            />
            <Input
              label="Assignee ID (optional)"
              placeholder="User UUID"
              value={newTaskAssigneeId}
              onChange={(e) => setNewTaskAssigneeId(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-3 pt-4">
            <Button variant="ghost" onClick={() => setShowCreateModal(false)}>
              Cancel
            </Button>
            <Button onClick={handleCreateTask} loading={creating}>
              Create Task
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
