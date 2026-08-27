'use client';

import { useState, useEffect, useCallback } from 'react';
import { X, Check, Plus, Trash2, Clock, Paperclip, MessageSquare, Calendar, User } from 'lucide-react';
import { useSubtasks, useAttachments, useTimeEntries, useTaskComments, useTaskActivity } from '@/lib/hooks';
import type { Task, TaskComment, TaskActivity } from '@/lib/types';
import { Button, Input, Modal } from '@/components/ui';
import { format } from 'date-fns';

interface TaskDetailModalProps {
  task: any;
  open: boolean;
  onClose: () => void;
  onUpdate: (taskId: string, data: any) => Promise<void>;
  refreshTasks?: () => void;
}

type TabType = 'subtasks' | 'attachments' | 'time' | 'comments' | 'activity';

export default function TaskDetailModal({ task, open, onClose, onUpdate, refreshTasks }: TaskDetailModalProps) {
  const [activeTab, setActiveTab] = useState<TabType>('subtasks');
  const [newSubtask, setNewSubtask] = useState('');
  const [newComment, setNewComment] = useState('');
  const [timeMinutes, setTimeMinutes] = useState('');
  const [timeDescription, setTimeDescription] = useState('');
  const [attachmentUrl, setAttachmentUrl] = useState('');
  const [attachmentName, setAttachmentName] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const {
    subtasks,
    isLoading: loadingSubtasks,
    loadSubtasks,
    createSubtask,
    updateSubtask,
    deleteSubtask,
  } = useSubtasks(task?.id || '');

  const {
    attachments,
    isLoading: loadingAttachments,
    loadAttachments,
    createAttachment,
    deleteAttachment,
  } = useAttachments(task?.id || '');

  const {
    timeEntries,
    isLoading: loadingTime,
    loadTimeEntries,
    createTimeEntry,
    deleteTimeEntry,
  } = useTimeEntries(task?.id || '');

  const {
    comments,
    isLoading: loadingComments,
    loadComments,
    addComment,
    deleteComment,
  } = useTaskComments(task?.id || '');

  const {
    activities,
    isLoading: loadingActivity,
    loadActivities,
  } = useTaskActivity(task?.id || '');

  useEffect(() => {
    if (task?.id && open) {
      loadSubtasks();
      loadAttachments();
      loadTimeEntries();
      loadComments();
      loadActivities();
    }
  }, [task?.id, open, loadSubtasks, loadAttachments, loadTimeEntries, loadComments, loadActivities]);

  const handleToggleSubtask = async (subtaskId: string, completed: boolean) => {
    try {
      await updateSubtask(subtaskId, { completed: !completed });
    } catch (err) {
      console.error('Failed to toggle subtask:', err);
    }
  };

  const handleAddSubtask = async () => {
    if (!newSubtask.trim()) return;
    try {
      await createSubtask({ title: newSubtask.trim() });
      setNewSubtask('');
    } catch (err) {
      console.error('Failed to add subtask:', err);
    }
  };

  const handleDeleteSubtask = async (subtaskId: string) => {
    try {
      await deleteSubtask(subtaskId);
    } catch (err) {
      console.error('Failed to delete subtask:', err);
    }
  };

  const handleAddComment = async () => {
    if (!newComment.trim()) return;
    try {
      await addComment({ content: newComment.trim() });
      setNewComment('');
    } catch (err) {
      console.error('Failed to add comment:', err);
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    try {
      await deleteComment(commentId);
    } catch (err) {
      console.error('Failed to delete comment:', err);
    }
  };

  const handleLogTime = async () => {
    const minutes = parseInt(timeMinutes, 10);
    if (isNaN(minutes) || minutes <= 0) return;
    try {
      await createTimeEntry({ minutes, description: timeDescription.trim() });
      setTimeMinutes('');
      setTimeDescription('');
    } catch (err) {
      console.error('Failed to log time:', err);
    }
  };

  const handleDeleteTimeEntry = async (entryId: string) => {
    try {
      await deleteTimeEntry(entryId);
    } catch (err) {
      console.error('Failed to delete time entry:', err);
    }
  };

  const handleAddAttachment = async () => {
    if (!attachmentUrl.trim() || !attachmentName.trim()) return;
    try {
      await createAttachment({
        url: attachmentUrl.trim(),
        filename: attachmentName.trim(),
      });
      setAttachmentUrl('');
      setAttachmentName('');
    } catch (err) {
      console.error('Failed to add attachment:', err);
    }
  };

  const handleDeleteAttachment = async (attachmentId: string) => {
    try {
      await deleteAttachment(attachmentId);
    } catch (err) {
      console.error('Failed to delete attachment:', err);
    }
  };

  const formatTime = (minutes: number) => {
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return hours > 0 ? `${hours}h ${mins}m` : `${mins}m`;
  };

  const getActivityIcon = (action: string) => {
    switch (action) {
      case 'TASK_CREATED':
        return '➕';
      case 'STATUS_CHANGED':
        return '🔄';
      case 'ASSIGNEE_CHANGED':
        return '👤';
      case 'TASK_UPDATED':
        return '✏️';
      case 'COMMENT_ADDED':
        return '💬';
      default:
        return '📝';
    }
  };

  const getStatusLabel = (status: string) => {
    const labels: Record<string, string> = {
      TODO: 'To Do',
      IN_PROGRESS: 'In Progress',
      DONE: 'Done',
    };
    return labels[status] || status;
  };

  if (!task) return null;

  const completedSubtasks = subtasks.filter(s => s.completed).length;

  return (
    <Modal isOpen={open} onClose={onClose} size="xl">
      <div className="flex flex-col h-[80vh]">
        {/* Header */}
        <div className="flex items-start justify-between pb-4 border-b">
          <div className="flex-1">
            <h2 className="text-xl font-semibold text-[var(--text)]">{task.title}</h2>
            {task.description && (
              <p className="text-sm text-[var(--muted)] mt-1">{task.description}</p>
            )}
          </div>
          <button onClick={onClose} className="p-1 hover:bg-[var(--hover)] rounded">
            <X size={20} />
          </button>
        </div>

        {/* Task Meta */}
        <div className="flex gap-4 py-3 border-b text-sm">
          <span className={`px-2 py-1 rounded ${
            task.status === 'DONE' ? 'bg-green-100 text-green-700' :
            task.status === 'IN_PROGRESS' ? 'bg-blue-100 text-blue-700' :
            'bg-gray-100 text-gray-700'
          }`}>
            {getStatusLabel(task.status)}
          </span>
          <span className={`px-2 py-1 rounded ${
            task.priority === 'HIGH' || task.priority === 'URGENT' ? 'bg-red-100 text-red-700' :
            task.priority === 'MEDIUM' ? 'bg-blue-100 text-blue-700' :
            'bg-gray-100 text-gray-700'
          }`}>
            {task.priority}
          </span>
          {task.dueDate && (
            <span className="flex items-center gap-1 text-[var(--muted)]">
              <Calendar size={14} />
              {format(new Date(task.dueDate), 'MMM d, yyyy')}
            </span>
          )}
          {task.assignee && (
            <span className="flex items-center gap-1 text-[var(--muted)]">
              <User size={14} />
              {task.assignee.name || task.assignee.email}
            </span>
          )}
        </div>

        {/* Tabs */}
        <div className="flex gap-1 py-2 border-b overflow-x-auto">
          <button
            onClick={() => setActiveTab('subtasks')}
            className={`px-3 py-1.5 rounded text-sm font-medium whitespace-nowrap ${
              activeTab === 'subtasks'
                ? 'bg-[var(--primary)] text-white'
                : 'text-[var(--muted)] hover:bg-[var(--hover)]'
            }`}
          >
            Subtasks ({completedSubtasks}/{subtasks.length})
          </button>
          <button
            onClick={() => setActiveTab('attachments')}
            className={`px-3 py-1.5 rounded text-sm font-medium whitespace-nowrap ${
              activeTab === 'attachments'
                ? 'bg-[var(--primary)] text-white'
                : 'text-[var(--muted)] hover:bg-[var(--hover)]'
            }`}
          >
            Attachments ({attachments.length})
          </button>
          <button
            onClick={() => setActiveTab('time')}
            className={`px-3 py-1.5 rounded text-sm font-medium whitespace-nowrap ${
              activeTab === 'time'
                ? 'bg-[var(--primary)] text-white'
                : 'text-[var(--muted)] hover:bg-[var(--hover)]'
            }`}
          >
            Time ({formatTime(timeEntries.reduce((sum, e) => sum + e.minutes, 0))})
          </button>
          <button
            onClick={() => setActiveTab('comments')}
            className={`px-3 py-1.5 rounded text-sm font-medium whitespace-nowrap ${
              activeTab === 'comments'
                ? 'bg-[var(--primary)] text-white'
                : 'text-[var(--muted)] hover:bg-[var(--hover)]'
            }`}
          >
            Comments ({comments.length})
          </button>
          <button
            onClick={() => setActiveTab('activity')}
            className={`px-3 py-1.5 rounded text-sm font-medium whitespace-nowrap ${
              activeTab === 'activity'
                ? 'bg-[var(--primary)] text-white'
                : 'text-[var(--muted)] hover:bg-[var(--hover)]'
            }`}
          >
            Activity
          </button>
        </div>

        {/* Tab Content */}
        <div className="flex-1 overflow-y-auto py-4">
          {/* Subtasks Tab */}
          {activeTab === 'subtasks' && (
            <div className="space-y-3">
              <div className="flex gap-2">
                <Input
                  value={newSubtask}
                  onChange={(e) => setNewSubtask(e.target.value)}
                  placeholder="Add a subtask..."
                  onKeyDown={(e) => e.key === 'Enter' && handleAddSubtask()}
                  className="flex-1"
                />
                <Button onClick={handleAddSubtask} size="sm">
                  <Plus size={16} />
                </Button>
              </div>
              {loadingSubtasks ? (
                <p className="text-sm text-[var(--muted)]">Loading...</p>
              ) : subtasks.length === 0 ? (
                <p className="text-sm text-[var(--muted)]">No subtasks yet</p>
              ) : (
                <ul className="space-y-2">
                  {subtasks.map((subtask) => (
                    <li key={subtask.id} className="flex items-center gap-3 p-2 rounded hover:bg-[var(--hover)]">
                      <button
                        onClick={() => handleToggleSubtask(subtask.id, subtask.completed)}
                        className={`w-5 h-5 rounded border flex items-center justify-center ${
                          subtask.completed
                            ? 'bg-[var(--primary)] border-[var(--primary)] text-white'
                            : 'border-[var(--border)]'
                        }`}
                      >
                        {subtask.completed && <Check size={14} />}
                      </button>
                      <span className={`flex-1 text-sm ${subtask.completed ? 'line-through text-[var(--muted)]' : ''}`}>
                        {subtask.title}
                      </span>
                      <button
                        onClick={() => handleDeleteSubtask(subtask.id)}
                        className="p-1 text-red-500 hover:bg-red-50 rounded"
                      >
                        <Trash2 size={14} />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {/* Attachments Tab */}
          {activeTab === 'attachments' && (
            <div className="space-y-3">
              <div className="flex gap-2">
                <Input
                  value={attachmentName}
                  onChange={(e) => setAttachmentName(e.target.value)}
                  placeholder="Filename"
                  className="flex-1"
                />
                <Input
                  value={attachmentUrl}
                  onChange={(e) => setAttachmentUrl(e.target.value)}
                  placeholder="URL"
                  className="flex-1"
                />
                <Button onClick={handleAddAttachment} size="sm">
                  <Plus size={16} />
                </Button>
              </div>
              {loadingAttachments ? (
                <p className="text-sm text-[var(--muted)]">Loading...</p>
              ) : attachments.length === 0 ? (
                <p className="text-sm text-[var(--muted)]">No attachments yet</p>
              ) : (
                <ul className="space-y-2">
                  {attachments.map((attachment) => (
                    <li key={attachment.id} className="flex items-center gap-3 p-2 rounded hover:bg-[var(--hover)]">
                      <Paperclip size={16} className="text-[var(--muted)]" />
                      <a
                        href={attachment.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex-1 text-sm text-[var(--primary)] hover:underline"
                      >
                        {attachment.filename}
                      </a>
                      <button
                        onClick={() => handleDeleteAttachment(attachment.id)}
                        className="p-1 text-red-500 hover:bg-red-50 rounded"
                      >
                        <Trash2 size={14} />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {/* Time Tab */}
          {activeTab === 'time' && (
            <div className="space-y-4">
              <div className="flex gap-2 items-end">
                <div className="flex-1">
                  <label className="text-xs text-[var(--muted)]">Minutes</label>
                  <Input
                    type="number"
                    value={timeMinutes}
                    onChange={(e) => setTimeMinutes(e.target.value)}
                    placeholder="60"
                    min="1"
                  />
                </div>
                <div className="flex-1">
                  <label className="text-xs text-[var(--muted)]">Description (optional)</label>
                  <Input
                    value={timeDescription}
                    onChange={(e) => setTimeDescription(e.target.value)}
                    placeholder="What did you work on?"
                  />
                </div>
                <Button onClick={handleLogTime}>
                  <Clock size={16} />
                </Button>
              </div>
              {loadingTime ? (
                <p className="text-sm text-[var(--muted)]">Loading...</p>
              ) : timeEntries.length === 0 ? (
                <p className="text-sm text-[var(--muted)]">No time logged yet</p>
              ) : (
                <ul className="space-y-2">
                  {timeEntries.map((entry) => (
                    <li key={entry.id} className="flex items-center gap-3 p-2 rounded hover:bg-[var(--hover)]">
                      <Clock size={16} className="text-[var(--muted)]" />
                      <span className="flex-1 text-sm">
                        {formatTime(entry.minutes)}
                        {entry.description && <span className="text-[var(--muted)] ml-2">- {entry.description}</span>}
                      </span>
                      <span className="text-xs text-[var(--muted)]">
                        {format(new Date(entry.startedAt), 'MMM d, h:mm a')}
                      </span>
                      <button
                        onClick={() => handleDeleteTimeEntry(entry.id)}
                        className="p-1 text-red-500 hover:bg-red-50 rounded"
                      >
                        <Trash2 size={14} />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {/* Comments Tab */}
          {activeTab === 'comments' && (
            <div className="space-y-3">
              <div className="flex gap-2">
                <Input
                  value={newComment}
                  onChange={(e) => setNewComment(e.target.value)}
                  placeholder="Add a comment..."
                  onKeyDown={(e) => e.key === 'Enter' && handleAddComment()}
                  className="flex-1"
                />
                <Button onClick={handleAddComment}>
                  <MessageSquare size={16} />
                </Button>
              </div>
              {loadingComments ? (
                <p className="text-sm text-[var(--muted)]">Loading...</p>
              ) : comments.length === 0 ? (
                <p className="text-sm text-[var(--muted)]">No comments yet</p>
              ) : (
                <ul className="space-y-3">
                  {comments.map((comment) => (
                    <li key={comment.id} className="p-3 rounded bg-[var(--hover)]">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-sm font-medium text-[var(--text)]">
                          {comment.user?.name || comment.user?.email || 'User'}
                        </span>
                        <button
                          onClick={() => handleDeleteComment(comment.id)}
                          className="p-1 text-red-500 hover:bg-red-50 rounded"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                      <p className="text-sm text-[var(--text)]">{comment.content}</p>
                      <p className="text-xs text-[var(--muted)] mt-1">
                        {format(new Date(comment.createdAt), 'MMM d, yyyy h:mm a')}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {/* Activity Tab */}
          {activeTab === 'activity' && (
            <div className="space-y-2">
              {loadingActivity ? (
                <p className="text-sm text-[var(--muted)]">Loading...</p>
              ) : activities.length === 0 ? (
                <p className="text-sm text-[var(--muted)]">No activity yet</p>
              ) : (
                <ul className="space-y-2">
                  {activities.map((activity) => (
                    <li key={activity.id} className="flex items-start gap-3 p-2 rounded hover:bg-[var(--hover)]">
                      <span className="text-lg">{getActivityIcon(activity.action)}</span>
                      <div className="flex-1">
                        <p className="text-sm text-[var(--text)]">
                          {activity.action.replace(/_/g, ' ').toLowerCase()}
                          {activity.toValue && <span className="font-medium">: {activity.toValue}</span>}
                        </p>
                        <p className="text-xs text-[var(--muted)]">
                          {format(new Date(activity.createdAt), 'MMM d, yyyy h:mm a')}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}