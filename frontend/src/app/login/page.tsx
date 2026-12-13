'use client';

import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/lib/auth-context';
import { roleHome } from '@/lib/role-home';
import styles from './auth-form.module.css';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000/api';

// Only allow in-site paths, so the link can't send users to another website.
function safeNext(value: string | null): string {
  if (!value || !value.startsWith('/') || value.startsWith('//')) return '/';
  return value;
}

// Clears the session cookie on the server, then re-reads the (now empty) user.
async function endSession(refresh: () => Promise<void>) {
  await fetch(`${API_URL}/auth/logout`, { method: 'POST', credentials: 'include' }).catch(() => undefined);
  await refresh();
}

function LoginPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, login, loading, error: authError, refresh } = useAuth();

  const nextParam = searchParams.get('next');
  const needsLogin = Boolean(nextParam);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);

  // Already signed in (and not in the middle of a new sign-in): send them on.
  useEffect(() => {
    if (loading || submitted || !user) return;
    if (user.role === 'admin') {
      router.replace('/admin');
      return;
    }
    router.replace(nextParam ? safeNext(nextParam) : roleHome(user.role));
  }, [user, loading, submitted, nextParam, router]);

  // Just signed in: admins must use the admin sign-in page.
  useEffect(() => {
    if (!submitted || loading || !user) return;
    if (user.role === 'admin') {
      setError('Admin accounts must sign in at the admin sign-in page.');
      void endSession(refresh).finally(() => setSubmitted(false));
      return;
    }
    router.replace(nextParam ? safeNext(nextParam) : roleHome(user.role));
  }, [submitted, loading, user, nextParam, router, refresh]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!email || !password) {
      setError('Please fill in all fields');
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError('Please enter a valid email address');
      return;
    }

    setSubmitted(true);
    await login(email, password);
  };

  return (
    <div className={styles.container}>
      <div className={styles.card}>
        <p className={styles.brand}>GIU Travel</p>
        <h1 className={styles.title}>Welcome back</h1>
        <p className={styles.subtitle}>Sign in to manage your trips and bookings</p>

        {needsLogin && (
          <div className={styles.notice} role="status">
            You need to sign in before you can continue. We&apos;ll take you back to where you were.
          </div>
        )}

        {(authError || error) && (
          <div className={styles.error} role="alert">
            {authError || error}
          </div>
        )}

        <form onSubmit={handleSubmit} className={styles.form} noValidate>
          <div className={styles.field}>
            <label htmlFor="email" className={styles.label}>
              Email address
            </label>
            <input
              type="email"
              id="email"
              name="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={styles.input}
              placeholder="you@example.com"
              required
              disabled={loading}
              aria-describedby="email-hint"
            />
            <span id="email-hint" className={styles.hint}>
              We&apos;ll never share your email
            </span>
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
              disabled={loading}
            />
          </div>

          <button type="submit" className={styles.submitBtn} disabled={loading}>
            {loading ? 'Signing in...' : 'Sign in'}
          </button>
        </form>

        <button
          type="button"
          onClick={() => router.push('/admin-login')}
          disabled={loading}
          className="mt-3 w-full rounded-lg border border-[#1E3A8A] bg-white px-4 py-2.5 text-sm font-semibold text-[#1E3A8A] transition-colors hover:bg-[#1E3A8A]/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A8A] disabled:cursor-not-allowed disabled:opacity-50"
        >
          Admin sign in
        </button>

        <p className={styles.footer}>
          New here?{' '}
          <Link href="/register" className={styles.link}>
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<p className="p-6">Loading...</p>}>
      <LoginPageContent />
    </Suspense>
  );
}