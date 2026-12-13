'use client';

import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import Link from 'next/link';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { RouteGuard } from '@/lib/route-guards';
import RoomsPanel from './RoomsPanel';

type CancellationTier = {
  daysBeforeCheckIn: number;
  refundPercentage: number;
};

type Hotel = {
  _id: string;
  name: string;
  city: string;
  country: string;
  address?: string;
  description?: string;
  starClass?: number | null;
  amenities?: string[];
  photos?: string[];
  checkInTime?: string;
  checkOutTime?: string;
  cancellationPolicy?: string;
  cancellationTiers?: CancellationTier[];
};

type Reservation = {
  _id: string;
  bookingReference: string;
  checkInDate: string;
  checkOutDate: string;
  guests: number;
  totalPrice: number;
  status: string;
};

type Tab = 'profile' | 'rooms' | 'policies' | 'reservations';
type Msg = { type: 'ok' | 'error'; text: string };

type ProfileForm = {
  name: string;
  city: string;
  country: string;
  address: string;
  description: string;
  starClass: string;
  amenities: string;
  photos: string;
};

type TierRow = { days: string; refund: string };

const emptyProfile: ProfileForm = {
  name: '',
  city: '',
  country: '',
  address: '',
  description: '',
  starClass: '',
  amenities: '',
  photos: '',
};

const emptyPolicies = { checkInTime: '15:00', checkOutTime: '12:00', cancellationPolicy: '' };

const card: React.CSSProperties = {
  background: '#ffffff',
  border: '1px solid #e2e8f0',
  borderRadius: '12px',
  padding: '24px',
  marginBottom: '24px',
  color: '#111827',
};

const input: React.CSSProperties = {
  width: '100%',
  padding: '10px',
  border: '1px solid #cbd5e1',
  borderRadius: '8px',
  background: '#ffffff',
  color: '#111827',
  boxSizing: 'border-box',
};

const button: React.CSSProperties = {
  padding: '10px 16px',
  background: '#2563eb',
  color: '#ffffff',
  border: 'none',
  borderRadius: '8px',
  cursor: 'pointer',
  marginRight: '8px',
};

// Row controls sit beside inputs, so they share the input height.
const rowButton: React.CSSProperties = { ...button, height: '42px', marginRight: 0 };

const STAR_OPTIONS = [1, 2, 3, 4, 5];

function errText(err: unknown) {
  return err instanceof Error ? err.message : 'Something went wrong';
}

function splitItems(text: string, separator: RegExp) {
  return text
    .split(separator)
    .map((item) => item.trim())
    .filter(Boolean);
}

function ModeratorDashboard({ assignedHotelId }: { assignedHotelId?: string }) {
  const [hotels, setHotels] = useState<Hotel[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [tab, setTab] = useState<Tab>('profile');
  const [profile, setProfile] = useState<ProfileForm>(emptyProfile);
  const [policies, setPolicies] = useState(emptyPolicies);
  const [tiers, setTiers] = useState<TierRow[]>([]);
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<Msg | null>(null);

  const hotel = hotels.find((h) => h._id === selectedId) ?? null;

  // Loads every hotel this moderator owns. Keeps the requested hotel selected when possible.
  const refreshHotels = useCallback(async (keepId?: string) => {
    const list = await apiFetch<Hotel[]>('/hotels/mine');
    const safeList = Array.isArray(list) ? list : [];

    setHotels(safeList);
    setSelectedId((current) => {
      const want = keepId ?? current;
      if (want && safeList.some((h) => h._id === want)) return want;
      return safeList[0]?._id ?? '';
    });
  }, []);

  useEffect(() => {
    refreshHotels(assignedHotelId).catch((err) =>
      setMessage({ type: 'error', text: errText(err) }),
    );
  }, [refreshHotels, assignedHotelId]);

  // Fill the forms when the selected hotel changes.
  useEffect(() => {
    if (!hotel) return;
    setProfile({
      name: hotel.name,
      city: hotel.city,
      country: hotel.country,
      address: hotel.address ?? '',
      description: hotel.description ?? '',
      starClass: hotel.starClass ? String(hotel.starClass) : '',
      amenities: (hotel.amenities ?? []).join(', '),
      photos: (hotel.photos ?? []).join('\n'),
    });
    setPolicies({
      checkInTime: hotel.checkInTime || '15:00',
      checkOutTime: hotel.checkOutTime || '12:00',
      cancellationPolicy: hotel.cancellationPolicy ?? '',
    });
    setTiers(
      (hotel.cancellationTiers ?? []).map((tier) => ({
        days: String(tier.daysBeforeCheckIn),
        refund: String(tier.refundPercentage),
      })),
    );
    setReservations([]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hotel?._id]);

  async function run(action: () => Promise<void>, okText: string) {
    setBusy(true);
    setMessage(null);
    try {
      await action();
      setMessage({ type: 'ok', text: okText });
    } catch (err) {
      setMessage({ type: 'error', text: errText(err) });
    } finally {
      setBusy(false);
    }
  }

  function chooseHotel(id: string) {
    setSelectedId(id);
    setTab('profile');
    setMessage(null);
  }

  function saveProfile(event: FormEvent) {
    event.preventDefault();
    if (!hotel) return;

    const photos = splitItems(profile.photos, /\n/);

    if (photos.some((url) => !/^https?:\/\//i.test(url))) {
      setMessage({ type: 'error', text: 'Each photo must be a web address starting with http:// or https://.' });
      return;
    }

    run(async () => {
      await apiFetch(`/hotels/${hotel._id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          name: profile.name.trim(),
          city: profile.city.trim(),
          country: profile.country.trim(),
          address: profile.address.trim(),
          description: profile.description,
          starClass: profile.starClass ? Number(profile.starClass) : null,
          amenities: splitItems(profile.amenities, /,/),
          photos,
        }),
      });
      await refreshHotels(hotel._id);
    }, 'Hotel profile saved.');
  }

  function savePolicies(event: FormEvent) {
    event.preventDefault();
    if (!hotel) return;

    const parsedTiers: CancellationTier[] = [];

    for (let i = 0; i < tiers.length; i++) {
      const days = Number(tiers[i].days);
      const refund = Number(tiers[i].refund);

      if (tiers[i].days.trim() === '' || !Number.isInteger(days) || days < 0) {
        setMessage({ type: 'error', text: `Tier ${i + 1}: days before check-in must be a whole number, 0 or more.` });
        return;
      }

      if (tiers[i].refund.trim() === '' || Number.isNaN(refund) || refund < 0 || refund > 100) {
        setMessage({ type: 'error', text: `Tier ${i + 1}: refund must be between 0 and 100.` });
        return;
      }

      parsedTiers.push({ daysBeforeCheckIn: days, refundPercentage: refund });
    }

    const dayValues = parsedTiers.map((tier) => tier.daysBeforeCheckIn);

    if (new Set(dayValues).size !== dayValues.length) {
      setMessage({ type: 'error', text: 'Each cancellation tier needs a different number of days before check-in.' });
      return;
    }

    run(async () => {
      await apiFetch(`/hotels/${hotel._id}/policies`, {
        method: 'PUT',
        body: JSON.stringify({ ...policies, cancellationTiers: parsedTiers }),
      });
      await refreshHotels(hotel._id);
    }, 'Policies saved.');
  }

  function loadReservations() {
    if (!hotel) return;

    run(async () => {
      const data = await apiFetch<Reservation[]>(`/hotels/${hotel._id}/reservations`);
      setReservations(Array.isArray(data) ? data : []);
    }, 'Reservations loaded.');
  }

  const tabs: { id: Tab; label: string }[] = [
    { id: 'profile', label: 'Hotel profile' },
    { id: 'rooms', label: 'Rooms and availability' },
    { id: 'policies', label: 'Policies' },
    { id: 'reservations', label: 'Reservations' },
  ];

  return (
    <main
      style={{
        maxWidth: '1100px',
        margin: '0 auto',
        padding: '32px 20px',
        minHeight: '100vh',
        background: '#f1f5f9',
        color: '#0f172a',
      }}
    >
      <Link href="/hotels" style={{ color: '#2563eb', fontWeight: 600 }}>
        Back to Hotels
      </Link>

      <h1 style={{ fontSize: '32px', fontWeight: 700, marginTop: '12px' }}>
        Hotel Moderator Dashboard
      </h1>

      <section style={card}>
        <h2 style={{ marginTop: 0 }}>Your hotels</h2>

        {hotels.length === 0 ? (
          <p>You don&apos;t manage any hotels yet. Ask an admin to assign one to your account.</p>
        ) : (
          <label style={{ display: 'grid', gap: '6px', minWidth: '320px', maxWidth: '520px' }}>
            Managing
            <select
              style={input}
              value={selectedId}
              onChange={(e) => chooseHotel(e.target.value)}
              disabled={busy}
            >
              {hotels.map((h) => (
                <option key={h._id} value={h._id}>
                  {h.name} ({h.city})
                </option>
              ))}
            </select>
          </label>
        )}
      </section>

      {message && (
        <p
          role={message.type === 'error' ? 'alert' : 'status'}
          style={{
            background: message.type === 'error' ? '#fee2e2' : '#dcfce7',
            color: message.type === 'error' ? '#991b1b' : '#166534',
            padding: '12px',
            borderRadius: '8px',
          }}
        >
          {message.text}
        </p>
      )}

      <nav style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginBottom: '24px' }}>
        {tabs.map((item) => {
          const needsHotel = item.id !== 'profile';
          const disabled = busy || ((needsHotel || item.id === 'profile') && !hotel);

          return (
            <button
              key={item.id}
              type="button"
              disabled={disabled}
              onClick={() => {
                setTab(item.id);
                setMessage(null);
              }}
              style={{
                ...button,
                background: tab === item.id ? '#2563eb' : '#64748b',
                opacity: disabled ? 0.5 : 1,
              }}
            >
              {item.label}
            </button>
          );
        })}
      </nav>

      {hotel && tab === 'profile' && (
        <section style={card}>
          <h2 style={{ marginTop: 0 }}>Edit hotel profile</h2>

          <form onSubmit={saveProfile} style={{ display: 'grid', gap: '14px', maxWidth: '520px' }}>
            <label style={{ display: 'grid', gap: '6px' }}>
              Hotel name
              <input
                style={input}
                value={profile.name}
                onChange={(e) => setProfile({ ...profile, name: e.target.value })}
                minLength={2}
                required
              />
            </label>
            <label style={{ display: 'grid', gap: '6px' }}>
              City
              <input
                style={input}
                value={profile.city}
                onChange={(e) => setProfile({ ...profile, city: e.target.value })}
                required
              />
            </label>
            <label style={{ display: 'grid', gap: '6px' }}>
              Country
              <input
                style={input}
                value={profile.country}
                onChange={(e) => setProfile({ ...profile, country: e.target.value })}
                required
              />
            </label>
            <label style={{ display: 'grid', gap: '6px' }}>
              Address
              <input
                style={input}
                value={profile.address}
                placeholder="Street and number"
                onChange={(e) => setProfile({ ...profile, address: e.target.value })}
              />
            </label>
            <label style={{ display: 'grid', gap: '6px' }}>
              Star class
              <select
                style={input}
                value={profile.starClass}
                onChange={(e) => setProfile({ ...profile, starClass: e.target.value })}
              >
                <option value="">Not set</option>
                {STAR_OPTIONS.map((star) => (
                  <option key={star} value={star}>
                    {star} star{star > 1 ? 's' : ''}
                  </option>
                ))}
              </select>
            </label>
            <label style={{ display: 'grid', gap: '6px' }}>
              Amenities
              <input
                style={input}
                value={profile.amenities}
                placeholder="Pool, Wi-Fi, Parking"
                onChange={(e) => setProfile({ ...profile, amenities: e.target.value })}
              />
              <span style={{ fontSize: '13px', color: '#64748b' }}>Separate with commas.</span>
            </label>
            <label style={{ display: 'grid', gap: '6px' }}>
              Photo links
              <textarea
                style={input}
                rows={3}
                value={profile.photos}
                placeholder={'https://example.com/lobby.jpg'}
                onChange={(e) => setProfile({ ...profile, photos: e.target.value })}
              />
              <span style={{ fontSize: '13px', color: '#64748b' }}>One link per line.</span>
            </label>
            <label style={{ display: 'grid', gap: '6px' }}>
              Description
              <textarea
                style={input}
                rows={4}
                value={profile.description}
                onChange={(e) => setProfile({ ...profile, description: e.target.value })}
              />
            </label>
            <div>
              <button type="submit" disabled={busy} style={button}>
                Save profile
              </button>
            </div>
          </form>
        </section>
      )}

      {hotel && tab === 'rooms' && <RoomsPanel key={hotel._id} hotelId={hotel._id} />}

      {hotel && tab === 'policies' && (
        <section style={card}>
          <h2 style={{ marginTop: 0 }}>Hotel policies</h2>

          <form onSubmit={savePolicies} style={{ display: 'grid', gap: '14px', maxWidth: '620px' }}>
            <label style={{ display: 'grid', gap: '6px' }}>
              Check-in time
              <input
                type="time"
                style={input}
                value={policies.checkInTime}
                onChange={(e) => setPolicies({ ...policies, checkInTime: e.target.value })}
                required
              />
            </label>
            <label style={{ display: 'grid', gap: '6px' }}>
              Check-out time
              <input
                type="time"
                style={input}
                value={policies.checkOutTime}
                onChange={(e) => setPolicies({ ...policies, checkOutTime: e.target.value })}
                required
              />
            </label>
            <label style={{ display: 'grid', gap: '6px' }}>
              Cancellation policy (shown to guests)
              <textarea
                style={input}
                rows={4}
                value={policies.cancellationPolicy}
                onChange={(e) =>
                  setPolicies({ ...policies, cancellationPolicy: e.target.value })
                }
              />
            </label>

            <div>
              <h3 style={{ margin: '8px 0 4px' }}>Refund tiers</h3>
              <p style={{ margin: '0 0 12px', color: '#64748b', fontSize: '14px' }}>
                Refund by days left before check-in. The largest threshold the days left reach applies.
                With no tiers, cancellations are refunded 0%.
              </p>

              {tiers.map((row, index) => (
                <div
                  key={index}
                  style={{ display: 'flex', gap: '10px', alignItems: 'flex-end', flexWrap: 'wrap', marginBottom: '10px' }}
                >
                  <label style={{ display: 'grid', gap: '6px' }}>
                    Days before check-in
                    <input
                      type="number"
                      min={0}
                      step={1}
                      style={{ ...input, width: '170px', height: '42px' }}
                      value={row.days}
                      onChange={(e) =>
                        setTiers(tiers.map((t, i) => (i === index ? { ...t, days: e.target.value } : t)))
                      }
                      required
                    />
                  </label>
                  <label style={{ display: 'grid', gap: '6px' }}>
                    Refund (%)
                    <input
                      type="number"
                      min={0}
                      max={100}
                      step={1}
                      style={{ ...input, width: '130px', height: '42px' }}
                      value={row.refund}
                      onChange={(e) =>
                        setTiers(tiers.map((t, i) => (i === index ? { ...t, refund: e.target.value } : t)))
                      }
                      required
                    />
                  </label>
                  <button
                    type="button"
                    style={{ ...rowButton, background: '#dc2626' }}
                    onClick={() => setTiers(tiers.filter((_, i) => i !== index))}
                  >
                    Remove
                  </button>
                </div>
              ))}

              <button
                type="button"
                style={{ ...button, background: '#475569' }}
                onClick={() => setTiers([...tiers, { days: '', refund: '' }])}
              >
                + Add tier
              </button>
            </div>

            <div>
              <button type="submit" disabled={busy} style={button}>
                Save policies
              </button>
            </div>
          </form>
        </section>
      )}

      {hotel && tab === 'reservations' && (
        <section style={card}>
          <h2 style={{ marginTop: 0 }}>Reservations</h2>

          <button type="button" onClick={loadReservations} disabled={busy} style={button}>
            Refresh reservations
          </button>

          {reservations.length === 0 ? (
            <p>No reservations loaded.</p>
          ) : (
            <div style={{ overflowX: 'auto', marginTop: '16px' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                <thead>
                  <tr>
                    {['Reference', 'Check-in', 'Check-out', 'Guests', 'Total', 'Status'].map((h) => (
                      <th key={h} style={{ padding: '10px', background: '#f1f5f9' }}>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {reservations.map((r) => (
                    <tr key={r._id} style={{ borderTop: '1px solid #e2e8f0' }}>
                      <td style={{ padding: '10px' }}>{r.bookingReference}</td>
                      <td style={{ padding: '10px' }}>
                        {new Date(r.checkInDate).toLocaleDateString('en-GB', { timeZone: 'UTC' })}
                      </td>
                      <td style={{ padding: '10px' }}>
                        {new Date(r.checkOutDate).toLocaleDateString('en-GB', { timeZone: 'UTC' })}
                      </td>
                      <td style={{ padding: '10px' }}>{r.guests}</td>
                      <td style={{ padding: '10px' }}>{Number(r.totalPrice).toFixed(2)} EGP</td>
                      <td style={{ padding: '10px', textTransform: 'capitalize' }}>{r.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </main>
  );
}

function ModeratorAccess() {
  const { user, loading } = useAuth();

  if (loading || !user) return null;

  const role = user.role.toLowerCase().replace(/[\s_-]/g, '');

  if (role !== 'hotelmoderator') {
    return (
      <main style={{ maxWidth: '800px', margin: '32px auto', padding: '20px' }}>
        <section style={card}>
          <h1>Access denied</h1>
          <p>Only hotel moderators can access this dashboard.</p>
          <Link href="/hotels">Back to Hotels</Link>
        </section>
      </main>
    );
  }

  const assignedHotelId =
    (user as unknown as { assignedHotelId?: string | null }).assignedHotelId || undefined;

  return <ModeratorDashboard key={user.id} assignedHotelId={assignedHotelId} />;
}

export default function HotelModeratorPage() {
  return (
    <RouteGuard requireAuth>
      <ModeratorAccess />
    </RouteGuard>
  );
}