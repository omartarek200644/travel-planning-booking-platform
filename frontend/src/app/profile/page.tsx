'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/lib/auth-context';
import { RouteGuard } from '@/lib/route-guards';
import { GlobalLoading } from '@/components/global-loading';
import { InlineError } from '@/components/global-error';
import { EmptyState } from '@/components/empty-state';
import styles from './profile.module.css';

function ProfilePageContent() {
  const { user, loading: authLoading, checkAuth, logout } = useAuth();
  const router = useRouter();

  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    email: '',
  });
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!authLoading && user) {
      setFormData({
        firstName: user.firstName || '',
        lastName: user.lastName || '',
        email: user.email || '',
      });
      setLoading(false);
    } else if (!authLoading && !user) {
      setLoading(false);
    }
  }, [user, authLoading]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData(prev => ({ ...prev, [e.target.name]: e.target.value }));
    if (error) setError('');
    if (success) setSuccess('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    const { firstName, lastName, email } = formData;

    if (!firstName || !lastName || !email) {
      setError('Please fill in all fields');
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError('Please enter a valid email address');
      return;
    }

    setSaving(true);

    try {
      const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000/api';
      const response = await fetch(`${API_URL}/auth/profile`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ firstName, lastName, email }),
        credentials: 'include',
      });

      if (!response.ok) {
        const err = await response.json().catch(() => ({ message: 'Update failed' }));
        throw new Error(err.message || 'Failed to update profile');
      }

      setSuccess('Profile updated successfully');
      await checkAuth();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update profile');
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    router.push('/login');
  };

  if (loading) {
    return <GlobalLoading message="Loading profile..." fullScreen />;
  }

  if (!user) {
    return (
      <EmptyState
        icon="👤"
        title="Not Signed In"
        message="Please sign in to view your profile."
        actionLabel="Sign In"
        actionHref="/login"
      />
    );
  }

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <h1>Profile</h1>
        <p>Manage your account information</p>
      </div>

      <div className={styles.grid}>
        <section className={styles.card} aria-labelledby="profile-heading">
          <h2 id="profile-heading" className={styles.sectionTitle}>Personal Information</h2>

          {error && <InlineError message={error} />}
          {success && <div className={styles.success} role="status">{success}</div>}

          <form onSubmit={handleSubmit} className={styles.form} noValidate>
            <div className={styles.row}>
              <div className={styles.field}>
                <label htmlFor="firstName" className={styles.label}>
                  First Name
                </label>
                <input
                  type="text"
                  id="firstName"
                  name="firstName"
                  autoComplete="given-name"
                  value={formData.firstName}
                  onChange={handleChange}
                  className={styles.input}
                  required
                  disabled={saving}
                />
              </div>
              <div className={styles.field}>
                <label htmlFor="lastName" className={styles.label}>
                  Last Name
                </label>
                <input
                  type="text"
                  id="lastName"
                  name="lastName"
                  autoComplete="family-name"
                  value={formData.lastName}
                  onChange={handleChange}
                  className={styles.input}
                  required
                  disabled={saving}
                />
              </div>
            </div>

            <div className={styles.field}>
              <label htmlFor="email" className={styles.label}>
                Email Address
              </label>
              <input
                type="email"
                id="email"
                name="email"
                autoComplete="email"
                value={formData.email}
                onChange={handleChange}
                className={styles.input}
                required
                disabled={saving}
              />
            </div>

            <button
              type="submit"
              className={styles.saveBtn}
              disabled={saving}
            >
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </form>
        </section>

        <section className={styles.card} aria-labelledby="account-heading">
          <h2 id="account-heading" className={styles.sectionTitle}>Account</h2>
          <dl className={styles.infoList}>
            <div className={styles.infoItem}>
              <dt className={styles.infoLabel}>Role</dt>
              <dd className={styles.infoValue}>
                <span className={`${styles.badge} ${styles[user.role?.toLowerCase() as keyof typeof styles] || styles.user}`}>
                  {user.role}
                </span>
              </dd>
            </div>
            <div className={styles.infoItem}>
              <dt className={styles.infoLabel}>User ID</dt>
              <dd className={styles.infoValue}>{user.id}</dd>
            </div>
            <div className={styles.infoItem}>
              <dt className={styles.infoLabel}>Member Since</dt>
              <dd className={styles.infoValue}>
                {user.createdAt ? new Date(user.createdAt).toLocaleDateString() : 'N/A'}
              </dd>
            </div>
          </dl>

          <div className={styles.divider} />

          <div className={styles.actions}>
            <Link href="/change-password" className={styles.actionLink}>
              Change Password
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className={styles.logoutBtn}
            >
              Sign Out
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}

export default function ProfilePage() {
  return (
    <RouteGuard requireAuth>
      <ProfilePageContent />
    </RouteGuard>
  );
}