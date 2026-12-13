'use client';

import { Suspense, useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { apiFetch } from '@/lib/api';

type PassengerForm = {
  fullName: string;
  dateOfBirth: string;
  passportNumber: string;
  extraBags: number;
  extraBagWeightKg: number;
};

type FlightInfo = {
  flightNumber?: string;
  departureAt?: string;
};

type HoldResult = {
  _id?: string;
  bookingId?: string;
  status: string;
  expiresAt?: string;
  totalPrice: number;
  baggageFee: number;
};

const emptyPassenger: PassengerForm = {
  fullName: '',
  dateOfBirth: '',
  passportNumber: '',
  extraBags: 0,
  extraBagWeightKg: 0,
};

function BookForm() {
  const params = useSearchParams();
  const flightId = params.get('flightId') ?? '';
  const cabinClass = params.get('cabinClass') ?? 'Economy';
  const seats = Number(params.get('seats') ?? '1');

  const [passengers, setPassengers] = useState<PassengerForm[]>(
    Array.from({ length: seats }, () => ({ ...emptyPassenger })),
  );
  const [flight, setFlight] = useState<FlightInfo | null>(null);
  const [hold, setHold] = useState<HoldResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!flightId) return;
    apiFetch<FlightInfo>(`/flights/${flightId}`)
      .then(setFlight)
      .catch(() => setFlight(null));
  }, [flightId]);

  function updatePassenger(
    index: number,
    field: keyof PassengerForm,
    value: string | number,
  ) {
    setPassengers((prev) =>
      prev.map((p, i) => (i === index ? { ...p, [field]: value } : p)),
    );
  }

  async function handleHold(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const data = await apiFetch<HoldResult>('/flight-bookings/hold', {
        method: 'POST',
        body: JSON.stringify({ flightId, cabinClass, seats, passengers }),
      });
      setHold(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Hold failed');
    } finally {
      setSubmitting(false);
    }
  }

  if (!flightId) {
    return <p>No flight selected. Go back to search.</p>;
  }

  if (hold) {
    const bookingId = hold.bookingId ?? hold._id;

    return (
      <main className="mx-auto w-full max-w-2xl p-6 space-y-6">
        <h1 className="text-2xl font-semibold">Booking summary</h1>

        <div className="border p-4 space-y-2">
          <p>Flight: {flight?.flightNumber ?? flightId}</p>
          {flight?.departureAt && (
            <p>Departure: {new Date(flight.departureAt).toLocaleString()}</p>
          )}
          <p>Cabin: {cabinClass} · {seats} seat(s)</p>
        </div>

        <div className="border p-4 space-y-2">
          <h2 className="font-semibold">Passengers</h2>
          <ul className="space-y-1">
            {passengers.map((p, i) => (
              <li key={i}>
                {p.fullName} · passport {p.passportNumber} · {p.extraBags} extra bag(s)
              </li>
            ))}
          </ul>
        </div>

        <div className="border p-4 space-y-1">
          <p>Baggage fee: {hold.baggageFee.toFixed(2)} EGP</p>
          <p className="font-semibold">Total: {hold.totalPrice.toFixed(2)} EGP</p>
        </div>

        <p className="text-sm text-gray-600">Seats are held for 10 minutes.</p>

        {bookingId ? (
          <Link
            href={`/checkout?bookingId=${bookingId}&expiresAt=${encodeURIComponent(hold.expiresAt ?? '')}`}
            className="inline-block bg-black text-white px-4 py-2"
          >
            Continue to payment
          </Link>
        ) : (
          <p className="text-red-600">The hold was created but no booking ID came back.</p>
        )}
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-2xl p-6">
      <h1 className="mb-2 text-2xl font-semibold">Passenger details</h1>
      <p className="mb-6 text-sm text-gray-500">
        {cabinClass} · {seats} seat(s)
      </p>

      <form onSubmit={handleHold} className="flex flex-col gap-6">
        {passengers.map((p, i) => (
          <fieldset key={i} className="flex flex-col gap-3 rounded border p-4">
            <legend className="px-1 font-medium">Passenger {i + 1}</legend>

            <input
              placeholder="Full name"
              value={p.fullName}
              onChange={(e) => updatePassenger(i, 'fullName', e.target.value)}
              required
              className="rounded border px-3 py-2"
            />

            <label className="flex items-center gap-3">
              <span className="w-28 shrink-0 text-sm font-medium">Birth date</span>
              <input
                type="date"
                value={p.dateOfBirth}
                onChange={(e) => updatePassenger(i, 'dateOfBirth', e.target.value)}
                required
                className="flex-1 rounded border px-3 py-2"
              />
            </label>

            <input
              placeholder="Passport number"
              value={p.passportNumber}
              onChange={(e) =>
                updatePassenger(i, 'passportNumber', e.target.value)
              }
              required
              className="rounded border px-3 py-2"
            />

            <label className="flex items-center gap-3">
              <span className="w-28 shrink-0 text-sm font-medium">Luggage</span>
              <input
                type="number"
                min={0}
                placeholder="Extra bags"
                value={p.extraBags}
                onChange={(e) =>
                  updatePassenger(i, 'extraBags', Number(e.target.value))
                }
                className="flex-1 rounded border px-3 py-2"
              />
            </label>

            <label className="flex items-center gap-3">
              <span className="w-28 shrink-0 text-sm font-medium">Weight (kg)</span>
              <input
                type="number"
                min={0}
                placeholder="Extra bag weight (kg)"
                value={p.extraBagWeightKg}
                onChange={(e) =>
                  updatePassenger(i, 'extraBagWeightKg', Number(e.target.value))
                }
                className="flex-1 rounded border px-3 py-2"
              />
            </label>
          </fieldset>
        ))}

        {error && <p className="text-red-600">{error}</p>}

        <button
          type="submit"
          disabled={submitting}
          className="rounded bg-black px-3 py-2 text-white disabled:opacity-50"
        >
          {submitting ? 'Holding seats...' : 'Hold seats'}
        </button>
      </form>
    </main>
  );
}

export default function BookPage() {
  return (
    <Suspense fallback={<p className="p-6">Loading...</p>}>
      <BookForm />
    </Suspense>
  );
}