'use client';

import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/lib/auth-context';
import { RouteGuard } from '@/lib/route-guards';
import { roleHome } from '@/lib/role-home';
import styles from './auth-form.module.css';

// Only allow in-site paths, so the link can't send users to another website.
function safeNext(value: string | null): string {
  if (!value || !value.startsWith('/') || value.startsWith('//')) return '/';
  return value;
}

function LoginPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, login, loading, error: authError } = useAuth();

  const nextParam = searchParams.get('next');
  const needsLogin = Boolean(nextParam);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);

  // Once login succeeds: go back to the page they came from, or to their role's home.
  useEffect(() => {
    if (submitted && user) {
      router.push(nextParam ? safeNext(nextParam) : roleHome(user.role));
      router.refresh();
    }
  }, [submitted, user, nextParam, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitted(true);

    if (!email || !password) {
      setError('Please fill in all fields');
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError('Please enter a valid email address');
      return;
    }

    await login(email, password);
  };

  return (
    <div className={styles.container}>
      <div className={styles.card}>
        <h1 className={styles.title}>Welcome Back</h1>
        <p className={styles.subtitle}>Sign in to your account</p>

        {needsLogin && (
          <div className="mb-6 rounded border border-amber-400 bg-amber-50 p-3 text-sm text-black">
            You need to log in before you can continue. Log in and we&apos;ll take you back to
            where you were.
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
              Email Address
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
              placeholder="••••••••"
              required
              disabled={loading}
            />
          </div>

          <button
            type="submit"
            className={styles.submitBtn}
            disabled={loading}
          >
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <p className={styles.footer}>
          Don&apos;t have an account?{' '}
          <Link href="/register" className={styles.link}>
            Create one
          </Link>
        </p>

        <div className={styles.divider}>
          <span>Demo accounts (for testing)</span>
        </div>
        <ul className={styles.demoList} role="list">
          <li>
            <button
              type="button"
              onClick={() => { setEmail('traveler@test.com'); setPassword('SecurePass123'); }}
              className={styles.demoBtn}
              disabled={loading}
            >
              Traveler
            </button>
          </li>
          <li>
            <button
              type="button"
              onClick={() => { setEmail('admin.test@test.com'); setPassword('SecurePass123'); }}
              className={styles.demoBtn}
              disabled={loading}
            >
              Admin
            </button>
          </li>
          <li>
            <button
              type="button"
              onClick={() => { setEmail('airline.m1@test.com'); setPassword('SecurePass123'); }}
              className={styles.demoBtn}
              disabled={loading}
            >
              Airline Moderator
            </button>
          </li>
          <li>
            <button
              type="button"
              onClick={() => { setEmail('hotel.mod@test.com'); setPassword('SecurePass123'); }}
              className={styles.demoBtn}
              disabled={loading}
            >
              Hotel Moderator
            </button>
          </li>
        </ul>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<p className="p-6">Loading...</p>}>
      <RouteGuard requireGuest>
        <LoginPageContent />
      </RouteGuard>
    </Suspense>
  );
}