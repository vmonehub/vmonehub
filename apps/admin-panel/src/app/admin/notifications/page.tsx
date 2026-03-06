'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { GlassCard } from '@/components/ui/GlassCard';
import { Button } from '@/components/ui/Button';
import { CardGridSkeleton, Skeleton } from '@/components/common/Skeleton';

type AppNotification = {
  id: string;
  kind: 'TENANT_CREATED' | 'PAYMENT_PENDING' | 'PAYMENT_RECEIVED';
  title: string;
  message: string;
  entityType?: string | null;
  entityId?: string | null;
  metadata?: Record<string, any> | null;
  isRead: boolean;
  readAt?: string | null;
  createdAt: string;
};

export default function AdminNotificationsPage() {
  const router = useRouter();
  const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
  const [loading, setLoading] = useState(true);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [total, setTotal] = useState(0);
  const [marking, setMarking] = useState(false);

  const dispatchNotificationUpdate = () => {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('notifications:updated'));
    }
  };

  const getToken = () =>
    typeof window !== 'undefined' ? localStorage.getItem('token') : null;

  const loadNotifications = async () => {
    const token = getToken();
    if (!token) {
      router.push('/admin/login');
      return null;
    }

    const res = await fetch(`${API_URL}/notifications?includeRead=true&limit=200`, {
      cache: 'no-store',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    if (!res.ok) {
      throw new Error('Failed to load notifications');
    }

    const data = await res.json();
    const items = Array.isArray(data?.items) ? data.items : [];
    const unread = Number(data?.unreadCount || 0);
    const totalRows = Number(data?.total || 0);
    setNotifications(items);
    setUnreadCount(unread);
    setTotal(totalRows);
    return { items, unread, total: totalRows };
  };

  const markAsRead = async (id: string) => {
    const token = getToken();
    if (!token) return;

    const res = await fetch(`${API_URL}/notifications/${id}/read`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
    if (!res.ok) return;

    const data = await res.json().catch(() => null);
    const updated = Boolean(data?.updated);
    const unreadFromApi = Number(data?.unreadCount);

    if (updated) {
      setNotifications((prev) =>
        prev.map((item) =>
          item.id === id ? { ...item, isRead: true, readAt: new Date().toISOString() } : item,
        ),
      );
    }

    if (Number.isFinite(unreadFromApi)) {
      setUnreadCount(Math.max(0, unreadFromApi));
    } else if (updated) {
      setUnreadCount((prev) => Math.max(0, prev - 1));
    }

    dispatchNotificationUpdate();
  };

  const markAllAsRead = async () => {
    const token = getToken();
    if (!token) return;

    setMarking(true);
    try {
      const res = await fetch(`${API_URL}/notifications/read-all`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      if (!res.ok) return;

      const data = await res.json().catch(() => null);
      const unreadFromApi = Number(data?.unreadCount);

      setNotifications((prev) => prev.map((item) => ({ ...item, isRead: true, readAt: new Date().toISOString() })));
      setUnreadCount(Number.isFinite(unreadFromApi) ? Math.max(0, unreadFromApi) : 0);
      dispatchNotificationUpdate();
    } finally {
      setMarking(false);
    }
  };

  useEffect(() => {
    let active = true;
    const run = async () => {
      try {
        await loadNotifications();
      } catch (error) {
        console.error(error);
      } finally {
        if (active) setLoading(false);
      }
    };
    void run();
    return () => {
      active = false;
    };
  }, [API_URL]);

  const summary = useMemo(
    () => ({
      total,
      unread: unreadCount,
      paymentUpdates: notifications.filter(
        (n) => n.kind === 'PAYMENT_PENDING' || n.kind === 'PAYMENT_RECEIVED',
      ).length,
    }),
    [notifications, total, unreadCount],
  );

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-9 w-72" />
        <CardGridSkeleton cards={3} />
        <GlassCard variant="cosmos">
          <Skeleton className="h-12 w-full mb-3" />
          <Skeleton className="h-12 w-full mb-3" />
          <Skeleton className="h-12 w-full" />
        </GlassCard>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold admin-section-title">Admin Notifications</h1>
          <p className="admin-section-subtitle">
            Tenant onboarding and payment lifecycle updates.
          </p>
        </div>
        <Button variant="cosmos" onClick={markAllAsRead} disabled={marking || unreadCount === 0}>
          {marking ? 'Marking...' : 'Mark All Read'}
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <GlassCard variant="cosmos">
          <p className="text-xs uppercase font-semibold tracking-wide text-[var(--text-secondary)]">
            Total
          </p>
          <p className="mt-2 text-3xl font-bold text-[var(--text-primary)]">{summary.total}</p>
        </GlassCard>
        <GlassCard variant="cosmos">
          <p className="text-xs uppercase font-semibold tracking-wide text-[var(--text-secondary)]">
            Unread
          </p>
          <p className="mt-2 text-3xl font-bold text-[var(--text-primary)]">{summary.unread}</p>
        </GlassCard>
        <GlassCard variant="cosmos">
          <p className="text-xs uppercase font-semibold tracking-wide text-[var(--text-secondary)]">
            Payment Updates
          </p>
          <p className="mt-2 text-3xl font-bold text-[var(--text-primary)]">{summary.paymentUpdates}</p>
        </GlassCard>
      </div>

      <GlassCard variant="cosmos">
        {notifications.length === 0 ? (
          <p className="text-sm italic text-[var(--text-muted)]">No notification updates yet.</p>
        ) : (
          <div className="space-y-3">
            {notifications.map((item) => (
              <div
                key={item.id}
                onClick={() => {
                  if (!item.isRead) {
                    void markAsRead(item.id);
                  }
                }}
                className="w-full text-left rounded-xl border p-4 flex flex-col md:flex-row md:items-center md:justify-between gap-2 cursor-pointer"
                style={{
                  borderColor: item.isRead ? 'var(--card-border)' : 'rgba(59,130,246,0.45)',
                  backgroundColor: item.isRead ? 'var(--glass-bg)' : 'rgba(59,130,246,0.08)',
                }}
              >
                <div>
                  <p className="font-semibold text-[var(--text-primary)]">
                    {item.title}
                    {!item.isRead ? ' · Unread' : ''}
                  </p>
                  <p className="text-sm text-[var(--text-secondary)]">{item.message}</p>
                  <p className="text-xs text-[var(--text-muted)] mt-1">
                    {new Date(item.createdAt).toLocaleString('en-IN')}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-xs font-semibold text-[var(--text-secondary)]">{item.kind}</p>
                  {item.entityType === 'TENANT' && item.entityId && (
                    <Button
                      variant="secondary"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (!item.isRead) {
                          void markAsRead(item.id);
                        }
                        router.push(`/admin/tenants/${item.entityId}`);
                      }}
                    >
                      Open Tenant
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </GlassCard>
    </div>
  );
}
