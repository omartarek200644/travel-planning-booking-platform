'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { apiFetch } from '@/lib/api';
import styles from './navbar.module.css';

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

function formatDate(value?: string) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

export default function NotificationsBell() {
  const [open, setOpen] = useState(false);
  const [count, setCount] = useState(0);
  const [items, setItems] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  const loadCount = useCallback(() => {
    apiFetch<{ count: number }>('/notifications/unread-count')
      .then((data) => setCount(data.count))
      .catch(() => setCount(0));
  }, []);

  const loadList = useCallback(() => {
    setLoading(true);
    setError(false);
    apiFetch<NotificationList>('/notifications?limit=10')
      .then((data) => setItems(data.notifications))
      .catch(() => {
        setItems([]);
        setError(true);
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    loadCount();
    const timer = setInterval(loadCount, 30000);
    return () => clearInterval(timer);
  }, [loadCount]);

  // Close the dropdown on outside click or Escape.
  useEffect(() => {
    if (!open) return;

    function handlePointerDown(event: MouseEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false);
    }

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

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
    <div ref={wrapperRef} className={styles.notificationWrapper}>
      <button
        type="button"
        onClick={toggle}
        className="relative hover:underline"
        aria-label="Notifications"
        aria-haspopup="true"
        aria-expanded={open}
      >
        Notifications
        {count > 0 && (
          <span className="ml-1 rounded-full bg-red-600 px-2 text-xs text-white">
            {count}
          </span>
        )}
      </button>

      {open && (
        <div className={styles.notificationDropdown} role="region" aria-label="Notifications">
          <div className={styles.notificationHeader}>
            <h3>Notifications</h3>
            {count > 0 && (
              <button type="button" onClick={markAllRead} className={styles.markAllButton}>
                Mark all as read
              </button>
            )}
          </div>

          {loading && <p className={styles.notificationEmpty}>Loading...</p>}

          {!loading && error && (
            <p className={styles.notificationError}>Could not load notifications. Try again.</p>
          )}

          {!loading && !error && items.length === 0 && (
            <p className={styles.notificationEmpty}>You have no notifications yet.</p>
          )}

          {!loading && items.length > 0 && (
            <ul className={styles.notificationList}>
              {items.map((n) => (
                <li
                  key={n._id}
                  className={`${styles.notificationItem} ${
                    n.isRead ? '' : styles.unreadNotification
                  }`}
                >
                  <span className={styles.notificationTitle}>{n.title}</span>
                  <span className={styles.notificationMessage}>{n.message}</span>
                  {n.createdAt && (
                    <span className={styles.notificationDate}>{formatDate(n.createdAt)}</span>
                  )}
                  {!n.isRead && (
                    <button
                      type="button"
                      onClick={() => markRead(n._id)}
                      className={styles.markAllButton}
                    >
                      Mark as read
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}