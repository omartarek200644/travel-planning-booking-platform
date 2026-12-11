
'use client';

import Link from 'next/link';
import { useAuth } from '@/lib/auth-context';
import { useState, useEffect, useCallback } from 'react';
import styles from './navbar.module.css';

interface Notification {
  _id: string;
  type: string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
  data?: {
    postId?: string;
    [key: string]: unknown;
  };
}

const API_URL =
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000/api';

export default function Navbar() {
  const { user, logout, loading } = useAuth();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notificationsLoading, setNotificationsLoading] = useState(false);
  const [notificationError, setNotificationError] = useState('');

  const navLinks = [
    { href: '/flights', label: 'Flights' },
    { href: '/hotels', label: 'Hotels' },
    { href: '/itineraries', label: 'Itineraries' },
    { href: '/blog', label: 'Blog' },
  ];

  const authLinks = user
    ? [
        { href: '/bookings', label: 'My Bookings' },
        { href: '/profile', label: 'Profile' },
      ]
    : [
        { href: '/login', label: 'Login' },
        { href: '/register', label: 'Register' },
      ];

  const adminLinks =
    user?.role === 'admin'
      ? [{ href: '/admin', label: 'Admin Dashboard' }]
      : [];

  // Fetch unread notification count
  const fetchUnreadCount = useCallback(async () => {
    if (!user) return;

    try {
      const response = await fetch(
        `${API_URL}/notifications/unread-count`,
        { credentials: 'include' },
      );

      if (!response.ok) {
        throw new Error('Failed to fetch unread count');
      }

      const result = await response.json();
      setUnreadCount(result.count ?? 0);
    } catch (error) {
      console.error('Notification count error:', error);
    }
  }, [user]);

  // Fetch notifications
  const fetchNotifications = async () => {
    setNotificationsLoading(true);
    setNotificationError('');

    try {
      const response = await fetch(
        `${API_URL}/notifications?page=1&limit=10`,
        { credentials: 'include' },
      );

      if (!response.ok) {
        throw new Error('Failed to load notifications');
      }

      const result = await response.json();

      setNotifications(result.notifications ?? []);
      await fetchUnreadCount();
    } catch (error) {
      setNotificationError(
        error instanceof Error
          ? error.message
          : 'Something went wrong',
      );
    } finally {
      setNotificationsLoading(false);
    }
  };

  // Load unread count when user logs in
  useEffect(() => {
    if (user) {
      fetchUnreadCount();
    } else {
      setUnreadCount(0);
      setNotifications([]);
    }
  }, [user, fetchUnreadCount]);

  // Toggle notification dropdown
  const toggleNotifications = async () => {
    const willOpen = !notificationsOpen;
    setNotificationsOpen(willOpen);

    if (willOpen) {
      await fetchNotifications();
    }
  };

  // Mark one notification as read
  const markAsRead = async (id: string) => {
    try {
      const response = await fetch(
        `${API_URL}/notifications/${encodeURIComponent(id)}/read`,
        {
          method: 'PATCH',
          credentials: 'include',
        },
      );

      if (!response.ok) {
        throw new Error('Failed to mark notification as read');
      }

      setNotifications((previous) =>
        previous.map((notification) =>
          notification._id === id
            ? { ...notification, isRead: true }
            : notification,
        ),
      );

      await fetchUnreadCount();
    } catch (error) {
      console.error('Mark as read error:', error);
      setNotificationError('Could not mark notification as read.');
    }
  };

  // Mark all notifications as read
  const markAllAsRead = async () => {
    try {
      const response = await fetch(
        `${API_URL}/notifications/read-all`,
        {
          method: 'PATCH',
          credentials: 'include',
        },
      );

      if (!response.ok) {
        throw new Error('Failed to mark all as read');
      }

      setNotifications((previous) =>
        previous.map((notification) => ({
          ...notification,
          isRead: true,
        })),
      );

      setUnreadCount(0);
    } catch (error) {
      console.error('Mark all as read error:', error);
      setNotificationError('Could not mark all as read.');
    }
  };

  const handleLogout = async () => {
    await logout();
    setMobileMenuOpen(false);
    setNotificationsOpen(false);
  };

  return (
    <header className={styles.header} role="banner">
      <nav className={styles.nav} aria-label="Main navigation">
        <div className={styles.navInner}>
          <Link
            href="/"
            className={styles.logo}
            aria-label="Travel Platform Home"
          >
            TravelPlanner
          </Link>

          <button
            className={styles.mobileToggle}
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-expanded={mobileMenuOpen}
            aria-controls="main-nav"
            aria-label="Toggle navigation menu"
          >
            <span className={styles.hamburger} aria-hidden="true">
              {mobileMenuOpen ? '✕' : '☰'}
            </span>
          </button>

          <div
            id="main-nav"
            className={`${styles.navLinks} ${
              mobileMenuOpen ? styles.open : ''
            }`}
          >
            <ul className={styles.navList}>
              {navLinks.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className={styles.navLink}
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>

            <ul className={styles.navList}>
              {authLinks.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className={styles.navLink}
                  >
                    {link.label}
                  </Link>
                </li>
              ))}

              {adminLinks.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className={`${styles.navLink} ${styles.adminLink}`}
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>

            {user && (
              <div className={styles.notificationWrapper}>
                <button
                  type="button"
                  className={styles.notificationButton}
                  onClick={toggleNotifications}
                  aria-label={`Notifications, ${unreadCount} unread`}
                  aria-expanded={notificationsOpen}
                >
                  <span aria-hidden="true">🔔</span>

                  {unreadCount > 0 && (
                    <span className={styles.notificationBadge}>
                      {unreadCount > 99 ? '99+' : unreadCount}
                    </span>
                  )}
                </button>

                {notificationsOpen && (
                  <div className={styles.notificationDropdown}>
                    <div className={styles.notificationHeader}>
                      <h3>Notifications</h3>

                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={markAllAsRead}
                          className={styles.markAllButton}
                        >
                          Mark all as read
                        </button>
                      )}
                    </div>

                    {notificationError && (
                      <p className={styles.notificationError}>
                        {notificationError}
                      </p>
                    )}

                    {notificationsLoading ? (
                      <p className={styles.notificationEmpty}>
                        Loading notifications...
                      </p>
                    ) : notifications.length === 0 ? (
                      <p className={styles.notificationEmpty}>
                        No notifications yet.
                      </p>
                    ) : (
                      <div className={styles.notificationList}>
                        {notifications.map((notification) => (
                          <button
                            type="button"
                            key={notification._id}
                            className={`${styles.notificationItem} ${
                              notification.isRead
                                ? ''
                                : styles.unreadNotification
                            }`}
                            onClick={() =>
                              markAsRead(notification._id)
                            }
                          >
                            <span className={styles.notificationTitle}>
                              {notification.title}
                            </span>

                            <span className={styles.notificationMessage}>
                              {notification.message}
                            </span>

                            <span className={styles.notificationDate}>
                              {new Date(
                                notification.createdAt,
                              ).toLocaleString()}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {user && (
              <div className={styles.userMenu}>
                <span className={styles.userName}>
                  {user.firstName} {user.lastName}
                </span>

                <button
                  onClick={handleLogout}
                  className={styles.logoutBtn}
                  disabled={loading}
                >
                  Logout
                </button>
              </div>
            )}
          </div>
        </div>
      </nav>
    </header>
  );
}
