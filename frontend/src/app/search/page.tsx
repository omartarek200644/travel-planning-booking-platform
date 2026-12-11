'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { apiFetch } from '@/lib/api';

type Cabin = {
  cabinClass: string;
  price: number;
  available: number;
};

type Airport = {
  iataCode: string;
};

type Flight = {
  _id: string;
  departureTime: string;
  departureAirportId: Airport;
  arrivalAirportId: Airport;
  airlineId?: { name?: string };
  cabins: Cabin[];
};

type SearchResponse = {
  tripType: 'ONE_WAY' | 'ROUND_TRIP';
  outboundFlights: Flight[];
  returnFlights?: Flight[];
};

function FlightList({ flights }: { flights: Flight[] }) {
  if (flights.length === 0) {
    return <p>No flights found.</p>;
  }

  return (
    <ul className="flex flex-col gap-3">
      {flights.map((flight) => (
        <li key={flight._id} className="rounded border p-4">
          <p className="font-medium">
            {flight.airlineId?.name ?? 'Airline'} · {flight.departureAirportId.iataCode} → {flight.arrivalAirportId.iataCode}
          </p>
          <p className="text-sm text-gray-600">
            {new Date(flight.departureTime).toLocaleString()}
          </p>
          <ul className="mt-2 flex flex-col gap-2 text-sm">
            {flight.cabins.map((cabin) => (
              <li key={cabin.cabinClass} className="flex items-center gap-3">
                <span>
                  {cabin.cabinClass}: {cabin.price} ({cabin.available} left)
                </span>
                <Link
                  href={`/book?flightId=${flight._id}&cabinClass=${cabin.cabinClass}&seats=1`}
                  className="rounded bg-black px-2 py-1 text-xs text-white"
                >
                  Select
                </Link>
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ul>
  );
}

export default function SearchPage() {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [departureDate, setDepartureDate] = useState('');
  const [returnDate, setReturnDate] = useState('');
  const [adults, setAdults] = useState(1);
  const [cabinClass, setCabinClass] = useState('');
  const [result, setResult] = useState<SearchResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    const params = new URLSearchParams({
      from: from.trim().toUpperCase(),
      to: to.trim().toUpperCase(),
      departureDate,
      adults: String(adults),
    });

    if (returnDate) params.set('returnDate', returnDate);
    if (cabinClass) params.set('cabinClass', cabinClass);

    try {
      const data = await apiFetch<SearchResponse>(
        `/flights/search?${params.toString()}`,
      );
      setResult(data);
    } catch (err) {
      setResult(null);
      setError(err instanceof Error ? err.message : 'Search failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto w-full max-w-3xl p-6">
      <h1 className="mb-6 text-2xl font-semibold">Search flights</h1>

      <form onSubmit={handleSubmit} className="mb-8 grid grid-cols-2 gap-4">
        <input
          placeholder="From (e.g. CAI)"
          value={from}
          onChange={(e) => setFrom(e.target.value)}
          required
          className="rounded border px-3 py-2"
        />
        <input
          placeholder="To (e.g. DXB)"
          value={to}
          onChange={(e) => setTo(e.target.value)}
          required
          className="rounded border px-3 py-2"
        />
        <input
          type="date"
          value={departureDate}
          onChange={(e) => setDepartureDate(e.target.value)}
          required
          className="rounded border px-3 py-2"
        />
        <input
          type="date"
          value={returnDate}
          onChange={(e) => setReturnDate(e.target.value)}
          className="rounded border px-3 py-2"
        />
        <input
          type="number"
          min={1}
          value={adults}
          onChange={(e) => setAdults(Number(e.target.value))}
          className="rounded border px-3 py-2"
        />
        <select
          value={cabinClass}
          onChange={(e) => setCabinClass(e.target.value)}
          className="rounded border px-3 py-2"
        >
          <option value="">Any cabin</option>
          <option value="Economy">Economy</option>
          <option value="Business">Business</option>
        </select>

        <button
          type="submit"
          disabled={loading}
          className="col-span-2 rounded bg-black px-3 py-2 text-white disabled:opacity-50"
        >
          {loading ? 'Searching...' : 'Search'}
        </button>
      </form>

      {error && <p className="mb-4 text-red-600">{error}</p>}

      {result && (
        <section className="flex flex-col gap-6">
          <div>
            <h2 className="mb-3 text-lg font-semibold">Outbound</h2>
            <FlightList flights={result.outboundFlights} />
          </div>

          {result.returnFlights && (
            <div>
              <h2 className="mb-3 text-lg font-semibold">Return</h2>
              <FlightList flights={result.returnFlights} />
            </div>
          )}
        </section>
      )}
    </main>
  );
}