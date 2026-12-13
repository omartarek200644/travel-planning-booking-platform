'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/lib/auth-context';
import { roleHome } from '@/lib/role-home';
import styles from '../login/auth-form.module.css';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000/api';

// Only allow in-site paths, so the link can't send users to another website.
function safeNext(value: string | null): string {
  if (!value || !value.startsWith('/') || value.startsWith('//')) return '/admin';
  return value;
}

// Clears the session cookie on the server, then re-reads the (now empty) user.
async function endSession(refresh: () => Promise<void>) {
  await fetch(`${API_URL}/auth/logout`, { method: 'POST', credentials: 'include' }).catch(() => undefined);
  await refresh();
}

function AdminLoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, loading, error: authError, login, refresh } = useAuth();

  const nextPath = safeNext(searchParams.get('next'));

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [localError, setLocalError] = useState('');
  const [submitted, setSubmitted] = useState(false);

  // Already signed in and not mid-attempt: admins go to the admin area, others to their home.
  useEffect(() => {
    if (submitted || loading || !user) return;

    if (user.role === 'admin') {
      router.replace(nextPath);
    } else {
      router.replace(roleHome(user.role));
    }
  }, [user, loading, submitted, nextPath, router]);

  // A sign-in attempt has finished: check the result held in the shared auth state.
  useEffect(() => {
    if (!submitted || loading) return;

    // Sign-in failed. The auth context already holds the server's message.
    if (!user) {
      setSubmitted(false);
      return;
    }

    // Signed in, but not as an admin: sign out again and explain why.
    if (user.role !== 'admin') {
      setLocalError('This sign-in is for admin accounts only.');
      setSubmitted(false);
      void endSession(refresh);
      return;
    }

    router.replace(nextPath);
  }, [submitted, loading, user, nextPath, router, refresh]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError('');

    if (!email || !password) {
      setLocalError('Please fill in all fields');
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setLocalError('Please enter a valid email address');
      return;
    }

    setSubmitted(true);
    await login(email, password);
  };

  const errorMessage = localError || authError;

  return (
    <div className={styles.container}>
      <div className={styles.card}>
        <p className={styles.brand}>GIU Travel Admin</p>
        <h1 className={styles.title}>Admin sign in</h1>
        <p className={styles.subtitle}>Sign in with an admin account to manage the platform</p>

        {errorMessage && (
          <div className={styles.error} role="alert">
            {errorMessage}
          </div>
        )}

        <form onSubmit={handleSubmit} className={styles.form} noValidate>
          <div className={styles.field}>
            <label htmlFor="email" className={styles.label}>
              Admin email
            </label>
            <input
              type="email"
              id="email"
              name="email"
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={styles.input}
              placeholder="admin@example.com"
              required
              disabled={submitted || loading}
            />
          </div>

          <div className={styles.field}>
            <label htmlFor="password" className={styles.label}>
              Password
            </label>
            <input
              type="password"
              id="password"
              name="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={styles.input}
              placeholder="Enter your password"
              required
              disabled={submitted || loading}
            />
          </div>

          <button type="submit" className={styles.submitBtn} disabled={submitted || loading}>
            {submitted || loading ? 'Signing in...' : 'Sign in'}
          </button>
        </form>

        <p className={styles.footer}>
          Traveler account?{' '}
          <Link href="/login" className={styles.link}>
            Sign in here
          </Link>
        </p>
      </div>
    </div>
  );
}

export default function AdminLoginPage() {
  return (
    <Suspense fallback={<p className="p-6">Loading...</p>}>
      <AdminLoginContent />
    </Suspense>
  );
}