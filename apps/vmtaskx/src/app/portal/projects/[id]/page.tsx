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
  Calendar,
  Plus,
  Search,
  Filter,
  ChevronLeft,
  MoreVertical,
  Clock,
  User,
  Calendar as CalendarIcon,
  Paperclip,
  MessageSquare,
  ArrowUpDown,
  ChevronUp,
  ChevronDown,
  Users,
  Settings,
} from 'lucide-react';
import { useProjectTasks, useAuth, useProjectMembers } from '@/lib/hooks';
import { Button, Input, Card, Modal, Textarea, Select, Avatar, Badge, LoadingSpinner } from '@/components/ui';
import { cn, formatDate, formatRelativeTime, isOverdue, isDueSoon } from '@/lib/utils';
import type { Task, TaskStatus, TaskPriority, TaskComment, User as UserType } from '@/lib/types';
import { PRIORITY_LABELS, STATUS_LABELS, PRIORITY_COLORS, STATUS_COLORS } from '@/lib/types';

type ViewMode = 'board' | 'list' | 'calendar';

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
  const [showMembersModal, setShowMembersModal] = useState(false);
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [taskModalOpen, setTaskModalOpen] = useState(false);

  const { tasks, isLoading, error, loadTasks, createTask, updateTask } = useProjectTasks(projectId);
  const { members, isLoading: loadingMembers, loadMembers } = useProjectMembers(projectId);

  useEffect(() => {
    if (!isAuthenticated) {
      router.push('/auth/login');
      return;
    }
    loadTasks();
    loadMembers();
  }, [isAuthenticated, loadTasks, loadMembers]);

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
      REVIEW: [],
      DONE: [],
    };
    filteredTasks.forEach(task => {
      if (grouped[task.status]) {
        grouped[task.status].push(task);
      }
    });
    return grouped;
  }, [filteredTasks]);

  const handleCreateTask = async (data: {
    title: string;
    description?: string;
    priority?: TaskPriority;
    assigneeId?: string;
    dueDate?: string;
  }) => {
    try {
      await createTask({
        projectId,
        title: data.title,
        description: data.description,
        priority: data.priority || 'MEDIUM',
        status: 'TODO',
        assigneeId: data.assigneeId,
        dueDate: data.dueDate,
      });
      setShowCreateModal(false);
    } catch (err) {
      console.error('Failed to create task:', err);
    }
  };

  const handleTaskClick = (task: Task) => {
    setSelectedTask(task);
    setTaskModalOpen(true);
  };

  const handleTaskUpdate = async (taskId: string, data: any) => {
    try {
      await updateTask(taskId, data);
    } catch (err) {
      console.error('Failed to update task:', err);
    }
  };

  const handleDragEnd = async (result: DropResult) => {
    const { destination, source, draggableId } = result;

    if (!destination) return;

    if (destination.droppableId === source.droppableId && destination.index === source.index) {
      return;
    }

    const newStatus = destination.droppableId as TaskStatus;
    await handleTaskUpdate(draggableId, { status: newStatus });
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
      {/* Header */}
      <div className="bg-white border-b border-[var(--task-border)] px-6 py-4">
        <div className="max-w-7xl mx-auto">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <button
                onClick={() => router.push('/portal/projects')}
                className="p-2 hover:bg-[var(--task-hover)] rounded-lg"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <div>
                <h1 className="text-2xl font-bold text-[var(--task-text)]">Project Tasks</h1>
                <p className="text-sm text-[var(--task-text-secondary)] mt-1">
                  {filteredTasks.length} tasks • {members.length} members
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <Button
                variant="outline"
                onClick={() => setShowMembersModal(true)}
              >
                <Users className="w-4 h-4" />
                Members ({members.length})
              </Button>
              <Button onClick={() => setShowCreateModal(true)}>
                <Plus className="w-4 h-4" />
                New Task
              </Button>
            </div>
          </div>

          {/* Filters */}
          <div className="flex gap-4 mt-4">
            <div className="flex-1 max-w-md">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--task-text-secondary)]" />
                <input
                  type="text"
                  placeholder="Search tasks..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full h-10 pl-10 pr-4 rounded-lg border border-[var(--task-border)] bg-white text-[var(--task-text)] focus:outline-none focus:ring-2 focus:ring-[var(--task-primary)]"
                />
              </div>
            </div>

            <Select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as TaskStatus | '')}
              className="w-40"
              options={[
                { value: '', label: 'All Status' },
                { value: 'TODO', label: 'To Do' },
                { value: 'IN_PROGRESS', label: 'In Progress' },
                { value: 'DONE', label: 'Done' },
              ]}
            />

            <Select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value as TaskPriority | '')}
              className="w-40"
              options={[
                { value: '', label: 'All Priority' },
                { value: 'LOW', label: 'Low' },
                { value: 'MEDIUM', label: 'Medium' },
                { value: 'HIGH', label: 'High' },
                { value: 'URGENT', label: 'Urgent' },
              ]}
            />
          </div>

          {/* View Mode Tabs */}
          <div className="flex gap-1 mt-4">
            <button
              onClick={() => setViewMode('board')}
              className={cn(
                'px-3 py-2 rounded-lg text-sm font-medium flex items-center gap-2',
                viewMode === 'board'
                  ? 'bg-[var(--task-primary)] text-white'
                  : 'bg-white text-[var(--task-text)] hover:bg-[var(--task-hover)]'
              )}
            >
              <Kanban className="w-4 h-4" />
              Board
            </button>
            <button
              onClick={() => setViewMode('list')}
              className={cn(
                'px-3 py-2 rounded-lg text-sm font-medium flex items-center gap-2',
                viewMode === 'list'
                  ? 'bg-[var(--task-primary)] text-white'
                  : 'bg-white text-[var(--task-text)] hover:bg-[var(--task-hover)]'
              )}
            >
              <List className="w-4 h-4" />
              List
            </button>
            <button
              onClick={() => setViewMode('calendar')}
              className={cn(
                'px-3 py-2 rounded-lg text-sm font-medium flex items-center gap-2',
                viewMode === 'calendar'
                  ? 'bg-[var(--task-primary)] text-white'
                  : 'bg-white text-[var(--task-text)] hover:bg-[var(--task-hover)]'
              )}
            >
              <Calendar className="w-4 h-4" />
              Calendar
            </button>
          </div>
        </div>
      </div>

      {/* Content */}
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
        ) : viewMode === 'board' ? (
          <DragDropContext onDragEnd={handleDragEnd}>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {STATUS_COLUMNS.map(column => (
                <div key={column.key} className="bg-white rounded-xl border border-[var(--task-border)] p-4">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="font-semibold text-[var(--task-text)]">{column.label}</h3>
                    <Badge variant="info">{groupedTasks[column.key].length}</Badge>
                  </div>

                  <Droppable droppableId={column.key}>
                    {(provided, snapshot) => (
                      <div
                        ref={provided.innerRef}
                        {...provided.droppableProps}
                        className={cn(
                          'space-y-3 min-h-[200px]',
                          snapshot.isDraggingOver && 'bg-[var(--task-hover)] rounded-lg p-2'
                        )}
                      >
                        {groupedTasks[column.key].map((task, index) => (
                          <Draggable key={task.id} draggableId={task.id} index={index}>
                            {(provided, snapshot) => (
                              <div
                                ref={provided.innerRef}
                                {...provided.draggableProps}
                                {...provided.dragHandleProps}
                                className={cn(
                                  'bg-white border border-[var(--task-border)] rounded-lg p-3 cursor-pointer hover:border-[var(--task-primary)] transition-colors',
                                  snapshot.isDragging && 'shadow-lg rotate-2'
                                )}
                                onClick={() => handleTaskClick(task)}
                              >
                                <h4 className="font-medium text-[var(--task-text)] mb-2">{task.title}</h4>
                                {task.description && (
                                  <p className="text-sm text-[var(--task-text-secondary)] mb-2 line-clamp-2">
                                    {task.description}
                                  </p>
                                )}

                                <div className="flex items-center justify-between text-xs">
                                  <div className="flex items-center gap-2">
                                    <Badge variant={task.priority === 'HIGH' || task.priority === 'URGENT' ? 'danger' : 'info'}>
                                      {task.priority}
                                    </Badge>
                                    {task.dueDate && (
                                      <span className={cn(
                                        'flex items-center gap-1',
                                        isOverdue(task.dueDate) ? 'text-red-600' : isDueSoon(task.dueDate) ? 'text-orange-600' : 'text-[var(--task-text-secondary)]'
                                      )}>
                                        <Clock className="w-3 h-3" />
                                        {formatDate(task.dueDate)}
                                      </span>
                                    )}
                                  </div>
                                  {task.assignee && (
                                    <Avatar
                                      src={task.assignee.profileImageUrl}
                                      name={task.assignee.name || task.assignee.email}
                                      size="sm"
                                    />
                                  )}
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
              ))}
            </div>
          </DragDropContext>
        ) : viewMode === 'list' ? (
          <div className="bg-white rounded-xl border border-[var(--task-border)] overflow-hidden">
            <table className="w-full">
              <thead className="bg-[var(--task-bg-secondary)] border-b border-[var(--task-border)]">
                <tr>
                  <th className="text-left px-4 py-3 text-sm font-medium text-[var(--task-text-secondary)]">Task</th>
                  <th className="text-left px-4 py-3 text-sm font-medium text-[var(--task-text-secondary)]">Status</th>
                  <th className="text-left px-4 py-3 text-sm font-medium text-[var(--task-text-secondary)]">Priority</th>
                  <th className="text-left px-4 py-3 text-sm font-medium text-[var(--task-text-secondary)]">Assignee</th>
                  <th className="text-left px-4 py-3 text-sm font-medium text-[var(--task-text-secondary)]">Due Date</th>
                  <th className="text-left px-4 py-3 text-sm font-medium text-[var(--task-text-secondary)]">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredTasks.map(task => (
                  <tr
                    key={task.id}
                    className="border-b border-[var(--task-border)] hover:bg-[var(--task-hover)] cursor-pointer"
                    onClick={() => handleTaskClick(task)}
                  >
                    <td className="px-4 py-3">
                      <div>
                        <p className="font-medium text-[var(--task-text)]">{task.title}</p>
                        {task.description && (
                          <p className="text-sm text-[var(--task-text-secondary)] line-clamp-1">
                            {task.description}
                          </p>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={task.status === 'DONE' ? 'success' : task.status === 'IN_PROGRESS' ? 'warning' : 'info'}>
                        {STATUS_LABELS[task.status]}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={task.priority === 'HIGH' || task.priority === 'URGENT' ? 'danger' : 'info'}>
                        {PRIORITY_LABELS[task.priority]}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      {task.assignee ? (
                        <div className="flex items-center gap-2">
                          <Avatar
                            src={task.assignee.profileImageUrl}
                            name={task.assignee.name || task.assignee.email}
                            size="sm"
                          />
                          <span className="text-sm text-[var(--task-text)]">
                            {task.assignee.name || task.assignee.email}
                          </span>
                        </div>
                      ) : (
                        <span className="text-sm text-[var(--task-text-secondary)]">Unassigned</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {task.dueDate ? (
                        <span className={cn(
                          'text-sm',
                          isOverdue(task.dueDate) ? 'text-red-600' : isDueSoon(task.dueDate) ? 'text-orange-600' : 'text-[var(--task-text)]'
                        )}>
                          {formatDate(task.dueDate)}
                        </span>
                      ) : (
                        <span className="text-sm text-[var(--task-text-secondary)]">-</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          // Handle actions menu
                        }}
                        className="p-1 hover:bg-[var(--task-hover)] rounded"
                      >
                        <MoreVertical className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="text-center py-12">
            <CalendarIcon className="w-12 h-12 text-[var(--task-text-secondary)] mx-auto mb-4" />
            <h3 className="text-lg font-medium text-[var(--task-text)]">Calendar View</h3>
            <p className="text-[var(--task-text-secondary)] mt-1">
              Calendar view coming soon
            </p>
          </div>
        )}
      </div>

      {/* Create Task Modal */}
      <Modal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        title="Create New Task"
        size="md"
      >
        <CreateTaskForm
          members={members}
          onSubmit={handleCreateTask}
          onClose={() => setShowCreateModal(false)}
        />
      </Modal>

      {/* Members Modal */}
      <Modal
        isOpen={showMembersModal}
        onClose={() => setShowMembersModal(false)}
        title="Project Members"
        size="md"
      >
        <ProjectMembersList
          members={members}
          loading={loadingMembers}
        />
      </Modal>

      {/* Task Detail Modal */}
      <Modal
        isOpen={taskModalOpen}
        onClose={() => setTaskModalOpen(false)}
        title="Task Details"
        size="lg"
      >
        {selectedTask && (
          <TaskDetailView
            task={selectedTask}
            onUpdate={(data) => handleTaskUpdate(selectedTask.id, data)}
            onClose={() => setTaskModalOpen(false)}
          />
        )}
      </Modal>
    </div>
  );
}

function CreateTaskForm({
  members,
  onSubmit,
  onClose
}: {
  members: any[];
  onSubmit: (data: any) => void;
  onClose: () => void;
}) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<TaskPriority>('MEDIUM');
  const [assigneeId, setAssigneeId] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    setSubmitting(true);
    try {
      await onSubmit({
        title: title.trim(),
        description: description.trim() || undefined,
        priority,
        assigneeId: assigneeId || undefined,
        dueDate: dueDate || undefined,
      });
    } catch (err) {
      console.error('Failed to create task:', err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <Input
        label="Task Title"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        required
      />

      <Textarea
        label="Description"
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        rows={3}
      />

      <div className="grid grid-cols-2 gap-4">
        <Select
          label="Priority"
          value={priority}
          onChange={(e) => setPriority(e.target.value as TaskPriority)}
          options={[
            { value: 'LOW', label: 'Low' },
            { value: 'MEDIUM', label: 'Medium' },
            { value: 'HIGH', label: 'High' },
            { value: 'URGENT', label: 'Urgent' },
          ]}
        />

        <Select
          label="Assignee"
          value={assigneeId}
          onChange={(e) => setAssigneeId(e.target.value)}
          options={[
            { value: '', label: 'Unassigned' },
            ...members.map(member => ({
              value: member.id,
              label: member.user?.name || member.user?.email || 'Unknown'
            }))
          ]}
        />
      </div>

      <Input
        label="Due Date"
        type="date"
        value={dueDate}
        onChange={(e) => setDueDate(e.target.value)}
      />

      <div className="flex justify-end gap-3 pt-4">
        <Button variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" loading={submitting}>
          Create Task
        </Button>
      </div>
    </form>
  );
}

function ProjectMembersList({
  members,
  loading
}: {
  members: any[];
  loading: boolean;
}) {
  if (loading) {
    return (
      <div className="flex items-center justify-center py-8">
        <LoadingSpinner size="md" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {members.length === 0 ? (
        <p className="text-center text-[var(--task-text-secondary)] py-8">
          No members in this project yet
        </p>
      ) : (
        <div className="space-y-3">
          {members.map(member => (
            <div key={member.id} className="flex items-center gap-3 p-3 border border-[var(--task-border)] rounded-lg">
              <Avatar
                src={member.user?.profileImageUrl}
                name={member.user?.name || member.user?.email || 'Unknown'}
                size="md"
              />
              <div className="flex-1">
                <p className="font-medium text-[var(--task-text)]">
                  {member.user?.name || 'Unknown'}
                </p>
                <p className="text-sm text-[var(--task-text-secondary)]">
                  {member.user?.email}
                </p>
              </div>
              <Badge variant={member.role === 'ADMIN' ? 'warning' : 'info'}>
                {member.role}
              </Badge>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function TaskDetailView({
  task,
  onUpdate,
  onClose
}: {
  task: Task;
  onUpdate: (data: any) => Promise<void>;
  onClose: () => void;
}) {
  const [editMode, setEditMode] = useState(false);
  const [editTitle, setEditTitle] = useState(task.title);
  const [editDescription, setEditDescription] = useState(task.description || '');
  const [editStatus, setEditStatus] = useState(task.status);
  const [editPriority, setEditPriority] = useState(task.priority);
  const [editDueDate, setEditDueDate] = useState(task.dueDate ? task.dueDate.split('T')[0] : '');
  const [updating, setUpdating] = useState(false);

  const handleSave = async () => {
    setUpdating(true);
    try {
      await onUpdate({
        title: editTitle,
        description: editDescription || null,
        status: editStatus,
        priority: editPriority,
        dueDate: editDueDate || null,
      });
      setEditMode(false);
    } catch (err) {
      console.error('Failed to update task:', err);
    } finally {
      setUpdating(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between">
        <div className="flex-1">
          {editMode ? (
            <Input
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              className="text-xl font-bold"
            />
          ) : (
            <h2 className="text-xl font-bold text-[var(--task-text)]">{task.title}</h2>
          )}
          {editMode ? (
            <Textarea
              value={editDescription}
              onChange={(e) => setEditDescription(e.target.value)}
              placeholder="Add a description..."
              rows={3}
              className="mt-2"
            />
          ) : (
            task.description && (
              <p className="text-[var(--task-text-secondary)] mt-2">{task.description}</p>
            )
          )}
        </div>
        <div className="flex gap-2">
          {editMode ? (
            <>
              <Button variant="ghost" onClick={() => setEditMode(false)}>
                Cancel
              </Button>
              <Button onClick={handleSave} loading={updating}>
                Save
              </Button>
            </>
          ) : (
            <Button variant="outline" onClick={() => setEditMode(true)}>
              Edit
            </Button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-[var(--task-text-secondary)] mb-1">
            Status
          </label>
          {editMode ? (
            <Select
              value={editStatus}
              onChange={(e) => setEditStatus(e.target.value as TaskStatus)}
              options={[
                { value: 'TODO', label: 'To Do' },
                { value: 'IN_PROGRESS', label: 'In Progress' },
                { value: 'DONE', label: 'Done' },
              ]}
            />
          ) : (
            <Badge variant={task.status === 'DONE' ? 'success' : task.status === 'IN_PROGRESS' ? 'warning' : 'info'}>
              {STATUS_LABELS[task.status]}
            </Badge>
          )}
        </div>

        <div>
          <label className="block text-sm font-medium text-[var(--task-text-secondary)] mb-1">
            Priority
          </label>
          {editMode ? (
            <Select
              value={editPriority}
              onChange={(e) => setEditPriority(e.target.value as TaskPriority)}
              options={[
                { value: 'LOW', label: 'Low' },
                { value: 'MEDIUM', label: 'Medium' },
                { value: 'HIGH', label: 'High' },
                { value: 'URGENT', label: 'Urgent' },
              ]}
            />
          ) : (
            <Badge variant={task.priority === 'HIGH' || task.priority === 'URGENT' ? 'danger' : 'info'}>
              {PRIORITY_LABELS[task.priority]}
            </Badge>
          )}
        </div>

        <div>
          <label className="block text-sm font-medium text-[var(--task-text-secondary)] mb-1">
            Assignee
          </label>
          {task.assignee ? (
            <div className="flex items-center gap-2">
              <Avatar
                src={task.assignee.profileImageUrl}
                name={task.assignee.name || task.assignee.email}
                size="sm"
              />
              <span className="text-sm text-[var(--task-text)]">
                {task.assignee.name || task.assignee.email}
              </span>
            </div>
          ) : (
            <span className="text-sm text-[var(--task-text-secondary)]">Unassigned</span>
          )}
        </div>

        <div>
          <label className="block text-sm font-medium text-[var(--task-text-secondary)] mb-1">
            Due Date
          </label>
          {editMode ? (
            <Input
              type="date"
              value={editDueDate}
              onChange={(e) => setEditDueDate(e.target.value)}
            />
          ) : (
            task.dueDate ? (
              <span className={cn(
                'text-sm',
                isOverdue(task.dueDate) ? 'text-red-600' : isDueSoon(task.dueDate) ? 'text-orange-600' : 'text-[var(--task-text)]'
              )}>
                {formatDate(task.dueDate)}
              </span>
            ) : (
              <span className="text-sm text-[var(--task-text-secondary)]">No due date</span>
            )
          )}
        </div>
      </div>

      <div className="flex justify-end gap-3 pt-4 border-t">
        <Button variant="ghost" onClick={onClose}>
          Close
        </Button>
      </div>
    </div>
  );
}