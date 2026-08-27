'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { useRouter, useParams } from 'next/navigation';
import {
  DragDropContext,
  Droppable,
  Draggable,
  DropResult,
} from '@hello-pangea/dnd';
import {
  List,
  Kanban,
  Plus,
  Search,
  ChevronLeft,
  Clock,
} from 'lucide-react';
import { useProjectTasks, useAuth } from '@/lib/task-hooks';
import { Button, Input, Card, Modal, Textarea, Select, Avatar, LoadingSpinner } from '@/components/ui/TaskUI';
import { cn, formatDate, isOverdue, isDueSoon } from '@/lib/utils';
import type { Task, TaskStatus, TaskPriority } from '@/lib/task-types';
import { PRIORITY_LABELS, STATUS_LABELS, PRIORITY_COLORS, STATUS_COLORS } from '@/lib/task-types';

type ViewMode = 'board' | 'list';

const STATUS_COLUMNS: { key: TaskStatus; label: string }[] = [
  { key: 'TODO', label: 'To Do' },
  { key: 'IN_PROGRESS', label: 'In Progress' },
  { key: 'DONE', label: 'Done' },
];

export default function ProjectDetailPage() {
  const params = useParams();
  const router = useRouter();
  const projectId = params.id as string;
  const { isAuthenticated } = useAuth();
  
  const [viewMode, setViewMode] = useState<ViewMode>('board');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<TaskStatus | ''>('');
  const [priorityFilter, setPriorityFilter] = useState<TaskPriority | ''>('');
  
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showTaskModal, setShowTaskModal] = useState(false);
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskDescription, setNewTaskDescription] = useState('');
  const [newTaskPriority, setNewTaskPriority] = useState<TaskPriority>('MEDIUM');
  const [newTaskStatus, setNewTaskStatus] = useState<TaskStatus>('TODO');
  const [newTaskDueDate, setNewTaskDueDate] = useState('');
  const [newTaskAssigneeId, setNewTaskAssigneeId] = useState('');
  
  const [creating, setCreating] = useState(false);
  const [updating, setUpdating] = useState(false);

  const {
    tasks,
    isLoading,
    error,
    loadTasks,
    createTask,
    updateTask,
  } = useProjectTasks(projectId);

  useEffect(() => {
    if (!isAuthenticated) {
      router.push('/auth/login');
      return;
    }
    loadTasks({ page: 1, limit: 200 });
  }, [isAuthenticated, projectId]);

  const handleDragEnd = useCallback(async (result: DropResult) => {
    if (!result.destination) return;
    
    const taskId = result.draggableId;
    const newStatus = result.destination.droppableId as TaskStatus;
    
    const task = tasks.find(t => t.id === taskId);
    if (!task || task.status === newStatus) return;
    
    try {
      await updateTask(taskId, { status: newStatus });
    } catch (err) {
      console.error('Failed to update task status:', err);
    }
  }, [tasks, updateTask]);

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

  const handleTaskClick = (task: Task) => {
    setSelectedTask(task);
    setShowTaskModal(true);
  };

  const filteredTasks = useMemo(() => {
    return tasks.filter(task => {
      if (searchQuery && !task.title.toLowerCase().includes(searchQuery.toLowerCase())) {
        return false;
      }
      if (statusFilter && task.status !== statusFilter) {
        return false;
      }
      if (priorityFilter && task.priority !== priorityFilter) {
        return false;
      }
      return true;
    });
  }, [tasks, searchQuery, statusFilter, priorityFilter]);

  const groupedTasks = useMemo(() => {
    const grouped: Record<TaskStatus, Task[]> = {
      TODO: [],
      IN_PROGRESS: [],
      DONE: [],
    };
    filteredTasks.forEach(task => {
      if (grouped[task.status]) {
        grouped[task.status].push(task);
      }
    });
    return grouped;
  }, [filteredTasks]);

  if (!isAuthenticated) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <button
          onClick={() => router.push('/portal/projects')}
          className="p-2 hover:bg-[var(--task-hover)] rounded-lg"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>
        <div>
          <h1 className="text-xl font-bold text-[var(--task-text)]">Project Tasks</h1>
          <p className="text-sm text-[var(--task-text-secondary)]">
            {tasks.length} tasks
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
            className="w-full h-9 pl-9 pr-4 rounded-lg border border-[var(--task-border)] bg-background text-sm focus:outline-none focus:ring-2 focus:ring-[var(--task-primary)]"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as TaskStatus | '')}
          className="h-9 px-3 rounded-lg border border-[var(--task-border)] bg-background text-sm focus:outline-none focus:ring-2 focus:ring-[var(--task-primary)]"
        >
          <option value="">All Status</option>
          {STATUS_COLUMNS.map(col => (
            <option key={col.key} value={col.key}>{col.label}</option>
          ))}
        </select>

        <select
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value as TaskPriority | '')}
          className="h-9 px-3 rounded-lg border border-[var(--task-border)] bg-background text-sm focus:outline-none focus:ring-2 focus:ring-[var(--task-primary)]"
        >
          <option value="">All Priority</option>
          <option value="LOW">Low</option>
          <option value="MEDIUM">Medium</option>
          <option value="HIGH">High</option>
          <option value="URGENT">Urgent</option>
        </select>

        <div className="flex items-center border border-[var(--task-border)] rounded-lg overflow-hidden">
          <button
            onClick={() => setViewMode('board')}
            className={cn(
              'p-2 flex items-center gap-1 text-sm',
              viewMode === 'board' ? 'bg-[var(--task-primary)] text-white' : 'hover:bg-[var(--task-hover)]'
            )}
          >
            <Kanban className="w-4 h-4" />
          </button>
          <button
            onClick={() => setViewMode('list')}
            className={cn(
              'p-2 flex items-center gap-1 text-sm',
              viewMode === 'list' ? 'bg-[var(--task-primary)] text-white' : 'hover:bg-[var(--task-hover)]'
            )}
          >
            <List className="w-4 h-4" />
          </button>
        </div>

        <Button onClick={() => setShowCreateModal(true)}>
          <Plus className="w-4 h-4" />
          Add Task
        </Button>
      </div>

      {error && (
        <div className="p-4 bg-danger/10 border border-red-200 rounded-lg text-red-700">
          {error}
        </div>
      )}

      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <LoadingSpinner size="lg" />
        </div>
      ) : viewMode === 'board' ? (
        <DragDropContext onDragEnd={handleDragEnd}>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {STATUS_COLUMNS.map(column => (
              <div key={column.key} className="bg-[var(--task-bg-secondary)] rounded-xl p-4">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-semibold text-[var(--task-text)]">
                    {column.label}
                    <span className="ml-2 text-sm text-[var(--task-text-secondary)]">
                      ({groupedTasks[column.key].length})
                    </span>
                  </h3>
                </div>
                
                <Droppable droppableId={column.key}>
                  {(provided, snapshot) => (
                    <div
                      ref={provided.innerRef}
                      {...provided.droppableProps}
                      className={cn(
                        'min-h-[200px] space-y-3 transition-colors rounded-lg',
                        snapshot.isDraggingOver ? 'bg-[var(--task-primary-light)]' : ''
                      )}
                    >
                      {groupedTasks[column.key].map((task, index) => (
                        <Draggable key={task.id} draggableId={task.id} index={index}>
                          {(provided, snapshot) => (
                            <div
                              ref={provided.innerRef}
                              {...provided.draggableProps}
                              {...provided.dragHandleProps}
                              onClick={() => handleTaskClick(task)}
                              className={cn(
                                'bg-background rounded-lg border border-[var(--task-border)] p-4 cursor-pointer hover:border-[var(--task-primary)] transition-all',
                                snapshot.isDragging && 'shadow-lg rotate-1'
                              )}
                            >
                              <h4 className="font-medium text-[var(--task-text)]">{task.title}</h4>
                              {task.description && (
                                <p className="text-sm text-[var(--task-text-secondary)] mt-1 line-clamp-2">
                                  {task.description}
                                </p>
                              )}
                              <div className="flex items-center gap-2 mt-3">
                                <span className={cn('text-xs px-2 py-0.5 rounded', PRIORITY_COLORS[task.priority])}>
                                  {PRIORITY_LABELS[task.priority]}
                                </span>
                                {task.dueDate && (
                                  <span className={cn(
                                    'text-xs px-2 py-0.5 rounded flex items-center gap-1',
                                    isOverdue(task.dueDate) && task.status !== 'DONE' ? 'bg-red-100 text-red-700' :
                                    isDueSoon(task.dueDate) ? 'bg-orange-100 text-orange-700' : 'bg-gray-100 text-gray-600'
                                  )}>
                                    <Clock className="w-3 h-3" />
                                    {formatDate(task.dueDate)}
                                  </span>
                                )}
                              </div>
                              {task.assignee && (
                                <div className="flex items-center gap-2 mt-3">
                                  <Avatar
                                    src={task.assignee.profileImageUrl}
                                    name={task.assignee.email}
                                    size="sm"
                                  />
                                  <span className="text-sm text-[var(--task-text-secondary)]">
                                    {task.assignee.email}
                                  </span>
                                </div>
                              )}
                            </div>
                          )}
                        </Draggable>
                      ))}
                      {provided.placeholder}
                    </div>
                  )}
                </Droppable>
              </div>
            ))}
          </div>
        </DragDropContext>
      ) : (
        <div className="bg-background rounded-xl border border-[var(--task-border)] overflow-hidden">
          <table className="w-full">
            <thead className="bg-[var(--task-bg-secondary)] border-b border-[var(--task-border)]">
              <tr>
                <th className="text-left px-4 py-3 text-sm font-medium text-[var(--task-text-secondary)]">Task</th>
                <th className="text-left px-4 py-3 text-sm font-medium text-[var(--task-text-secondary)]">Status</th>
                <th className="text-left px-4 py-3 text-sm font-medium text-[var(--task-text-secondary)]">Priority</th>
                <th className="text-left px-4 py-3 text-sm font-medium text-[var(--task-text-secondary)]">Assignee</th>
                <th className="text-left px-4 py-3 text-sm font-medium text-[var(--task-text-secondary)]">Due Date</th>
              </tr>
            </thead>
            <tbody>
              {filteredTasks.map(task => (
                <tr
                  key={task.id}
                  onClick={() => handleTaskClick(task)}
                  className="border-b border-[var(--task-border)] hover:bg-[var(--task-hover)] cursor-pointer"
                >
                  <td className="px-4 py-3">
                    <span className="font-medium text-[var(--task-text)]">{task.title}</span>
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
                  <td className="px-4 py-3 text-sm text-[var(--task-text-secondary)]">
                    {task.dueDate ? formatDate(task.dueDate) : '-'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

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

      <TaskDetailModal
        task={selectedTask}
        isOpen={showTaskModal}
        onClose={() => {
          setShowTaskModal(false);
          setSelectedTask(null);
        }}
        onUpdate={async (data: any) => {
          if (!selectedTask) return;
          setUpdating(true);
          try {
            await updateTask(selectedTask.id, data);
            loadTasks({ page: 1, limit: 200 });
          } catch (err) {
            console.error(err);
          } finally {
            setUpdating(false);
          }
        }}
        updating={updating}
      />
    </div>
  );
}

function TaskDetailModal({
  task,
  isOpen,
  onClose,
  onUpdate,
  updating,
}: {
  task: Task | null;
  isOpen: boolean;
  onClose: () => void;
  onUpdate: (data: any) => Promise<void>;
  updating: boolean;
}) {
  const [editTitle, setEditTitle] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editStatus, setEditStatus] = useState<TaskStatus>('TODO');
  const [editPriority, setEditPriority] = useState<TaskPriority>('MEDIUM');
  const [editDueDate, setEditDueDate] = useState('');
  const [isEditing, setIsEditing] = useState(false);

  useEffect(() => {
    if (task) {
      setEditTitle(task.title);
      setEditDescription(task.description || '');
      setEditStatus(task.status);
      setEditPriority(task.priority);
      setEditDueDate(task.dueDate ? task.dueDate.split('T')[0] : '');
      setIsEditing(false);
    }
  }, [task]);

  if (!isOpen || !task) return null;

  const handleSave = async () => {
    await onUpdate({
      title: editTitle,
      description: editDescription || null,
      status: editStatus,
      priority: editPriority,
      dueDate: editDueDate || null,
    });
    setIsEditing(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative bg-background rounded-xl shadow-xl w-full max-w-2xl mx-4 max-h-[90vh] overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b">
          <h2 className="text-lg font-semibold text-[var(--task-text)]">Task Details</h2>
          <button onClick={onClose} className="text-muted hover:text-gray-600">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
        
        <div className="overflow-y-auto p-6 space-y-6">
          {isEditing ? (
            <>
              <Input
                label="Title"
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
              />
              <Textarea
                label="Description"
                value={editDescription}
                onChange={(e) => setEditDescription(e.target.value)}
                rows={4}
              />
              <div className="grid grid-cols-2 gap-4">
                <Select
                  label="Status"
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value as TaskStatus)}
                  options={[
                    { value: 'TODO', label: 'To Do' },
                    { value: 'IN_PROGRESS', label: 'In Progress' },
                    { value: 'DONE', label: 'Done' },
                  ]}
                />
                <Select
                  label="Priority"
                  value={editPriority}
                  onChange={(e) => setEditPriority(e.target.value as TaskPriority)}
                  options={[
                    { value: 'LOW', label: 'Low' },
                    { value: 'MEDIUM', label: 'Medium' },
                    { value: 'HIGH', label: 'High' },
                    { value: 'URGENT', label: 'Urgent' },
                  ]}
                />
              </div>
              <Input
                label="Due Date"
                type="date"
                value={editDueDate}
                onChange={(e) => setEditDueDate(e.target.value)}
              />
            </>
          ) : (
            <>
              <div>
                <h3 className="text-xl font-semibold text-[var(--task-text)]">{task.title}</h3>
                {task.description && (
                  <p className="mt-2 text-[var(--task-text-secondary)]">{task.description}</p>
                )}
              </div>
              
              <div className="flex items-center gap-4">
                <span className={cn('text-sm px-3 py-1 rounded', STATUS_COLORS[task.status])}>
                  {STATUS_LABELS[task.status]}
                </span>
                <span className={cn('text-sm px-3 py-1 rounded', PRIORITY_COLORS[task.priority])}>
                  {PRIORITY_LABELS[task.priority]}
                </span>
                {task.dueDate && (
                  <span className="text-sm text-[var(--task-text-secondary)] flex items-center gap-1">
                    <Clock className="w-4 h-4" />
                    {formatDate(task.dueDate)}
                  </span>
                )}
              </div>

              {task.assignee && (
                <div className="flex items-center gap-3">
                  <Avatar src={task.assignee.profileImageUrl} name={task.assignee.email} />
                  <span className="text-[var(--task-text)]">{task.assignee.email}</span>
                </div>
              )}
            </>
          )}
        </div>

        <div className="flex justify-between px-6 py-4 border-t bg-[var(--task-bg-secondary)]">
          {isEditing ? (
            <>
              <Button variant="ghost" onClick={() => setIsEditing(false)}>
                Cancel
              </Button>
              <Button onClick={handleSave} loading={updating}>
                Save Changes
              </Button>
            </>
          ) : (
            <>
              <Button variant="ghost" onClick={onClose}>
                Close
              </Button>
              <Button onClick={() => setIsEditing(true)}>
                Edit Task
              </Button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}