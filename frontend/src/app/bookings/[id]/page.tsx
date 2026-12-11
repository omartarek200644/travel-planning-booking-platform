'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { apiFetch, ApiError } from '@/lib/api';
import { refundLine } from '@/lib/refund';

type Passenger = {
  fullName: string;
  dateOfBirth: string;
  passportNumber: string;
  extraBags: number;
  extraBagWeightKg: number;
};

type BookingDetails = {
  bookingId: string;
  reference: string | null;
  status: string;
  flightNumber: string;
  departureTime: string | null;
  arrivalTime: string | null;
  cabinClass: string;
  seats: number;
  passengers: Passenger[];
  baggageFee: number;
  totalPrice: number;
  confirmedAt: string | null;
  cancelledAt: string | null;
  refundPercent: number | null;
  refundAmount: number | null;
  refundStatus: string | null;
};

const API = process.env.NEXT_PUBLIC_API_URL;

function BookingDetailsContent() {
  const { id } = useParams<{ id: string }>();
  const [booking, setBooking] = useState<BookingDetails | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<BookingDetails>(`/flight-bookings/${id}/details`)
      .then(setBooking)
      .catch((err) =>
        setError(err instanceof ApiError ? err.message : 'Could not load this booking'),
      );
  }, [id]);

  if (error) {
    return (
      <main className="mx-auto max-w-2xl space-y-4 p-6">
        <Link href="/bookings" className="text-sm underline">
          Back to my bookings
        </Link>
        <p className="text-red-500">{error}</p>
      </main>
    );
  }

  if (!booking) {
    return <p className="p-6">Loading booking...</p>;
  }

  const canDownload = booking.status === 'CONFIRMED' || booking.status === 'COMPLETED';

  return (
    <main className="mx-auto w-full max-w-2xl space-y-6 px-4 py-8 sm:px-6">
      <Link href="/bookings" className="text-sm text-gray-400 underline">
        Back to my bookings
      </Link>

      <div className="space-y-1">
        <p className="text-xs uppercase tracking-widest text-gray-400">Booking reference</p>
        <h1 className="font-mono text-2xl font-bold">{booking.reference ?? 'Pending'}</h1>
        <p className="text-sm">Status: {booking.status}</p>
      </div>

      <section className="space-y-2 rounded-2xl border p-5">
        <h2 className="font-semibold">Flight</h2>
        <p>
          {booking.flightNumber} · {booking.cabinClass} · {booking.seats} seat(s)
        </p>
        {booking.departureTime && (
          <p className="text-sm text-gray-400">
            Departs: {new Date(booking.departureTime).toLocaleString()}
          </p>
        )}
        {booking.arrivalTime && (
          <p className="text-sm text-gray-400">
            Arrives: {new Date(booking.arrivalTime).toLocaleString()}
          </p>
        )}
      </section>

      <section className="space-y-3 rounded-2xl border p-5">
        <h2 className="font-semibold">Passengers</h2>
        <ul className="space-y-3">
          {booking.passengers.map((p, i) => (
            <li key={i} className="text-sm">
              <p className="font-medium">{p.fullName}</p>
              <p className="text-gray-400">
                Passport {p.passportNumber} · {p.extraBags} extra bag(s)
              </p>
            </li>
          ))}
        </ul>
      </section>

      <section className="space-y-1 rounded-2xl border p-5">
        <h2 className="font-semibold">Payment</h2>
        <p className="text-sm">Baggage fee: {booking.baggageFee.toFixed(2)} EGP</p>
        <p className="font-semibold">Total: {booking.totalPrice.toFixed(2)} EGP</p>
        {booking.confirmedAt && (
          <p className="text-sm text-gray-400">
            Confirmed: {new Date(booking.confirmedAt).toLocaleString()}
          </p>
        )}
      </section>

      {booking.cancelledAt && (
        <section className="space-y-1 rounded-2xl border p-5">
          <h2 className="font-semibold">Cancellation</h2>
          <p className="text-sm">
            Cancelled: {new Date(booking.cancelledAt).toLocaleString()}
          </p>
          <p className="text-sm">
            Refund: {refundLine(booking.refundAmount, booking.refundStatus)}
          </p>
          <p className="text-sm text-gray-400">
            Refund rate: {booking.refundPercent ?? 0}%
          </p>
        </section>
      )}

      {canDownload && (
        <a
          href={`${API}/flight-bookings/${booking.bookingId}/eticket`}
          className="inline-block rounded-full bg-white px-5 py-2 font-medium text-black"
        >
          Download e-ticket
        </a>
      )}
    </main>
  );
}

export default function BookingDetailsPage() {
  return (
    <Suspense fallback={<p className="p-6">Loading booking...</p>}>
      <BookingDetailsContent />
    </Suspense>
  );
}