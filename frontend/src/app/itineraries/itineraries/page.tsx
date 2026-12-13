'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { apiFetch, ApiError } from '@/lib/api';

// Shape of one itinerary as returned by GET /api/itineraries.
// MongoDB documents use _id; "id" is kept as a fallback in case the API ever maps it.
type Itinerary = {
  _id?: string;
  id?: string;
  title: string;
  country: string;
  startDate: string;
  isPublic: boolean;
  days?: unknown[];
};

const cardStyle: React.CSSProperties = {
  background: '#ffffff',
  border: '1px solid #cbd5e1',
  borderRadius: '12px',
  padding: '1.25rem',
  display: 'flex',
  flexDirection: 'column',
  gap: '0.6rem',
};

const outlineButton: React.CSSProperties = {
  display: 'block',
  textAlign: 'center',
  minHeight: '44px',
  lineHeight: '44px',
  border: '2px solid #1e3a8a',
  borderRadius: '8px',
  color: '#1e3a8a',
  fontWeight: 600,
  textDecoration: 'none',
  background: 'transparent',
  cursor: 'pointer',
};

const dangerButton: React.CSSProperties = {
  minHeight: '44px',
  border: 'none',
  borderRadius: '8px',
  background: '#b91c1c',
  color: '#ffffff',
  fontWeight: 600,
  cursor: 'pointer',
};

function idOf(it: Itinerary): string {
  // Read _id first, because that is what MongoDB returns.
  return it._id ?? it.id ?? '';
}

function formatDate(value: string): string {
  return new Date(value).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export default function ItinerariesPage() {
  const [items, setItems] = useState<Itinerary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const data = await apiFetch<Itinerary[]>('/itineraries');
        if (!cancelled) setItems(data);
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof ApiError && err.status === 401
              ? 'Please log in to view your itineraries.'
              : 'Failed to load itineraries.',
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  async function handleDelete(it: Itinerary) {
    const id = idOf(it);

    if (!id) {
      setError('This itinerary has no ID, so it cannot be deleted.');
      return;
    }

    if (!window.confirm(`Delete "${it.title}"? This cannot be undone.`)) {
      return;
    }

    setBusyId(id);
    setError(null);

    try {
      await apiFetch(`/itineraries/${id}`, { method: 'DELETE' });
      // Remove the card locally instead of reloading the whole list.
      setItems((prev) => prev.filter((item) => idOf(item) !== id));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to delete itinerary.',
      );
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="container" style={{ padding: '2rem 1rem' }}>
      <header
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '1rem',
          marginBottom: '1.5rem',
        }}
      >
        <h1 style={{ fontSize: '1.75rem', fontWeight: 700 }}>My itineraries</h1>
        <Link
          href="/itineraries/new"
          style={{
            ...outlineButton,
            padding: '0 1.25rem',
            background: '#1e3a8a',
            color: '#ffffff',
          }}
        >
          New itinerary
        </Link>
      </header>

      {error && (
        <div
          role="alert"
          style={{
            background: '#fef2f2',
            border: '1px solid #b91c1c',
            color: '#b91c1c',
            borderRadius: '8px',
            padding: '0.9rem 1rem',
            marginBottom: '1.25rem',
          }}
        >
          {error}
        </div>
      )}

      {loading ? (
        <p>Loading itineraries…</p>
      ) : items.length === 0 ? (
        <p>No itineraries yet. Create your first one with “New itinerary”.</p>
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))',
            gap: '1.25rem',
          }}
        >
          {items.map((it) => {
            const id = idOf(it);
            const isBusy = busyId === id;

            return (
              <article key={id || it.title} style={cardStyle}>
                <span
                  style={{
                    alignSelf: 'flex-start',
                    fontSize: '0.8rem',
                    fontWeight: 600,
                    padding: '0.2rem 0.6rem',
                    borderRadius: '999px',
                    background: '#e0e7ff',
                    color: '#1e3a8a',
                  }}
                >
                  {it.isPublic ? 'Public' : 'Private'}
                </span>

                <h2 style={{ fontSize: '1.2rem', fontWeight: 700 }}>{it.title}</h2>
                <p>📍 {it.country}</p>
                <p>📅 {formatDate(it.startDate)}</p>
                <p>🗓️ {it.days?.length ?? 0} days</p>

                <div style={{ marginTop: 'auto', display: 'grid', gap: '0.6rem' }}>
                  <Link href={`/itineraries/${id}`} style={outlineButton}>
                    View Itinerary
                  </Link>
                  <button
                    type="button"
                    onClick={() => handleDelete(it)}
                    disabled={isBusy}
                    style={{ ...dangerButton, opacity: isBusy ? 0.6 : 1 }}
                  >
                    {isBusy ? 'Deleting…' : 'Delete Itinerary'}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}