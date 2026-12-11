'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/lib/auth-context';
import { RouteGuard } from '@/lib/route-guards';
import { GlobalLoading } from '@/components/global-loading';
import { InlineError } from '@/components/global-error';
import { EmptyState } from '@/components/empty-state';
import styles from './change-password.module.css';

function ChangePasswordPageContent() {
  const { user, loading: authLoading, logout } = useAuth();
  const router = useRouter();

  const [formData, setFormData] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!authLoading) {
      setLoading(false);
    }
  }, [authLoading]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData(prev => ({ ...prev, [e.target.name]: e.target.value }));
    if (error) setError('');
    if (success) setSuccess('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    const { currentPassword, newPassword, confirmPassword } = formData;

    if (!currentPassword || !newPassword || !confirmPassword) {
      setError('Please fill in all fields');
      return;
    }

    if (newPassword.length < 8) {
      setError('New password must be at least 8 characters');
      return;
    }

    if (newPassword !== confirmPassword) {
      setError('New passwords do not match');
      return;
    }

    if (currentPassword === newPassword) {
      setError('New password must be different from current password');
      return;
    }

    setSaving(true);

    try {
      const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000/api';
      const response = await fetch(`${API_URL}/auth/change-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          currentPassword,
          newPassword,
        }),
        credentials: 'include',
      });

      if (!response.ok) {
        const err = await response.json().catch(() => ({ message: 'Password change failed' }));
        throw new Error(err.message || 'Failed to change password');
      }

      setSuccess('Password changed successfully');
      setFormData({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to change password');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <GlobalLoading message="Loading..." fullScreen />;
  }

  if (!user) {
    return (
      <EmptyState
        icon="🔒"
        title="Not Signed In"
        message="Please sign in to change your password."
        actionLabel="Sign In"
        actionHref="/login"
      />
    );
  }

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <h1>Change Password</h1>
        <p>Update your account password</p>
      </div>

      <div className={styles.card}>
        {error && <InlineError message={error} />}
        {success && <div className={styles.success} role="status">{success}</div>}

        <form onSubmit={handleSubmit} className={styles.form} noValidate>
          <div className={styles.field}>
            <label htmlFor="currentPassword" className={styles.label}>
              Current Password
            </label>
            <input
              type="password"
              id="currentPassword"
              name="currentPassword"
              autoComplete="current-password"
              value={formData.currentPassword}
              onChange={handleChange}
              className={styles.input}
              placeholder="••••••••"
              required
              disabled={saving}
            />
          </div>

          <div className={styles.field}>
            <label htmlFor="newPassword" className={styles.label}>
              New Password
            </label>
            <input
              type="password"
              id="newPassword"
              name="newPassword"
              autoComplete="new-password"
              value={formData.newPassword}
              onChange={handleChange}
              className={styles.input}
              placeholder="••••••••"
              required
              disabled={saving}
              minLength={8}
            />
            <span className={styles.hint}>At least 8 characters</span>
          </div>

          <div className={styles.field}>
            <label htmlFor="confirmPassword" className={styles.label}>
              Confirm New Password
            </label>
            <input
              type="password"
              id="confirmPassword"
              name="confirmPassword"
              autoComplete="new-password"
              value={formData.confirmPassword}
              onChange={handleChange}
              className={styles.input}
              placeholder="••••••••"
              required
              disabled={saving}
            />
          </div>

          <button
            type="submit"
            className={styles.saveBtn}
            disabled={saving}
          >
            {saving ? 'Updating...' : 'Change Password'}
          </button>
        </form>

        <Link href="/profile" className={styles.backLink}>
          ← Back to Profile
        </Link>
      </div>
    </div>
  );
}

export default function ChangePasswordPage() {
  return (
    <RouteGuard requireAuth>
      <ChangePasswordPageContent />
    </RouteGuard>
  );
}