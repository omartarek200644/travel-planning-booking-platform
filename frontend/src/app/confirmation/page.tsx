'use client';

import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { apiFetch, ApiError } from '@/lib/api';

type Booking = {
  reference?: string;
  status: string;
  confirmedAt?: string;
  flightId: string;
  cabinClass: string;
  seats: number;
  passengers: { fullName: string; passportNumber: string; extraBags: number }[];
  baggageFee: number;
  totalPrice: number;
};

const API = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3000/api';

function ConfirmationContent() {
  const params = useSearchParams();
  const bookingId = params.get('bookingId') ?? '';
  const [booking, setBooking] = useState<Booking | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!bookingId) return;
    let cancelled = false;

    async function load(tries: number) {
      try {
        const data = await apiFetch<Booking>(`/flight-bookings/${bookingId}`);
        if (!cancelled) setBooking(data);
      } catch (err) {
        if (cancelled) return;
        // 409 means the webhook hasn't confirmed the payment yet: retry
        if (err instanceof ApiError && err.status === 409 && tries < 15) {
          setTimeout(() => load(tries + 1), 2000);
        } else {
          setError(err instanceof Error ? err.message : 'Could not load booking');
        }
      }
    }

    load(0);
    return () => {
      cancelled = true;
    };
  }, [bookingId]);

  if (!bookingId) return <p className="p-6">Missing booking ID.</p>;
  if (error) return <p className="p-6 text-red-600">{error}</p>;
  if (!booking) return <p className="p-6">Confirming your payment...</p>;

  return (
    <div className="max-w-xl mx-auto p-6 space-y-6">
      <h1 className="text-2xl font-bold">Booking confirmed</h1>

      <div className="border p-4 space-y-1">
        <p>
          Reference: <span className="font-mono">{booking.reference}</span>
        </p>
        <p>
          Cabin: {booking.cabinClass} · {booking.seats} seat(s)
        </p>
        <p>Total paid: {booking.totalPrice.toFixed(2)} USD</p>
      </div>

      <section>
        <h2 className="font-semibold mb-2">Passengers</h2>
        <ul className="space-y-1">
          {booking.passengers.map((p, i) => (
            <li key={i}>
              {p.fullName} · passport {p.passportNumber}
            </li>
          ))}
        </ul>
      </section>

      <a
        href={`${API}/flight-bookings/${bookingId}/eticket`}
        target="_blank"
        rel="noreferrer"
        className="inline-block bg-black text-white px-4 py-2"
      >
        Download e-ticket
      </a>
    </div>
  );
}

export default function ConfirmationPage() {
  return (
    <Suspense fallback={<p className="p-6">Loading...</p>}>
      <ConfirmationContent />
    </Suspense>
  );
}