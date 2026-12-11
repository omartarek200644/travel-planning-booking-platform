'use client';

import { useCallback, useEffect, useState } from 'react';
import { apiFetch } from '@/lib/api';

type AppNotification = {
  _id: string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt?: string;
};

type NotificationList = {
  notifications: AppNotification[];
  total: number;
  page: number;
  limit: number;
};

export default function NotificationsBell() {
  const [open, setOpen] = useState(false);
  const [count, setCount] = useState(0);
  const [items, setItems] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(false);

  const loadCount = useCallback(() => {
    apiFetch<{ count: number }>('/notifications/unread-count')
      .then((data) => setCount(data.count))
      .catch(() => setCount(0));
  }, []);

  const loadList = useCallback(() => {
    setLoading(true);
    apiFetch<NotificationList>('/notifications?limit=10')
      .then((data) => setItems(data.notifications))
      .catch(() => setItems([]))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    loadCount();
    const timer = setInterval(loadCount, 30000);
    return () => clearInterval(timer);
  }, [loadCount]);

  function toggle() {
    const next = !open;
    setOpen(next);
    if (next) loadList();
  }

  async function markRead(id: string) {
    await apiFetch(`/notifications/${id}/read`, { method: 'PATCH' }).catch(() => null);
    loadList();
    loadCount();
  }

  async function markAllRead() {
    await apiFetch('/notifications/read-all', { method: 'PATCH' }).catch(() => null);
    loadList();
    loadCount();
  }

  return (
    <div className="relative">
      <button onClick={toggle} className="relative hover:underline" aria-label="Notifications">
        Notifications
        {count > 0 && (
          <span className="ml-1 rounded-full bg-red-600 px-2 text-xs text-white">
            {count}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 z-10 mt-2 w-80 border bg-black p-3 space-y-2 text-sm">
          <div className="flex justify-between items-center">
            <p className="font-semibold">Notifications</p>
            {count > 0 && (
              <button onClick={markAllRead} className="underline">
                Mark all as read
              </button>
            )}
          </div>

          {loading && <p>Loading...</p>}
          {!loading && items.length === 0 && (
            <p className="text-gray-400">No notifications.</p>
          )}

          <ul className="space-y-2 max-h-80 overflow-y-auto">
            {items.map((n) => (
              <li key={n._id} className={`border p-2 ${n.isRead ? 'opacity-60' : ''}`}>
                <p className="font-semibold">{n.title}</p>
                <p>{n.message}</p>
                {!n.isRead && (
                  <button onClick={() => markRead(n._id)} className="underline text-xs">
                    Mark as read
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}