'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';

type FormState = {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  termsAccepted: boolean;
};

const emptyForm: FormState = {
  firstName: '',
  lastName: '',
  email: '',
  password: '',
  termsAccepted: false,
};

export default function RegisterPage() {
  const router = useRouter();
  const { refresh } = useAuth();
  const [form, setForm] = useState<FormState>(emptyForm);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    if (!form.termsAccepted) {
      setError('You must accept the terms and privacy policy.');
      return;
    }

    setSubmitting(true);
    try {
      await apiFetch('/auth/register', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      await refresh();
      router.push('/');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="mx-auto w-full max-w-md space-y-6 px-6 py-12">
      <div className="space-y-1">
        <h1 className="text-3xl font-bold">Create account</h1>
        <p className="text-sm text-gray-400">
          Register to book flights and manage your bookings.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <input
            placeholder="First name"
            value={form.firstName}
            onChange={(e) => update('firstName', e.target.value)}
            required
            className="rounded border bg-transparent px-3 py-2"
          />
          <input
            placeholder="Last name"
            value={form.lastName}
            onChange={(e) => update('lastName', e.target.value)}
            required
            className="rounded border bg-transparent px-3 py-2"
          />
        </div>

        <input
          type="email"
          placeholder="Email"
          value={form.email}
          onChange={(e) => update('email', e.target.value)}
          required
          className="w-full rounded border bg-transparent px-3 py-2"
        />

        <div className="space-y-1">
          <input
            type="password"
            placeholder="Password"
            value={form.password}
            onChange={(e) => update('password', e.target.value)}
            required
            minLength={8}
            className="w-full rounded border bg-transparent px-3 py-2"
          />
          <p className="text-xs text-gray-400">
            At least 8 characters, with one letter and one number.
          </p>
        </div>

        <label className="flex items-start gap-2 text-sm">
          <input
            type="checkbox"
            checked={form.termsAccepted}
            onChange={(e) => update('termsAccepted', e.target.checked)}
            className="mt-1"
          />
          <span>I accept the terms and privacy policy.</span>
        </label>

        {error && <p className="text-sm text-red-500">{error}</p>}

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-full bg-white py-3 font-medium text-black transition hover:bg-gray-200 disabled:opacity-50"
        >
          {submitting ? 'Creating account...' : 'Create account'}
        </button>
      </form>

      <p className="text-center text-sm text-gray-400">
        Already have an account?{' '}
        <Link href="/login" className="underline text-white">
          Log in
        </Link>
      </p>
    </main>
  );
}