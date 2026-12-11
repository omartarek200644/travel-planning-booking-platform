import Link from 'next/link';

const API_URL =
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000/api';

interface Airport {
  iataCode: string;
  city: string;
  name: string;
  timeZone: string;
}

interface Cabin {
  cabinClass: string;
  available: number;
  capacity: number;
  price: number;
  freeBags: number;
  maxBagWeightKg: number;
}

interface Flight {
  _id: string;
  flightNumber: string;
  airlineId: { name: string; code: string };
  departureAirportId: Airport;
  arrivalAirportId: Airport;
  departureTime: string;
  arrivalTime: string;
  status: string;
  cabins: Cabin[];
  extraBagPrice: number;
  maxExtraBagsPerPassenger: number;
  cancellationTiers: {
    daysBeforeDeparture: number;
    refundPercent: number;
  }[];
}

function formatLocalDateTime(date: string, timeZone: string) {
  return new Intl.DateTimeFormat('en-GB', {
    dateStyle: 'full',
    timeStyle: 'short',
    timeZone,
  }).format(new Date(date));
}

function calculateDuration(start: string, end: string) {
  const minutes =
    (new Date(end).getTime() - new Date(start).getTime()) / 60000;
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  return `${hours}h ${remainingMinutes}m`;
}

async function getFlight(id: string): Promise<Flight | null> {
  try {
    const response = await fetch(`${API_URL}/flights/${id}`, {
      cache: 'no-store',
      credentials: 'include',
    });

    if (!response.ok) return null;
    return response.json();
  } catch {
    return null;
  }
}

export default async function FlightDetailsPage({
  params,
}: {
  params: { id: string };
}) {
  const flight = await getFlight(params.id);

  if (!flight) {
    return (
      <main style={{ maxWidth: 900, margin: '40px auto', padding: 20 }}>
        <h1>Flight not found</h1>
        <p>We could not find this flight.</p>
        <Link href="/flights">Back to flight search</Link>
      </main>
    );
  }

  const departure = flight.departureAirportId;
  const arrival = flight.arrivalAirportId;

  return (
    <main style={{ maxWidth: 1000, margin: '40px auto', padding: '0 20px' }}>
      <Link href="/flights">← Back to search results</Link>

      <header style={{ margin: '30px 0' }}>
        <p>{flight.airlineId.name} · {flight.airlineId.code}</p>
        <h1>Flight {flight.flightNumber}</h1>
        <p>Status: {flight.status}</p>
      </header>

      <section style={{ padding: 24, border: '1px solid #ddd', borderRadius: 12, marginBottom: 25 }}>
        <h2>Flight itinerary</h2>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20, marginTop: 20 }}>
          <div>
            <h3>{departure.city} ({departure.iataCode})</h3>
            <p>{departure.name}</p>
            <strong>{formatLocalDateTime(flight.departureTime, departure.timeZone)}</strong>
            <p>Local departure time · {departure.timeZone}</p>
          </div>
          <div>
            <h3>{arrival.city} ({arrival.iataCode})</h3>
            <p>{arrival.name}</p>
            <strong>{formatLocalDateTime(flight.arrivalTime, arrival.timeZone)}</strong>
            <p>Local arrival time · {arrival.timeZone}</p>
          </div>
        </div>
        <p style={{ marginTop: 20 }}>
          <strong>Duration: </strong>
          {calculateDuration(flight.departureTime, flight.arrivalTime)}
        </p>
      </section>

      <section style={{ marginBottom: 25 }}>
        <h2>Available cabins</h2>
        {flight.cabins.map((cabin) => (
          <div key={cabin.cabinClass} style={{ border: '1px solid #ddd', borderRadius: 12, padding: 20, marginTop: 12 }}>
            <h3>{cabin.cabinClass}</h3>
            <p><strong>Price:</strong> EGP {cabin.price}</p>
            <p><strong>Available seats:</strong> {cabin.available}</p>
            <p><strong>Free baggage:</strong> {cabin.freeBags} bag(s)</p>
            <p><strong>Maximum baggage weight:</strong> {cabin.maxBagWeightKg} kg</p>
          </div>
        ))}
      </section>

      <section style={{ border: '1px solid #ddd', borderRadius: 12, padding: 20, marginBottom: 25 }}>
        <h2>Extra baggage policy</h2>
        <p>Price per extra bag: EGP {flight.extraBagPrice}</p>
        <p>Maximum extra bags per passenger: {flight.maxExtraBagsPerPassenger}</p>
      </section>

      <section style={{ border: '1px solid #ddd', borderRadius: 12, padding: 20, marginBottom: 30 }}>
        <h2>Cancellation and refund policy</h2>
        {flight.cancellationTiers.map((tier, index) => (
          <p key={index}>
            {tier.daysBeforeDeparture} days before departure: {tier.refundPercent}% refund
          </p>
        ))}
      </section>
    </main>
  );
}
