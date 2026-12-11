
import Link from 'next/link';
import { Suspense } from 'react';

type SearchParams = {
  from?: string;
  to?: string;
  departureDate?: string;
  returnDate?: string;
  adults?: string;
  children?: string;
  infants?: string;
  cabinClass?: string;
  minPrice?: string;
  maxPrice?: string;
  sortBy?: string;
  sortOrder?: string;
};

type Airport = {
  _id: string;
  name: string;
  iataCode: string;
  city: string;
  country?: string;
  timeZone?: string;
};

type Airline = {
  _id?: string;
  name: string;
  code?: string;
  logoUrl?: string;
};

type Cabin = {
  _id?: string;
  cabinClass: string;
  available: number;
  capacity?: number;
  price: number;
  freeBaggageAllowance?: number;
  maxBaggageWeightKg?: number;
  freeBags?: number;
  maxBagWeightKg?: number;
};

type Flight = {
  _id: string;
  flightNumber: string;
  airlineId: Airline;
  departureAirportId: Airport;
  arrivalAirportId: Airport;
  departureTime: string;
  arrivalTime: string;
  status: string;
  cabins: Cabin[];
};

type SearchResponse = {
  tripType: 'ONE_WAY' | 'ROUND_TRIP';
  outboundFlights: Flight[];
  returnFlights?: Flight[];
};

const API_URL = (
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000/api'
).replace(/\/+$/, '');

const inputStyle = {
  width: '100%',
  padding: '12px',
  border: '1px solid #cccccc',
  borderRadius: '8px',
  background: '#ffffff',
  color: '#111827',
};

const buttonStyle = {
  padding: '12px 20px',
  borderRadius: '8px',
  background: '#2563eb',
  color: '#ffffff',
  border: 'none',
  cursor: 'pointer',
  fontWeight: 600,
};

async function getAirports(): Promise<Airport[]> {
  const response = await fetch(`${API_URL}/airports`, {
    cache: 'no-store',
    credentials: 'include',
  });

  if (!response.ok) {
    throw new Error('Unable to load airports.');
  }

  return response.json();
}

function buildSearchQuery(params: SearchParams): string {
  const query = new URLSearchParams();

  const fields: (keyof SearchParams)[] = [
    'from',
    'to',
    'departureDate',
    'returnDate',
    'adults',
    'children',
    'infants',
    'cabinClass',
    'minPrice',
    'maxPrice',
    'sortBy',
    'sortOrder',
  ];

  for (const field of fields) {
    const value = params[field];

    if (value !== undefined && value !== '') {
      query.set(field, value);
    }
  }

  return query.toString();
}

async function searchFlights(
  params: SearchParams,
): Promise<SearchResponse> {
  const query = buildSearchQuery(params);

  const response = await fetch(
    `${API_URL}/flights/search?${query}`,
    {
      cache: 'no-store',
      credentials: 'include',
    },
  );

  if (!response.ok) {
    const error = await response.json().catch(() => null);

    throw new Error(
      error?.message ||
        `Flight search failed (${response.status}).`,
    );
  }

  return response.json();
}

function formatTime(value: string, timeZone?: string): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat('en-GB', {
    dateStyle: 'medium',
    timeStyle: 'short',
    ...(timeZone ? { timeZone } : {}),
  }).format(date);
}

function getDuration(departure: string, arrival: string): string {
  const difference =
    new Date(arrival).getTime() - new Date(departure).getTime();

  if (!Number.isFinite(difference) || difference < 0) {
    return 'N/A';
  }

  const minutes = Math.floor(difference / 60000);
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;

  return `${hours}h ${remainingMinutes}m`;
}

function FlightCard({ flight }: { flight: Flight }) {
  const cabins = flight.cabins || [];

  return (
    <article
      style={{
        border: '1px solid #e2e8f0',
        borderRadius: '12px',
        padding: '20px',
        marginBottom: '16px',
        background: '#ffffff',
        color: '#111827',
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '12px',
        }}
      >
        <div>
          <h3 style={{ fontSize: '20px', fontWeight: 700 }}>
            {flight.airlineId?.name || 'Airline'}
          </h3>
          <p style={{ color: '#64748b' }}>
            Flight {flight.flightNumber}
          </p>
        </div>

        <span
          style={{
            background: '#dcfce7',
            color: '#166534',
            padding: '6px 12px',
            borderRadius: '20px',
            height: 'fit-content',
          }}
        >
          {flight.status}
        </span>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr auto 1fr',
          gap: '16px',
          alignItems: 'center',
          margin: '24px 0',
        }}
      >
        <div>
          <h2 style={{ fontSize: '26px', fontWeight: 700 }}>
            {flight.departureAirportId?.iataCode}
          </h2>
          <p>{flight.departureAirportId?.city}</p>
          <p style={{ fontWeight: 600 }}>
            {formatTime(
              flight.departureTime,
              flight.departureAirportId?.timeZone,
            )}
          </p>
        </div>

        <div style={{ textAlign: 'center', color: '#64748b' }}>
          <p>✈</p>
          <p style={{ fontSize: '13px' }}>
            {getDuration(flight.departureTime, flight.arrivalTime)}
          </p>
        </div>

        <div style={{ textAlign: 'right' }}>
          <h2 style={{ fontSize: '26px', fontWeight: 700 }}>
            {flight.arrivalAirportId?.iataCode}
          </h2>
          <p>{flight.arrivalAirportId?.city}</p>
          <p style={{ fontWeight: 600 }}>
            {formatTime(
              flight.arrivalTime,
              flight.arrivalAirportId?.timeZone,
            )}
          </p>
        </div>
      </div>

      <div
        style={{
          borderTop: '1px solid #e2e8f0',
          paddingTop: '16px',
        }}
      >
        <h4 style={{ fontWeight: 700, marginBottom: '12px' }}>
          Available cabins
        </h4>

        {cabins.length === 0 ? (
          <p>No available cabins.</p>
        ) : (
          <div style={{ display: 'grid', gap: '10px' }}>
            {cabins.map((cabin, index) => (
              <div
                key={cabin._id || `${cabin.cabinClass}-${index}`}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '8px',
                  padding: '12px',
                  background: '#f8fafc',
                  borderRadius: '8px',
                }}
              >
                <div>
                  <strong>{cabin.cabinClass}</strong>
                  <p style={{ color: '#64748b', fontSize: '13px' }}>
                    {cabin.available} seats available
                  </p>
                </div>

                <strong>
                  EGP {Number(cabin.price).toLocaleString('en-US')}
                </strong>
              </div>
            ))}
          </div>
        )}
      </div>

      <div style={{ marginTop: '18px' }}>
        <Link
          href={`/flights/${flight._id}`}
          style={{
            display: 'inline-block',
            background: '#2563eb',
            color: '#ffffff',
            padding: '10px 18px',
            borderRadius: '8px',
            textDecoration: 'none',
          }}
        >
          View Flight Details
        </Link>
      </div>
    </article>
  );
}

function FlightResults({
  title,
  flights,
}: {
  title: string;
  flights: Flight[];
}) {
  return (
    <section style={{ marginTop: '32px' }}>
      <h2 style={{ fontSize: '26px', fontWeight: 700, marginBottom: '16px' }}>
        {title} ({flights.length})
      </h2>

      {flights.length === 0 ? (
        <p
          style={{
            padding: '20px',
            background: '#fff7ed',
            borderRadius: '8px',
          }}
        >
          No flights found for these search criteria.
        </p>
      ) : (
        flights.map((flight) => (
          <FlightCard key={flight._id} flight={flight} />
        ))
      )}
    </section>
  );
}

async function FlightSearchContent({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;

  let airports: Airport[] = [];
  let airportError = '';
  let results: SearchResponse | null = null;
  let searchError = '';

  try {
    airports = await getAirports();
  } catch (error) {
    airportError =
      error instanceof Error ? error.message : 'Unable to load airports.';
  }

  const hasSearch =
    Boolean(params.from) &&
    Boolean(params.to) &&
    Boolean(params.departureDate);

  if (hasSearch) {
    try {
      results = await searchFlights(params);
    } catch (error) {
      searchError =
        error instanceof Error ? error.message : 'Flight search failed.';
    }
  }

  return (
    <main
      style={{
        maxWidth: '1200px',
        margin: '0 auto',
        padding: '32px 20px',
        color: '#111827',
      }}
    >
      <h1 style={{ fontSize: '36px', fontWeight: 700 }}>
        Find your flight
      </h1>

      <p style={{ color: '#64748b', marginBottom: '24px' }}>
        Search flights and find the best option for your trip.
      </p>

      {airportError && (
        <p role="alert" style={{ color: '#991b1b', marginBottom: '16px' }}>
          {airportError}
        </p>
      )}

      <form
        action="/flights"
        method="get"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
          gap: '16px',
          padding: '24px',
          background: '#f8fafc',
          border: '1px solid #e2e8f0',
          borderRadius: '12px',
        }}
      >
        <label>
          From
          <select name="from" defaultValue={params.from || ''} required style={inputStyle}>
            <option value="">Select departure airport</option>
            {airports.map((airport) => (
              <option key={airport._id} value={airport.iataCode}>
                {airport.city} ({airport.iataCode})
              </option>
            ))}
          </select>
        </label>

        <label>
          To
          <select name="to" defaultValue={params.to || ''} required style={inputStyle}>
            <option value="">Select arrival airport</option>
            {airports.map((airport) => (
              <option key={airport._id} value={airport.iataCode}>
                {airport.city} ({airport.iataCode})
              </option>
            ))}
          </select>
        </label>

        <label>
          Departure date
          <input
            type="date"
            name="departureDate"
            defaultValue={params.departureDate || ''}
            required
            style={inputStyle}
          />
        </label>

        <label>
          Return date (optional)
          <input
            type="date"
            name="returnDate"
            defaultValue={params.returnDate || ''}
            style={inputStyle}
          />
        </label>

        <label>
          Adults
          <input
            type="number"
            name="adults"
            min="1"
            step="1"
            defaultValue={params.adults || '1'}
            required
            style={inputStyle}
          />
        </label>

        <label>
          Children
          <input
            type="number"
            name="children"
            min="0"
            step="1"
            defaultValue={params.children || '0'}
            style={inputStyle}
          />
        </label>

        <label>
          Infants
          <input
            type="number"
            name="infants"
            min="0"
            step="1"
            defaultValue={params.infants || '0'}
            style={inputStyle}
          />
        </label>

        <label>
          Cabin class
          <select
            name="cabinClass"
            defaultValue={params.cabinClass || ''}
            style={inputStyle}
          >
            <option value="">Any cabin</option>
            <option value="Economy">Economy</option>
            <option value="Premium Economy">Premium Economy</option>
            <option value="Business">Business</option>
            <option value="First">First</option>
          </select>
        </label>

        <label>
          Minimum price
          <input
            type="number"
            name="minPrice"
            min="0"
            step="0.01"
            defaultValue={params.minPrice || ''}
            style={inputStyle}
          />
        </label>

        <label>
          Maximum price
          <input
            type="number"
            name="maxPrice"
            min="0"
            step="0.01"
            defaultValue={params.maxPrice || ''}
            style={inputStyle}
          />
        </label>

        <label>
          Sort by
          <select
            name="sortBy"
            defaultValue={params.sortBy || 'departureTime'}
            style={inputStyle}
          >
            <option value="departureTime">Departure time</option>
            <option value="price">Price</option>
          </select>
        </label>

        <label>
          Sort order
          <select
            name="sortOrder"
            defaultValue={params.sortOrder || 'asc'}
            style={inputStyle}
          >
            <option value="asc">Ascending</option>
            <option value="desc">Descending</option>
          </select>
        </label>

        <button type="submit" style={buttonStyle}>
          Search Flights
        </button>

        <Link
          href="/flights"
          style={{
            padding: '12px',
            textAlign: 'center',
            border: '1px solid #cccccc',
            borderRadius: '8px',
          }}
        >
          Reset Search
        </Link>
      </form>

      {searchError && (
        <p
          role="alert"
          style={{
            color: '#991b1b',
            background: '#fee2e2',
            padding: '16px',
            borderRadius: '8px',
            marginTop: '24px',
          }}
        >
          {searchError}
        </p>
      )}

      {results && (
        <>
          <FlightResults
            title="Outbound flights"
            flights={results.outboundFlights || []}
          />

          {results.tripType === 'ROUND_TRIP' && (
            <FlightResults
              title="Return flights"
              flights={results.returnFlights || []}
            />
          )}
        </>
      )}
    </main>
  );
}

export default function FlightsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  return (
    <Suspense fallback={<p>Loading flights...</p>}>
      <FlightSearchContent searchParams={searchParams} />
    </Suspense>
  );
}
