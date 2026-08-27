'use client';

import { useState, useEffect, useMemo } from 'react';
import { useRouter, useParams } from 'next/navigation';
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Clock,
  User,
} from 'lucide-react';
import { useProjectTasks, useAuth } from '@/lib/hooks';
import { Button, Modal, Input, Textarea, Select, Avatar, LoadingSpinner } from '@/components/ui';
import { cn, formatDate } from '@/lib/utils';
import type { Task, TaskStatus, TaskPriority } from '@/lib/types';
import {
  startOfMonth,
  endOfMonth,
  startOfWeek,
  endOfWeek,
  eachDayOfInterval,
  format,
  isSameMonth,
  isSameDay,
  addMonths,
  subMonths,
  isToday,
} from 'date-fns';

export default function ProjectCalendarView() {
  const params = useParams();
  const router = useRouter();
  const projectId = params.id as string;
  const { isAuthenticated } = useAuth();
  
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskDescription, setNewTaskDescription] = useState('');
  const [newTaskPriority, setNewTaskPriority] = useState<TaskPriority>('MEDIUM');
  const [newTaskStatus, setNewTaskStatus] = useState<TaskStatus>('TODO');
  const [newTaskDueDate, setNewTaskDueDate] = useState('');
  const [newTaskAssigneeId, setNewTaskAssigneeId] = useState('');
  
  const [creating, setCreating] = useState(false);

  const { tasks, isLoading, error, loadTasks, createTask } = useProjectTasks(projectId);

  useEffect(() => {
    if (!isAuthenticated) {
      router.push('/auth/login');
      return;
    }
    loadTasks({ page: 1, limit: 200 });
  }, [isAuthenticated, projectId]);

  const monthStart = startOfMonth(currentMonth);
  const monthEnd = endOfMonth(currentMonth);
  const calendarStart = startOfWeek(monthStart);
  const calendarEnd = endOfWeek(monthEnd);
  const days = eachDayOfInterval({ start: calendarStart, end: calendarEnd });

  const tasksByDate = useMemo(() => {
    const map: Record<string, Task[]> = {};
    tasks.forEach(task => {
      if (task.dueDate) {
        const dateKey = format(new Date(task.dueDate), 'yyyy-MM-dd');
        if (!map[dateKey]) map[dateKey] = [];
        map[dateKey].push(task);
      }
    });
    return map;
  }, [tasks]);

  const weekDays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  const handleDateClick = (date: Date) => {
    setSelectedDate(date);
    setNewTaskDueDate(format(date, 'yyyy-MM-dd'));
    setShowCreateModal(true);
  };

  const handleTaskClick = (task: Task, e: React.MouseEvent) => {
    e.stopPropagation();
    setSelectedTask(task);
  };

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
        dueDate: newTaskDueDate ? new Date(`${newTaskDueDate}T00:00:00.000Z`).toISOString() : undefined,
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
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-4">
              <button
                onClick={() => router.push(`/portal/projects/${projectId}`)}
                className="p-2 hover:bg-[var(--task-hover)] rounded-lg"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <div>
                <h1 className="text-xl font-bold text-[var(--task-text)]">Calendar View</h1>
                <p className="text-sm text-[var(--task-text-secondary)]">
                  {tasks.length} tasks
                </p>
              </div>
            </div>
            <Button onClick={() => setShowCreateModal(true)}>
              <Plus className="w-4 h-4" />
              Add Task
            </Button>
          </div>

          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-[var(--task-text)]">
              {format(currentMonth, 'MMMM yyyy')}
            </h2>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setCurrentMonth(subMonths(currentMonth, 1))}
                className="p-2 hover:bg-[var(--task-hover)] rounded-lg"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                onClick={() => setCurrentMonth(new Date())}
                className="px-3 py-1 text-sm hover:bg-[var(--task-hover)] rounded-lg"
              >
                Today
              </button>
              <button
                onClick={() => setCurrentMonth(addMonths(currentMonth, 1))}
                className="p-2 hover:bg-[var(--task-hover)] rounded-lg"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>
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
          <div className="bg-white rounded-xl border border-[var(--task-border)]">
            <div className="grid grid-cols-7 border-b">
              {weekDays.map(day => (
                <div key={day} className="px-2 py-3 text-center text-sm font-medium text-[var(--task-text-secondary)]">
                  {day}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7">
              {days.map((day, idx) => {
                const dateKey = format(day, 'yyyy-MM-dd');
                const dayTasks = tasksByDate[dateKey] || [];
                const isCurrentMonth = isSameMonth(day, currentMonth);
                const isDayToday = isToday(day);

                return (
                  <div
                    key={idx}
                    onClick={() => handleDateClick(day)}
                    className={cn(
                      'min-h-[120px] p-2 border-r border-b border-[var(--task-border)] cursor-pointer hover:bg-[var(--task-hover)] transition-colors',
                      !isCurrentMonth && 'bg-[var(--task-bg-secondary)]'
                    )}
                  >
                    <div className={cn(
                      'text-sm mb-1',
                      isDayToday ? 'font-bold text-[var(--task-primary)]' :
                      isCurrentMonth ? 'text-[var(--task-text)]' : 'text-[var(--task-text-secondary)]'
                    )}>
                      {format(day, 'd')}
                    </div>
                    <div className="space-y-1">
                      {dayTasks.slice(0, 3).map(task => (
                        <div
                          key={task.id}
                          onClick={(e) => handleTaskClick(task, e)}
                          className={cn(
                            'text-xs p-1 rounded truncate hover:opacity-80',
                            task.status === 'DONE' ? 'bg-green-100 text-green-700' :
                            task.status === 'IN_PROGRESS' ? 'bg-blue-100 text-blue-700' :
                            'bg-gray-100 text-gray-700'
                          )}
                        >
                          {task.title}
                        </div>
                      ))}
                      {dayTasks.length > 3 && (
                        <div className="text-xs text-[var(--task-text-secondary)]">
                          +{dayTasks.length - 3} more
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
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

      <Modal
        isOpen={!!selectedTask}
        onClose={() => setSelectedTask(null)}
        title="Task Details"
        size="md"
      >
        {selectedTask && (
          <div className="space-y-4">
            <div>
              <h3 className="text-lg font-semibold text-[var(--task-text)]">{selectedTask.title}</h3>
              {selectedTask.description && (
                <p className="text-sm text-[var(--task-text-secondary)] mt-1">{selectedTask.description}</p>
              )}
            </div>
            
            <div className="flex items-center gap-4">
              <span className={cn('text-xs px-2 py-0.5 rounded', 
                selectedTask.status === 'DONE' ? 'bg-green-100 text-green-700' :
                selectedTask.status === 'IN_PROGRESS' ? 'bg-blue-100 text-blue-700' :
                'bg-gray-100 text-gray-700'
              )}>
                {selectedTask.status}
              </span>
              <span className={cn('text-xs px-2 py-0.5 rounded',
                selectedTask.priority === 'URGENT' ? 'bg-red-100 text-red-700' :
                selectedTask.priority === 'HIGH' ? 'bg-orange-100 text-orange-700' :
                selectedTask.priority === 'MEDIUM' ? 'bg-blue-100 text-blue-700' :
                'bg-gray-100 text-gray-700'
              )}>
                {selectedTask.priority}
              </span>
            </div>

            {selectedTask.dueDate && (
              <div className="flex items-center gap-2 text-sm text-[var(--task-text-secondary)]">
                <Clock className="w-4 h-4" />
                Due: {formatDate(selectedTask.dueDate)}
              </div>
            )}

            {selectedTask.assignee && (
              <div className="flex items-center gap-2">
                <Avatar src={selectedTask.assignee.profileImageUrl} name={selectedTask.assignee.email} size="sm" />
                <span className="text-sm text-[var(--task-text-secondary)]">{selectedTask.assignee.email}</span>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
