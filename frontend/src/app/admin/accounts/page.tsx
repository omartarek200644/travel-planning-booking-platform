'use client';

import { useCallback, useEffect, useState } from 'react';
import { useConfirm } from '@/components/confirm-dialog';
import type { FormEvent } from 'react';
import { apiFetch } from '@/lib/api';

type Account = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  fullName: string;
  role: string;
  status: string;
  createdAt?: string;
};

type AccountsResponse = {
  users: Account[];
  total: number;
  page: number;
  limit: number;
};

type Provider = {
  id: string;
  name: string;
  location: string;
};

type ProviderType = 'hotel' | 'airline';

type Msg = { type: 'ok' | 'error'; text: string };

const LIMIT = 10;

const ROLE_OPTIONS = [
  { value: '', label: 'All roles' },
  { value: 'user', label: 'Traveler' },
  { value: 'admin', label: 'Admin' },
  { value: 'airline_moderator', label: 'Airline moderator' },
  { value: 'hotel_moderator', label: 'Hotel moderator' },
];

const STATUS_OPTIONS = [
  { value: '', label: 'All statuses' },
  { value: 'active', label: 'Active' },
  { value: 'suspended', label: 'Suspended' },
  { value: 'deactivated', label: 'Deactivated' },
  { value: 'pending_verification', label: 'Pending verification' },
];

// Mirrors the backend rules in create-moderator.dto.ts and reset-password.dto.ts
const CREATE_PASSWORD_RULE = /^(?=.*[A-Za-z])(?=.*\d).{8,50}$/;
const RESET_PASSWORD_RULE = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,50}$/;

const emptyModerator = {
  email: '',
  password: '',
  firstName: '',
  lastName: '',
  providerType: 'hotel' as ProviderType,
  providerId: '',
};

function errText(err: unknown) {
  return err instanceof Error ? err.message : 'Something went wrong';
}

export default function AdminAccountsPage() {
  const { confirm, dialog } = useConfirm();
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);

  const [searchDraft, setSearchDraft] = useState('');
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('');
  const [status, setStatus] = useState('');

  const [moderator, setModerator] = useState(emptyModerator);
  const [providers, setProviders] = useState<Provider[]>([]);

  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<Msg | null>(null);

  const load = useCallback(async () => {
    const params = new URLSearchParams({ page: String(page), limit: String(LIMIT) });
    if (search) params.set('search', search);
    if (role) params.set('role', role);
    if (status) params.set('status', status);

    const data = await apiFetch<AccountsResponse>(`/admin/accounts?${params.toString()}`);
    setAccounts(data.users);
    setTotal(data.total);
  }, [page, search, role, status]);

  useEffect(() => {
    load().catch((err) => setMessage({ type: 'error', text: errText(err) }));
  }, [load]);

  const loadProviders = useCallback(async (type: ProviderType) => {
    const data = await apiFetch<{ providers: Provider[] }>(
      `/admin/providers?type=${type}&limit=100`,
    );
    setProviders(data.providers);
  }, []);

  useEffect(() => {
    loadProviders(moderator.providerType).catch((err) =>
      setMessage({ type: 'error', text: errText(err) }),
    );
  }, [moderator.providerType, loadProviders]);

  async function run(action: () => Promise<unknown>, okText: string) {
    setBusy(true);
    setMessage(null);
    try {
      await action();
      await load();
      setMessage({ type: 'ok', text: okText });
    } catch (err) {
      setMessage({ type: 'error', text: errText(err) });
    } finally {
      setBusy(false);
    }
  }

  function applySearch(event: FormEvent) {
    event.preventDefault();
    setPage(1);
    setSearch(searchDraft.trim());
  }

  function changeRole(value: string) {
    setPage(1);
    setRole(value);
  }

  function changeStatus(value: string) {
    setPage(1);
    setStatus(value);
  }

  function createModerator(event: FormEvent) {
    event.preventDefault();

    if (!CREATE_PASSWORD_RULE.test(moderator.password)) {
      setMessage({
        type: 'error',
        text: 'Password must be 8 to 50 characters with at least 1 letter and 1 number.',
      });
      return;
    }

    run(async () => {
      await apiFetch('/admin/moderators', {
        method: 'POST',
        body: JSON.stringify({
          ...moderator,
          email: moderator.email.trim(),
          firstName: moderator.firstName.trim(),
          lastName: moderator.lastName.trim(),
        }),
      });
      setModerator(emptyModerator);
    }, 'Moderator created.');
  }

  async function suspend(account: Account) {
    const ok = await confirm({
      message: `Suspend ${account.email}?`,
      details: ['They will not be able to sign in.'],
      confirmLabel: 'Suspend',
      danger: true,
    });
    if (!ok) return;

    run(
      () =>
        apiFetch(`/admin/accounts/${account.id}/suspend`, {
          method: 'PATCH',
          body: JSON.stringify({ status: 'suspended' }),
        }),
      'Account suspended.',
    );
  }

  function reactivate(account: Account) {
    run(
      () => apiFetch(`/admin/accounts/${account.id}/reactivate`, { method: 'PATCH' }),
      'Account reactivated.',
    );
  }

  function resetPassword(account: Account) {
    const newPassword = window.prompt(
      `New password for ${account.email} (8 to 50 characters, with an uppercase letter, a lowercase letter, and a number):`,
    );
    if (!newPassword) return;

    if (!RESET_PASSWORD_RULE.test(newPassword)) {
      setMessage({
        type: 'error',
        text: 'Password must be 8 to 50 characters with an uppercase letter, a lowercase letter, and a number.',
      });
      return;
    }

    run(
      () =>
        apiFetch(`/admin/users/${account.id}/reset-password`, {
          method: 'POST',
          body: JSON.stringify({ newPassword }),
        }),
      `Password reset for ${account.email}.`,
    );
  }

  const totalPages = Math.max(1, Math.ceil(total / LIMIT));
  const input = 'rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900';
  const button = 'rounded-lg px-3 py-1 text-sm font-semibold text-white disabled:opacity-50';

  return (
    <div className="space-y-8 text-slate-900">
      {dialog}
      <h1 className="text-2xl font-bold">Accounts</h1>

      {message && (
        <p
          role={message.type === 'error' ? 'alert' : 'status'}
          className={`rounded-lg p-3 ${
            message.type === 'error' ? 'bg-red-100 text-red-800' : 'bg-green-100 text-green-800'
          }`}
        >
          {message.text}
        </p>
      )}

      <section className="rounded-xl border bg-white p-6 shadow-sm">
        <h2 className="mb-4 text-lg font-semibold">Create a moderator</h2>

        <form onSubmit={createModerator} className="grid max-w-2xl gap-4">
          <div className="grid grid-cols-2 gap-4">
            <input className={input} type="email" placeholder="Email" required value={moderator.email}
              onChange={(e) => setModerator({ ...moderator, email: e.target.value })} />
            <input className={input} type="password" placeholder="Temporary password" required value={moderator.password}
              onChange={(e) => setModerator({ ...moderator, password: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <input className={input} placeholder="First name" required value={moderator.firstName}
              onChange={(e) => setModerator({ ...moderator, firstName: e.target.value })} />
            <input className={input} placeholder="Last name" required value={moderator.lastName}
              onChange={(e) => setModerator({ ...moderator, lastName: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <select className={input} value={moderator.providerType}
              onChange={(e) =>
                setModerator({ ...moderator, providerType: e.target.value as ProviderType, providerId: '' })
              }>
              <option value="hotel">Hotel</option>
              <option value="airline">Airline</option>
            </select>
            <select className={input} required value={moderator.providerId}
              onChange={(e) => setModerator({ ...moderator, providerId: e.target.value })}>
              <option value="">Choose a {moderator.providerType}</option>
              {providers.map((p) => (
                <option key={p.id} value={p.id}>{p.name} ({p.location})</option>
              ))}
            </select>
          </div>
          <div>
            <button type="submit" disabled={busy || !moderator.providerId}
              className="rounded-lg bg-blue-600 px-4 py-2 font-semibold text-white disabled:opacity-50">
              Create moderator
            </button>
          </div>
        </form>
      </section>

      <section className="rounded-xl border bg-white p-6 shadow-sm">
        <form onSubmit={applySearch} className="mb-6 flex flex-wrap gap-3">
          <input
            className={`${input} min-w-64 flex-1`}
            placeholder="Search by name or email"
            value={searchDraft}
            onChange={(e) => setSearchDraft(e.target.value)}
          />
          <select className={input} value={role} onChange={(e) => changeRole(e.target.value)}>
            {ROLE_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
          <select className={input} value={status} onChange={(e) => changeStatus(e.target.value)}>
            {STATUS_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
          <button type="submit" className="rounded-lg bg-blue-600 px-4 py-2 font-semibold text-white">
            Search
          </button>
        </form>

        {accounts.length === 0 ? (
          <p>No accounts match these filters.</p>
        ) : (
          <table className="w-full text-left">
            <thead>
              <tr className="border-b text-sm text-slate-500">
                <th className="py-2">Name</th>
                <th className="py-2">Email</th>
                <th className="py-2">Role</th>
                <th className="py-2">Status</th>
                <th className="py-2">Joined</th>
                <th className="py-2">Actions</th>
              </tr>
            </thead>
            <tbody>
              {accounts.map((a) => (
                <tr key={a.id} className="border-b">
                  <td className="py-3 font-semibold">{a.fullName}</td>
                  <td className="py-3">{a.email}</td>
                  <td className="py-3">{a.role}</td>
                  <td className="py-3 capitalize">{a.status?.replace('_', ' ')}</td>
                  <td className="py-3">
                    {a.createdAt ? new Date(a.createdAt).toLocaleDateString('en-GB') : '—'}
                  </td>
                  <td className="space-x-2 py-3">
                    {a.status === 'active' ? (
                      <button type="button" disabled={busy} onClick={() => suspend(a)}
                        className={`${button} bg-red-600`}>
                        Suspend
                      </button>
                    ) : (
                      <button type="button" disabled={busy} onClick={() => reactivate(a)}
                        className={`${button} bg-slate-600`}>
                        Reactivate
                      </button>
                    )}
                    <button type="button" disabled={busy} onClick={() => resetPassword(a)}
                      className={`${button} bg-amber-600`}>
                      Reset password
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        <div className="mt-6 flex items-center justify-between text-sm">
          <span>
            Page {page} of {totalPages} · {total} accounts
          </span>
          <div className="space-x-2">
            <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}
              className="rounded-lg border px-3 py-1 disabled:opacity-50">
              Previous
            </button>
            <button type="button" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}
              className="rounded-lg border px-3 py-1 disabled:opacity-50">
              Next
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}