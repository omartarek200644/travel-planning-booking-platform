'use client';

import { useCallback, useEffect, useState } from 'react';
import { useConfirm } from '@/components/confirm-dialog';
import type { FormEvent } from 'react';
import { apiFetch } from '@/lib/api';

type Provider = {
  id: string;
  type: 'hotel' | 'airline';
  name: string;
  location: string;
  isActive: boolean;
  moderator?: { id: string; name: string; email: string } | null;
};

type HotelModerator = { id: string; name: string; email: string };

type Msg = { type: 'ok' | 'error'; text: string };

const PAGE_SIZE = 10;

const emptyForm = {
  name: '',
  address: '',
  city: '',
  country: '',
  description: '',
  starClass: '',
  amenities: '',
  photos: '',
  cancellationPolicy: '',
  moderatorId: '',
};

function errText(err: unknown) {
  return err instanceof Error ? err.message : 'Something went wrong';
}

function splitList(value: string) {
  return value
    .split(/[,\n]/)
    .map((item) => item.trim())
    .filter(Boolean);
}

export default function AdminHotelsPage() {
  const { confirm, dialog } = useConfirm();
  const [hotels, setHotels] = useState<Provider[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [allHotels, setAllHotels] = useState<Provider[]>([]);
  const [moderators, setModerators] = useState<HotelModerator[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [assignHotelId, setAssignHotelId] = useState('');
  const [assignModeratorEmail, setAssignModeratorEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<Msg | null>(null);

  const loadHotels = useCallback(async () => {
    const data = await apiFetch<{ providers: Provider[]; total: number }>(
      `/admin/providers?type=hotel&page=${page}&limit=${PAGE_SIZE}`,
    );
    setHotels(data.providers);
    setTotal(data.total);
  }, [page]);

  // Dropdown sources (not paginated lists).
  const loadDropdowns = useCallback(async () => {
    const [hotelList, moderatorList] = await Promise.all([
      apiFetch<{ providers: Provider[] }>('/admin/providers?type=hotel&limit=100'),
      apiFetch<HotelModerator[]>('/admin/hotels/moderators'),
    ]);
    setAllHotels(hotelList.providers);
    setModerators(moderatorList);
  }, []);

  useEffect(() => {
    loadHotels().catch((err) => setMessage({ type: 'error', text: errText(err) }));
  }, [loadHotels]);

  useEffect(() => {
    loadDropdowns().catch((err) => setMessage({ type: 'error', text: errText(err) }));
  }, [loadDropdowns]);

  async function run(action: () => Promise<void>, okText: string) {
    setBusy(true);
    setMessage(null);
    try {
      await action();
      await Promise.all([loadHotels(), loadDropdowns()]);
      setMessage({ type: 'ok', text: okText });
    } catch (err) {
      setMessage({ type: 'error', text: errText(err) });
    } finally {
      setBusy(false);
    }
  }

  function createHotel(event: FormEvent) {
    event.preventDefault();

    run(async () => {
      const body: Record<string, unknown> = {
        name: form.name.trim(),
        city: form.city.trim(),
        country: form.country.trim(),
      };
      if (form.address.trim()) body.address = form.address.trim();
      if (form.description.trim()) body.description = form.description.trim();
      if (form.cancellationPolicy.trim()) body.cancellationPolicy = form.cancellationPolicy.trim();
      if (form.starClass) body.starClass = Number(form.starClass);
      const amenities = splitList(form.amenities);
      if (amenities.length) body.amenities = amenities;
      const photos = form.photos.split('\n').map((p) => p.trim()).filter(Boolean);
      if (photos.length) body.photos = photos;

      // The moderator is picked from the dropdown; the hotel is created unassigned without one.
      const created = await apiFetch<{ id: string }>('/admin/hotels', {
        method: 'POST',
        body: JSON.stringify(body),
      });

      if (form.moderatorId) {
        const moderator = moderators.find((m) => m.id === form.moderatorId);
        if (moderator) {
          await apiFetch(`/admin/hotels/${created.id}/moderator`, {
            method: 'PATCH',
            body: JSON.stringify({ email: moderator.email }),
          });
        }
      }

      setForm(emptyForm);
    }, 'Hotel created.');
  }

  function assignModerator(event: FormEvent) {
    event.preventDefault();

    run(async () => {
      await apiFetch(`/admin/hotels/${assignHotelId}/moderator`, {
        method: 'PATCH',
        body: JSON.stringify({ email: assignModeratorEmail }),
      });
      setAssignModeratorEmail('');
    }, 'Moderator assigned.');
  }

  async function toggleHotel(hotel: Provider) {
    const action = hotel.isActive ? 'deactivate' : 'reactivate';

    if (hotel.isActive) {
      const ok = await confirm({
        message: `Deactivate ${hotel.name}?`,
        details: ['It will be hidden from search.'],
        confirmLabel: 'Deactivate',
        danger: true,
      });
      if (!ok) return;
    }

    run(async () => {
      await apiFetch(`/admin/providers/hotel/${hotel.id}/${action}`, { method: 'PATCH' });
    }, `Hotel ${action}d.`);
  }

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const input = 'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900';
  const primary = 'rounded-lg bg-blue-600 px-4 py-2 font-semibold text-white disabled:opacity-50';
  const pager = 'rounded-lg border px-3 py-1 font-semibold disabled:opacity-40';

  return (
    <div className="space-y-8 p-6 text-slate-900">
      {dialog}
      <h1 className="text-2xl font-bold">Hotels</h1>

      {message && (
        <p
          role={message.type === 'error' ? 'alert' : 'status'}
          className={`rounded-lg p-3 ${message.type === 'error' ? 'bg-red-100 text-red-800' : 'bg-green-100 text-green-800'}`}
        >
          {message.text}
        </p>
      )}

      <section className="rounded-xl border bg-white p-6 shadow-sm">
        <h2 className="mb-4 text-lg font-semibold">Create a hotel</h2>

        <form onSubmit={createHotel} className="grid max-w-2xl gap-4">
          <input className={input} placeholder="Hotel name" value={form.name} required minLength={2}
            onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <input className={input} placeholder="Address (optional)" value={form.address}
            onChange={(e) => setForm({ ...form, address: e.target.value })} />
          <div className="grid grid-cols-2 gap-4">
            <input className={input} placeholder="City" value={form.city} required
              onChange={(e) => setForm({ ...form, city: e.target.value })} />
            <input className={input} placeholder="Country" value={form.country} required
              onChange={(e) => setForm({ ...form, country: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <label className="grid gap-1 text-sm">
              Star class
              <select className={input} value={form.starClass}
                onChange={(e) => setForm({ ...form, starClass: e.target.value })}>
                <option value="">Not set</option>
                {[1, 2, 3, 4, 5].map((n) => (
                  <option key={n} value={n}>{n} star{n > 1 ? 's' : ''}</option>
                ))}
              </select>
            </label>
            <label className="grid gap-1 text-sm">
              Amenities (comma separated)
              <input className={input} placeholder="Pool, Wi-Fi, Gym" value={form.amenities}
                onChange={(e) => setForm({ ...form, amenities: e.target.value })} />
            </label>
          </div>
          <label className="grid gap-1 text-sm">
            Photo links (one per line, http or https)
            <textarea className={input} rows={2} value={form.photos}
              onChange={(e) => setForm({ ...form, photos: e.target.value })} />
          </label>
          <textarea className={input} rows={3} placeholder="Description (optional)" value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })} />
          <textarea className={input} rows={2} placeholder="Cancellation policy (optional)" value={form.cancellationPolicy}
            onChange={(e) => setForm({ ...form, cancellationPolicy: e.target.value })} />
          <label className="grid gap-1 text-sm">
            Hotel moderator (optional, assign later)
            <select className={input} value={form.moderatorId}
              onChange={(e) => setForm({ ...form, moderatorId: e.target.value })}>
              <option value="">No moderator</option>
              {moderators.map((m) => (
                <option key={m.id} value={m.id}>{m.name} ({m.email})</option>
              ))}
            </select>
          </label>
          <div>
            <button type="submit" disabled={busy} className={primary}>Create hotel</button>
          </div>
        </form>
      </section>

      <section className="rounded-xl border bg-white p-6 shadow-sm">
        <h2 className="mb-4 text-lg font-semibold">Assign or change a moderator</h2>

        <form onSubmit={assignModerator} className="grid max-w-2xl gap-4">
          <select className={input} value={assignHotelId} required onChange={(e) => setAssignHotelId(e.target.value)}>
            <option value="">Choose a hotel</option>
            {allHotels.map((h) => (
              <option key={h.id} value={h.id}>{h.name} ({h.location})</option>
            ))}
          </select>
          <select className={input} value={assignModeratorEmail} required
            onChange={(e) => setAssignModeratorEmail(e.target.value)}>
            <option value="">Choose a moderator</option>
            {moderators.map((m) => (
              <option key={m.id} value={m.email}>{m.name} ({m.email})</option>
            ))}
          </select>
          <div>
            <button type="submit" disabled={busy || !assignHotelId || !assignModeratorEmail} className={primary}>
              Assign moderator
            </button>
          </div>
        </form>
      </section>

      <section className="rounded-xl border bg-white p-6 shadow-sm">
        <h2 className="mb-4 text-lg font-semibold">All hotels</h2>

        {hotels.length === 0 ? (
          <p>No hotels yet.</p>
        ) : (
          <>
            <table className="w-full text-left">
              <thead>
                <tr className="border-b text-sm text-slate-500">
                  <th className="py-2">Name</th>
                  <th className="py-2">Location</th>
                  <th className="py-2">Moderator</th>
                  <th className="py-2">Status</th>
                  <th className="py-2">Action</th>
                </tr>
              </thead>
              <tbody>
                {hotels.map((h) => (
                  <tr key={h.id} className="border-b">
                    <td className="py-3 font-semibold">{h.name}</td>
                    <td className="py-3">{h.location}</td>
                    <td className="py-3">
                      {h.moderator ? (
                        <>
                          <div>{h.moderator.name}</div>
                          <div className="text-sm text-slate-500">{h.moderator.email}</div>
                        </>
                      ) : (
                        <span className="text-slate-400">Unassigned</span>
                      )}
                    </td>
                    <td className="py-3">{h.isActive ? 'Active' : 'Deactivated'}</td>
                    <td className="py-3">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => toggleHotel(h)}
                        className={`rounded-lg px-3 py-1 text-sm font-semibold text-white ${h.isActive ? 'bg-red-600' : 'bg-slate-600'}`}
                      >
                        {h.isActive ? 'Deactivate' : 'Reactivate'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="mt-4 flex items-center justify-between text-sm">
              <button type="button" className={pager} disabled={busy || page <= 1}
                onClick={() => setPage((p) => p - 1)}>
                Previous
              </button>
              <span>Page {page} of {totalPages}</span>
              <button type="button" className={pager} disabled={busy || page >= totalPages}
                onClick={() => setPage((p) => p + 1)}>
                Next
              </button>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
