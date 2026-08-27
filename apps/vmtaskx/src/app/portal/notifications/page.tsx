'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
  Bell,
  Check,
  Trash2,
  Clock,
  User,
  Calendar,
  MessageSquare,
  AlertCircle,
} from 'lucide-react';
import { useAuth } from '@/lib/hooks';
import { readAuthToken } from '@/lib/auth';
import { Button, LoadingSpinner } from '@/components/ui';
import { cn, formatRelativeTime } from '@/lib/utils';

type Notification = {
  id: string;
  type: 'task_assigned' | 'task_due' | 'comment' | 'status_change' | 'mention';
  title: string;
  message: string;
  taskId?: string;
  userId?: string;
  read: boolean;
  createdAt: string;
};

const API_URL = process.env.NEXT_PUBLIC_API_URL || '/api';

export default function NotificationsPage() {
  const router = useRouter();
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | 'unread'>('all');

  useEffect(() => {
    if (authLoading) return;
    if (!isAuthenticated) {
      router.push('/auth/login');
      return;
    }
    loadNotifications();
  }, [isAuthenticated, authLoading]);

  const loadNotifications = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const token = readAuthToken();
      const response = await fetch(`${API_URL}/notifications?limit=100`, {
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });
      
      if (!response.ok) {
        throw new Error('Failed to load notifications');
      }
      
      const data = await response.json();
      setNotifications(data.data || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load notifications');
    } finally {
      setIsLoading(false);
    }
  };

  const markAsRead = async (notificationId: string) => {
    try {
      const token = readAuthToken();
      await fetch(`${API_URL}/notifications/${notificationId}/read`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });
      
      setNotifications(notifications.map(n =>
        n.id === notificationId ? { ...n, read: true } : n
      ));
    } catch (err) {
      console.error('Failed to mark as read:', err);
    }
  };

  const markAllAsRead = async () => {
    try {
      const token = readAuthToken();
      await fetch(`${API_URL}/notifications/read-all`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });
      
      setNotifications(notifications.map(n => ({ ...n, read: true })));
    } catch (err) {
      console.error('Failed to mark all as read:', err);
    }
  };

  const deleteNotification = async (notificationId: string) => {
    try {
      const token = readAuthToken();
      await fetch(`${API_URL}/notifications/${notificationId}`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });
      
      setNotifications(notifications.filter(n => n.id !== notificationId));
    } catch (err) {
      console.error('Failed to delete notification:', err);
    }
  };

  const filteredNotifications = notifications.filter(n =>
    filter === 'all' ? true : !n.read
  );

  const unreadCount = notifications.filter(n => !n.read).length;

  const getNotificationIcon = (type: string) => {
    switch (type) {
      case 'task_assigned':
        return <User className="w-5 h-5 text-blue-600" />;
      case 'task_due':
        return <Clock className="w-5 h-5 text-orange-600" />;
      case 'comment':
        return <MessageSquare className="w-5 h-5 text-green-600" />;
      case 'status_change':
        return <AlertCircle className="w-5 h-5 text-purple-600" />;
      default:
        return <Bell className="w-5 h-5 text-gray-600" />;
    }
  };

  if (authLoading || !isAuthenticated) {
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
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-[var(--task-text)]">Notifications</h1>
              <p className="text-sm text-[var(--task-text-secondary)] mt-1">
                {unreadCount} unread notification{unreadCount !== 1 ? 's' : ''}
              </p>
            </div>
            {unreadCount > 0 && (
              <Button variant="outline" onClick={markAllAsRead}>
                <Check className="w-4 h-4" />
                Mark All Read
              </Button>
            )}
          </div>

          <div className="flex gap-2 mt-4">
            <button
              onClick={() => setFilter('all')}
              className={cn(
                'px-3 py-1.5 rounded-lg text-sm font-medium',
                filter === 'all'
                  ? 'bg-[var(--task-primary)] text-white'
                  : 'bg-white text-[var(--task-text)] hover:bg-[var(--task-hover)]'
              )}
            >
              All
            </button>
            <button
              onClick={() => setFilter('unread')}
              className={cn(
                'px-3 py-1.5 rounded-lg text-sm font-medium relative',
                filter === 'unread'
                  ? 'bg-[var(--task-primary)] text-white'
                  : 'bg-white text-[var(--task-text)] hover:bg-[var(--task-hover)]'
              )}
            >
              Unread
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 text-white text-xs rounded-full flex items-center justify-center">
                  {unreadCount}
                </span>
              )}
            </button>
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
        ) : filteredNotifications.length === 0 ? (
          <div className="text-center py-12">
            <Bell className="w-12 h-12 text-[var(--task-text-secondary)] mx-auto mb-4" />
            <h3 className="text-lg font-medium text-[var(--task-text)]">No notifications</h3>
            <p className="text-[var(--task-text-secondary)] mt-1">
              {filter === 'unread' ? 'All caught up!' : 'You have no notifications yet'}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredNotifications.map(notification => (
              <div
                key={notification.id}
                className={cn(
                  'bg-white rounded-xl border p-4 hover:border-[var(--task-primary)] transition-colors',
                  !notification.read && 'border-[var(--task-primary)] border-l-4'
                )}
              >
                <div className="flex items-start gap-4">
                  <div className="flex-shrink-0">
                    {getNotificationIcon(notification.type)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <h4 className="font-medium text-[var(--task-text)]">
                          {notification.title}
                        </h4>
                        <p className="text-sm text-[var(--task-text-secondary)] mt-1">
                          {notification.message}
                        </p>
                        <p className="text-xs text-[var(--task-text-secondary)] mt-2">
                          {formatRelativeTime(notification.createdAt)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        {!notification.read && (
                          <button
                            onClick={() => markAsRead(notification.id)}
                            className="p-1 text-[var(--task-primary)] hover:bg-[var(--task-hover)] rounded"
                            title="Mark as read"
                          >
                            <Check className="w-4 h-4" />
                          </button>
                        )}
                        <button
                          onClick={() => deleteNotification(notification.id)}
                          className="p-1 text-red-500 hover:bg-red-50 rounded"
                          title="Delete"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                    {notification.taskId && (
                      <button
                        onClick={() => router.push(`/portal/tasks?id=${notification.taskId}`)}
                        className="mt-2 text-sm text-[var(--task-primary)] hover:underline"
                      >
                        View task →
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}


