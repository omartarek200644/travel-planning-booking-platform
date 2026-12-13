'use client';

import { FormEvent, useCallback, useEffect, useState } from 'react';
import { apiFetch } from '@/lib/api';

type AirlineRow = {
  id: string;
  type: 'airline' | 'hotel';
  name: string;
  location: string; // airline code
  isActive: boolean;
  moderator?: { id: string; name: string; email: string } | null;
};

type ProvidersResponse = {
  providers: AirlineRow[];
  total: number;
  page: number;
  limit: number;
};

type ModeratorOption = { id: string; name: string; email: string };

const PAGE_SIZE = 10;

export default function AdminAirlinesPage() {
  const [airlines, setAirlines] = useState<AirlineRow[]>([]);
  const [allAirlines, setAllAirlines] = useState<AirlineRow[]>([]);
  const [moderators, setModerators] = useState<ModeratorOption[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [createModeratorId, setCreateModeratorId] = useState('');
  const [creating, setCreating] = useState(false);

  const [assignAirlineId, setAssignAirlineId] = useState('');
  const [assignModeratorId, setAssignModeratorId] = useState('');
  const [assigning, setAssigning] = useState(false);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        type: 'airline',
        page: String(page),
        limit: String(PAGE_SIZE),
      });
      if (search) params.set('search', search);

      const data = await apiFetch<ProvidersResponse>(
        `/admin/providers?${params.toString()}`,
      );
      setAirlines(data.providers);
      setTotal(data.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load airlines');
    } finally {
      setLoading(false);
    }
  }, [page, search]);

  // Full airline list for the "Assign moderator" dropdown.
  const loadAllAirlines = useCallback(async () => {
    const params = new URLSearchParams({
      type: 'airline',
      page: '1',
      limit: '100',
    });
    const data = await apiFetch<ProvidersResponse>(
      `/admin/providers?${params.toString()}`,
    );
    setAllAirlines(data.providers);
  }, []);

  // Airline moderator accounts for the moderator dropdowns.
  const loadModerators = useCallback(async () => {
    const data = await apiFetch<ModeratorOption[]>('/admin/airline-moderators');
    setModerators(data);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    loadAllAirlines().catch((err) =>
      setError(err instanceof Error ? err.message : 'Failed to load airlines'),
    );
    loadModerators().catch((err) =>
      setError(err instanceof Error ? err.message : 'Failed to load moderators'),
    );
  }, [loadAllAirlines, loadModerators]);

  function handleSearch(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPage(1);
    setSearch(searchInput.trim());
  }

  async function handleCreate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setCreating(true);
    setError(null);
    setMessage(null);

    try {
      const body: Record<string, string> = {
        name: name.trim(),
        code: code.trim().toUpperCase(),
      };
      if (createModeratorId) body.moderatorId = createModeratorId;

      await apiFetch('/admin/airlines', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      setName('');
      setCode('');
      setCreateModeratorId('');
      setMessage('Airline created');
      setPage(1);
      await Promise.all([load(), loadAllAirlines()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create airline');
    } finally {
      setCreating(false);
    }
  }

  async function handleAssign(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setAssigning(true);
    setError(null);
    setMessage(null);

    try {
      await apiFetch(`/admin/airlines/${assignAirlineId}/moderator`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ moderatorId: assignModeratorId }),
      });
      setAssignModeratorId('');
      setMessage('Moderator assigned');
      await Promise.all([load(), loadAllAirlines()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to assign moderator');
    } finally {
      setAssigning(false);
    }
  }

  async function toggleStatus(airline: AirlineRow) {
    setBusyId(airline.id);
    setError(null);
    setMessage(null);

    const action = airline.isActive ? 'deactivate' : 'reactivate';

    try {
      await apiFetch(`/admin/providers/airline/${airline.id}/${action}`, {
        method: 'PATCH',
      });
      setMessage(`Airline ${action}d`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : `Failed to ${action} airline`);
    } finally {
      setBusyId(null);
    }
  }

  const noModerators = moderators.length === 0;

  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="text-2xl font-semibold">Airlines</h1>
        <p className="text-sm text-gray-500">
          Create airline profiles (ACC-18). Deactivating an airline hides it from search.
        </p>
      </div>

      {error && (
        <div className="rounded border border-red-300 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}
      {message && (
        <div className="rounded border border-green-300 bg-green-50 p-3 text-sm text-green-700">
          {message}
        </div>
      )}

      <form
        onSubmit={handleCreate}
        className="grid gap-3 rounded border bg-white p-4 md:grid-cols-[1fr_140px_1fr_auto]"
      >
        <input
          className="rounded border px-3 py-2"
          placeholder="Airline name (e.g. EgyptAir)"
          value={name}
          onChange={(e) => setName(e.target.value)}
          minLength={2}
          required
        />
        <input
          className="rounded border px-3 py-2 uppercase"
          placeholder="Code (e.g. MS)"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          pattern="[A-Za-z0-9]{2,3}"
          maxLength={3}
          title="2 or 3 letters or digits"
          required
        />
        <select
          className="rounded border px-3 py-2"
          value={createModeratorId}
          onChange={(e) => setCreateModeratorId(e.target.value)}
        >
          <option value="">No moderator (assign later)</option>
          {moderators.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name} ({m.email})
            </option>
          ))}
        </select>
        <button
          type="submit"
          disabled={creating}
          className="rounded bg-black px-4 py-2 text-white disabled:opacity-50"
        >
          {creating ? 'Creating...' : 'Create airline'}
        </button>
      </form>

      <form
        onSubmit={handleAssign}
        className="grid gap-3 rounded border bg-white p-4 md:grid-cols-[1fr_1fr_auto]"
      >
        <select
          className="rounded border px-3 py-2"
          value={assignAirlineId}
          onChange={(e) => setAssignAirlineId(e.target.value)}
          required
        >
          <option value="">Choose an airline</option>
          {allAirlines.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name} ({a.location || '-'})
            </option>
          ))}
        </select>
        <select
          className="rounded border px-3 py-2"
          value={assignModeratorId}
          onChange={(e) => setAssignModeratorId(e.target.value)}
          required
        >
          <option value="">
            {noModerators ? 'No airline moderator accounts yet' : 'Choose a moderator'}
          </option>
          {moderators.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name} ({m.email})
            </option>
          ))}
        </select>
        <button
          type="submit"
          disabled={assigning || !assignAirlineId || !assignModeratorId}
          className="rounded bg-black px-4 py-2 text-white disabled:opacity-50"
        >
          {assigning ? 'Assigning...' : 'Assign moderator'}
        </button>
      </form>

      <form onSubmit={handleSearch} className="flex gap-2">
        <input
          className="flex-1 rounded border px-3 py-2"
          placeholder="Search airlines by name"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
        />
        <button type="submit" className="rounded border px-4 py-2">
          Search
        </button>
      </form>

      <div className="overflow-x-auto rounded border bg-white">
        <table className="min-w-full text-left text-sm">
          <thead className="border-b bg-gray-50">
            <tr>
              <th className="px-4 py-2">Name</th>
              <th className="px-4 py-2">Code</th>
              <th className="px-4 py-2">Moderator</th>
              <th className="px-4 py-2">Status</th>
              <th className="px-4 py-2">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-gray-500">
                  Loading...
                </td>
              </tr>
            )}

            {!loading && airlines.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-gray-500">
                  No airlines found
                </td>
              </tr>
            )}

            {!loading &&
              airlines.map((airline) => (
                <tr key={airline.id} className="border-b last:border-0">
                  <td className="px-4 py-2 font-medium">{airline.name}</td>
                  <td className="px-4 py-2">{airline.location || '-'}</td>
                  <td className="px-4 py-2">
                    {airline.moderator ? (
                      <>
                        <div>{airline.moderator.name}</div>
                        <div className="text-xs text-gray-500">{airline.moderator.email}</div>
                      </>
                    ) : (
                      <span className="text-gray-400">Unassigned</span>
                    )}
                  </td>
                  <td className="px-4 py-2">
                    <span
                      className={
                        airline.isActive
                          ? 'rounded bg-green-100 px-2 py-1 text-xs text-green-700'
                          : 'rounded bg-gray-200 px-2 py-1 text-xs text-gray-700'
                      }
                    >
                      {airline.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="px-4 py-2">
                    <button
                      onClick={() => toggleStatus(airline)}
                      disabled={busyId === airline.id}
                      className="rounded border px-3 py-1 text-xs hover:bg-gray-50 disabled:opacity-50"
                    >
                      {airline.isActive ? 'Deactivate' : 'Reactivate'}
                    </button>
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between text-sm">
        <span>
          Page {page} of {totalPages} ({total} airlines)
        </span>
        <div className="flex gap-2">
          <button
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page <= 1}
            className="rounded border px-3 py-1 disabled:opacity-50"
          >
            Previous
          </button>
          <button
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={page >= totalPages}
            className="rounded border px-3 py-1 disabled:opacity-50"
          >
            Next
          </button>
        </div>
      </div>
    </div>
  );
}