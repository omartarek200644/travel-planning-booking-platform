'use client';

import { CSSProperties, FormEvent, useEffect, useState } from 'react';

const API_URL =
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000/api';

type Airport = {
  _id: string;
  name: string;
  iataCode: string;
  city: string;
  country: string;
  timeZone: string;
};

const TIME_ZONES = [
  'Africa/Cairo',
  'Asia/Riyadh',
  'Asia/Dubai',
  'Europe/London',
  'Europe/Paris',
  'Europe/Berlin',
  'America/New_York',
  'Asia/Tokyo',
];

const EMPTY_FORM = {
  name: '',
  iataCode: '',
  city: '',
  country: '',
  timeZone: 'Africa/Cairo',
};

const fieldStyle: CSSProperties = {
  display: 'block',
  width: '100%',
  maxWidth: 360,
  padding: 8,
  marginTop: 4,
  marginBottom: 12,
};

const labelStyle: CSSProperties = {
  display: 'block',
  fontSize: 14,
  opacity: 0.8,
};

const cellStyle: CSSProperties = {
  padding: 12,
  borderBottom: '1px solid var(--border)',
  textAlign: 'left',
};

const buttonStyle: CSSProperties = {
  padding: '10px 16px',
  borderRadius: 8,
  border: '1px solid #2563eb',
  background: '#2563eb',
  color: '#fff',
  cursor: 'pointer',
};

async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    credentials: 'include',
    cache: 'no-store',
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
  });

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    const message = Array.isArray(data?.message)
      ? data.message.join(', ')
      : data?.message;

    throw new Error(message || 'Request failed.');
  }

  return data as T;
}

export default function AdminAirportsPage() {
  const [airports, setAirports] = useState<Airport[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState('');
  const [message, setMessage] = useState('');
  const [form, setForm] = useState(EMPTY_FORM);

  async function loadAirports() {
    setLoading(true);

    try {
      const data = await apiRequest<Airport[]>('/airports');
      setAirports(data);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Could not load airports.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAirports();
  }, []);

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setMessage('');

    const code = form.iataCode.trim().toUpperCase();

    try {
      await apiRequest('/airports', {
        method: 'POST',
        body: JSON.stringify({ ...form, iataCode: code }),
      });

      setForm(EMPTY_FORM);
      setMessage(`Airport ${code} added. Flights can now use it.`);
      await loadAirports();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Could not add airport.');
    } finally {
      setSaving(false);
    }
  }

  const term = search.trim().toLowerCase();

  const visibleAirports = airports.filter((airport) =>
    [airport.name, airport.iataCode, airport.city, airport.country]
      .join(' ')
      .toLowerCase()
      .includes(term),
  );

  return (
    <main style={{ maxWidth: 1100, margin: '0 auto', padding: 24 }}>
      <h1>Airports</h1>
      <p style={{ opacity: 0.75 }}>
        Airports are used by flights. Time zones must be valid IANA names so
        flight times convert correctly.
      </p>

      {message && (
        <p
          style={{
            padding: 12,
            borderRadius: 8,
            border: '1px solid var(--border)',
          }}
        >
          {message}
        </p>
      )}

      <section
        style={{
          border: '1px solid var(--border)',
          borderRadius: 12,
          padding: 20,
          marginTop: 24,
        }}
      >
        <h2 style={{ marginTop: 0 }}>Add airport</h2>

        <form onSubmit={handleCreate}>
          <label style={labelStyle}>Airport name</label>
          <input
            required
            minLength={2}
            style={fieldStyle}
            value={form.name}
            placeholder="e.g. Cairo International Airport"
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />

          <label style={labelStyle}>IATA code (3 letters)</label>
          <input
            required
            maxLength={3}
            style={{ ...fieldStyle, textTransform: 'uppercase' }}
            value={form.iataCode}
            placeholder="e.g. CAI"
            onChange={(e) => setForm({ ...form, iataCode: e.target.value })}
          />

          <label style={labelStyle}>City</label>
          <input
            required
            style={fieldStyle}
            value={form.city}
            onChange={(e) => setForm({ ...form, city: e.target.value })}
          />

          <label style={labelStyle}>Country</label>
          <input
            required
            style={fieldStyle}
            value={form.country}
            onChange={(e) => setForm({ ...form, country: e.target.value })}
          />

          <label style={labelStyle}>Time zone</label>
          <input
            required
            list="time-zones"
            style={fieldStyle}
            value={form.timeZone}
            placeholder="e.g. Africa/Cairo"
            onChange={(e) => setForm({ ...form, timeZone: e.target.value })}
          />
          <datalist id="time-zones">
            {TIME_ZONES.map((zone) => (
              <option key={zone} value={zone} />
            ))}
          </datalist>

          <button type="submit" disabled={saving} style={buttonStyle}>
            {saving ? 'Adding...' : 'Add airport'}
          </button>
        </form>
      </section>

      <section style={{ marginTop: 32 }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 12,
          }}
        >
          <h2 style={{ margin: 0 }}>All airports ({airports.length})</h2>
          <input
            placeholder="Search name, code, city or country"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ ...fieldStyle, maxWidth: 300, marginBottom: 0 }}
          />
        </div>

        {loading ? (
          <p>Loading airports...</p>
        ) : visibleAirports.length === 0 ? (
          <p>No airports match.</p>
        ) : (
          <div style={{ overflowX: 'auto', marginTop: 16 }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  <th style={cellStyle}>Code</th>
                  <th style={cellStyle}>Name</th>
                  <th style={cellStyle}>City</th>
                  <th style={cellStyle}>Country</th>
                  <th style={cellStyle}>Time zone</th>
                </tr>
              </thead>
              <tbody>
                {visibleAirports.map((airport) => (
                  <tr key={airport._id}>
                    <td style={cellStyle}>
                      <strong>{airport.iataCode}</strong>
                    </td>
                    <td style={cellStyle}>{airport.name}</td>
                    <td style={cellStyle}>{airport.city}</td>
                    <td style={cellStyle}>{airport.country}</td>
                    <td style={cellStyle}>{airport.timeZone}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}