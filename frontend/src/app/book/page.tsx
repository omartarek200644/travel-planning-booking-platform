'use client';

import { Suspense, useState, type FormEvent } from 'react';
import { useSearchParams } from 'next/navigation';
import { apiFetch } from '@/lib/api';

type PassengerForm = {
  fullName: string;
  dateOfBirth: string;
  passportNumber: string;
  extraBags: number;
  extraBagWeightKg: number;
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
  const [result, setResult] = useState<unknown>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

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
    setResult(null);
    setSubmitting(true);

    try {
      const data = await apiFetch('/flight-bookings/hold', {
        method: 'POST',
        body: JSON.stringify({ flightId, cabinClass, seats, passengers }),
      });
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Hold failed');
    } finally {
      setSubmitting(false);
    }
  }

  if (!flightId) {
    return <p>No flight selected. Go back to search.</p>;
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
            <input
              type="date"
              value={p.dateOfBirth}
              onChange={(e) => updatePassenger(i, 'dateOfBirth', e.target.value)}
              required
              className="rounded border px-3 py-2"
            />
            <input
              placeholder="Passport number"
              value={p.passportNumber}
              onChange={(e) =>
                updatePassenger(i, 'passportNumber', e.target.value)
              }
              required
              className="rounded border px-3 py-2"
            />
            <input
              type="number"
              min={0}
              placeholder="Extra bags"
              value={p.extraBags}
              onChange={(e) =>
                updatePassenger(i, 'extraBags', Number(e.target.value))
              }
              className="rounded border px-3 py-2"
            />
            <input
              type="number"
              min={0}
              placeholder="Extra bag weight (kg)"
              value={p.extraBagWeightKg}
              onChange={(e) =>
                updatePassenger(i, 'extraBagWeightKg', Number(e.target.value))
              }
              className="rounded border px-3 py-2"
            />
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

      {result !== null && (
        <pre className="mt-6 overflow-auto rounded bg-gray-100 p-3 text-xs text-black">
          {JSON.stringify(result, null, 2)}
        </pre>
      )}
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