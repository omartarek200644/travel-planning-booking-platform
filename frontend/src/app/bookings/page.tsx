'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { apiFetch, ApiError } from '@/lib/api';

type BookingSummary = {
  bookingId: string;
  reference?: string;
  status: string;
  flightNumber: string;
  departureAt: string;
  cabinClass: string;
  seats: number;
  totalPrice: number;
};

type BookingList = {
  upcoming: BookingSummary[];
  past: BookingSummary[];
  cancelled: BookingSummary[];
};

function BookingRow({ b }: { b: BookingSummary }) {
  const isConfirmed = b.status === 'CONFIRMED';
  const isPending = b.status === 'PENDING_PAYMENT';

  return (
    <li className="border p-4 flex justify-between items-center gap-4">
      <div className="space-y-1">
        <p className="font-mono font-semibold">{b.reference ?? 'Pending'}</p>
        <p>
          {b.flightNumber} · {b.cabinClass} · {b.seats} seat(s)
        </p>
        <p className="text-sm text-gray-600">
          {new Date(b.departureAt).toLocaleString()}
        </p>
        <p className="text-sm">Status: {b.status}</p>
      </div>
      <div className="text-right space-y-2">
        <p>{b.totalPrice.toFixed(2)} USD</p>
        {isConfirmed && (
          <Link href={`/confirmation?bookingId=${b.bookingId}`} className="inline-block underline">
            View booking
          </Link>
        )}
        {isPending && (
          <Link href={`/checkout?bookingId=${b.bookingId}`} className="inline-block underline">
            Complete payment
          </Link>
        )}
      </div>
    </li>
  );
}

function Section({ title, items }: { title: string; items: BookingSummary[] }) {
  return (
    <section className="space-y-3">
      <h2 className="text-xl font-semibold">{title}</h2>
      {items.length === 0 ? (
        <p className="text-gray-600">No bookings.</p>
      ) : (
        <ul className="space-y-3">
          {items.map((b) => (
            <BookingRow key={b.bookingId} b={b} />
          ))}
        </ul>
      )}
    </section>
  );
}

export default function BookingsPage() {
  const [data, setData] = useState<BookingList | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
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
      <Section title="Upcoming" items={data.upcoming} />
      <Section title="Past" items={data.past} />
      <Section title="Cancelled" items={data.cancelled} />
    </div>
  );
}