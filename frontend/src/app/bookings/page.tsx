'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { apiFetch, ApiError } from '@/lib/api';
import { refundLine } from '@/lib/refund';

type BookingSummary = {
  bookingId: string;
  reference?: string;
  status: string;
  flightNumber: string;
  departureAt: string;
  cabinClass: string;
  seats: number;
  refundAmount?: number;
  refundStatus?: string | null;
  totalPrice: number;
};

type BookingList = {
  upcoming: BookingSummary[];
  past: BookingSummary[];
  cancelled: BookingSummary[];
};

type CancelPreview = {
  bookingId: string;
  reference?: string;
  totalPrice: number;
  cancellable: boolean;
  daysRemaining: number;
  refundPercent: number;
  refundAmount: number;
};

function BookingRow({ b, onChanged }: { b: BookingSummary; onChanged: () => void }) {
  const [preview, setPreview] = useState<CancelPreview | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const isConfirmed = b.status === 'CONFIRMED';
  const isPending = b.status === 'PENDING_PAYMENT';
  const isCancelled = b.status === 'CANCELLED';

  async function startCancel() {
    setBusy(true);
    setMessage(null);
    try {
      const data = await apiFetch<CancelPreview>(`/flight-bookings/${b.bookingId}/cancel-preview`);
      setPreview(data);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Could not load refund details');
    } finally {
      setBusy(false);
    }
  }

  async function confirmCancel() {
    setBusy(true);
    setMessage(null);
    try {
      await apiFetch(`/flight-bookings/${b.bookingId}/cancel`, {
        method: 'POST',
        body: JSON.stringify({ confirmRefund: true }),
      });
      onChanged();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Cancellation failed');
      setBusy(false);
    }
  }

  return (
    <li className="border p-4 space-y-3">
      <div className="flex justify-between items-center gap-4">
        <div className="space-y-1">
          <p className="font-mono font-semibold">{b.reference ?? 'Pending'}</p>
          <p>
            {b.flightNumber} · {b.cabinClass} · {b.seats} seat(s)
          </p>
          <p className="text-sm text-gray-600">
            {new Date(b.departureAt).toLocaleString()}
          </p>
          <p className="text-sm">Status: {b.status}</p>
          {isCancelled && (
            <p className="text-sm">Refund: {refundLine(b.refundAmount, b.refundStatus)}</p>
          )}
        </div>
        <div className="text-right space-y-2">
          <p>{b.totalPrice.toFixed(2)} USD</p>
          {!isPending && (
            <Link href={`/bookings/${b.bookingId}`} className="inline-block underline">
              View details
            </Link>
          )}
          {isPending && (
            <Link href={`/checkout?bookingId=${b.bookingId}`} className="inline-block underline">
              Complete payment
            </Link>
          )}
          {isConfirmed && !preview && (
            <button
              onClick={startCancel}
              disabled={busy}
              className="block underline text-red-600 disabled:opacity-50"
            >
              Cancel booking
            </button>
          )}
        </div>
      </div>

      {preview && (
        <div className="bg-gray-100 text-black p-3 text-sm space-y-2">
          {preview.cancellable ? (
            <>
              <p>
                Refund: {preview.refundAmount.toFixed(2)} USD ({preview.refundPercent}%),
                {' '}{preview.daysRemaining} day(s) before departure.
              </p>
              <div className="flex gap-3">
                <button
                  onClick={confirmCancel}
                  disabled={busy}
                  className="bg-red-600 text-white px-3 py-1 disabled:opacity-50"
                >
                  {busy ? 'Cancelling...' : 'Confirm cancel'}
                </button>
                <button
                  onClick={() => setPreview(null)}
                  disabled={busy}
                  className="underline"
                >
                  Keep booking
                </button>
              </div>
            </>
          ) : (
            <p>This booking can no longer be cancelled.</p>
          )}
        </div>
      )}

      {message && <p className="text-red-600 text-sm">{message}</p>}
    </li>
  );
}

function Section({
  title,
  items,
  onChanged,
}: {
  title: string;
  items: BookingSummary[];
  onChanged: () => void;
}) {
  return (
    <section className="space-y-3">
      <h2 className="text-xl font-semibold">{title}</h2>
      {items.length === 0 ? (
        <p className="text-gray-600">No bookings.</p>
      ) : (
        <ul className="space-y-3">
          {items.map((b) => (
            <BookingRow key={b.bookingId} b={b} onChanged={onChanged} />
          ))}
        </ul>
      )}
    </section>
  );
}

export default function BookingsPage() {
  const [data, setData] = useState<BookingList | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    apiFetch<BookingList>('/flight-bookings')
      .then(setData)
      .catch((err) => {
        if (err instanceof ApiError && err.status === 401) {
          setError('Please log in to see your bookings.');
        } else {
          setError(err instanceof Error ? err.message : 'Could not load bookings');
        }
      });
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (error) {
    return (
      <div className="max-w-2xl mx-auto p-6 space-y-3">
        <p className="text-red-600">{error}</p>
        {error.startsWith('Please log in') && (
          <Link href="/login" className="underline">Go to login</Link>
        )}
      </div>
    );
  }

  if (!data) return <p className="p-6">Loading your bookings...</p>;

  return (
    <div className="max-w-2xl mx-auto p-6 space-y-8">
      <h1 className="text-2xl font-bold">My bookings</h1>
      <Section title="Upcoming" items={data.upcoming} onChanged={load} />
      <Section title="Past" items={data.past} onChanged={load} />
      <Section title="Cancelled" items={data.cancelled} onChanged={load} />
    </div>
  );
}