
import Link from 'next/link';
import { Suspense } from 'react';

type SearchParams = {
  destination?: string;
  checkInDate?: string;
  checkOutDate?: string;
  guests?: string;
  minPrice?: string;
  maxPrice?: string;
  sortBy?: string;
  sortOrder?: string;
  page?: string;
};

type Hotel = {
  _id: string;
  name: string;
  city: string;
  country: string;
  description?: string;
  lowestPricePerNight: number;
  availableRooms: {
    _id: string;
    name: string;
    capacity: number;
    pricePerNight: number;
  }[];
};

type SearchResponse = {
  hotels: Hotel[];
  pagination: {
    page: number;
    limit: number;
    totalResults: number;
    totalPages: number;
  };
};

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
};

function buildParams(params: SearchParams) {
  const query = new URLSearchParams();

  Object.entries(params).forEach(([key, value]) => {
    if (typeof value === 'string' && value.trim()) {
      query.set(key, value);
    }
  });

  return query;
}

async function searchHotels(
  params: SearchParams,
): Promise<SearchResponse> {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL;

  if (!apiUrl) {
    throw new Error('API URL is not configured.');
  }

  const base = apiUrl.replace(/\/+$/, '');
  const apiBase = base.endsWith('/api')
    ? base
    : `${base}/api`;

  const query = buildParams(params);
  query.set('limit', '10');

  const response = await fetch(
    `${apiBase}/hotels/search?${query.toString()}`,
    {
      credentials: 'include',
      cache: 'no-store',
    },
  );

  if (!response.ok) {
    const error = await response.json().catch(() => null);

    const message = Array.isArray(error?.message)
      ? error.message.join(', ')
      : error?.message;

    throw new Error(
      message || 'Unable to search hotels.',
    );
  }

  return response.json();
}

async function HotelSearchContent({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;

  const hasSearch = Boolean(
    params.destination &&
      params.checkInDate &&
      params.checkOutDate &&
      params.guests,
  );

  let results: SearchResponse | null = null;
  let error = '';

  if (hasSearch) {
    try {
      if (
        new Date(params.checkOutDate!) <=
        new Date(params.checkInDate!)
      ) {
        throw new Error(
          'Check-out must be after check-in.',
        );
      }

      results = await searchHotels(params);
    } catch (err) {
      error =
        err instanceof Error
          ? err.message
          : 'Something went wrong.';
    }
  }

  function pageLink(page: number) {
    const query = buildParams(params);
    query.set('page', String(page));

    return `/hotels?${query.toString()}`;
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
        Find your perfect hotel
      </h1>

      <p style={{ color: '#64748b', marginBottom: '24px' }}>
        Search hotels and find available rooms for your trip.
      </p>

      <form
        action="/hotels"
        method="get"
        style={{
          display: 'grid',
          gridTemplateColumns:
            'repeat(auto-fit, minmax(200px, 1fr))',
          gap: '16px',
          padding: '24px',
          background: '#f8fafc',
          border: '1px solid #e2e8f0',
          borderRadius: '12px',
        }}
      >
        <label>
          Destination
          <input
            name="destination"
            placeholder="City or country"
            defaultValue={params.destination || ''}
            required
            style={inputStyle}
          />
        </label>

        <label>
          Check-in
          <input
            type="date"
            name="checkInDate"
            defaultValue={params.checkInDate || ''}
            required
            style={inputStyle}
          />
        </label>

        <label>
          Check-out
          <input
            type="date"
            name="checkOutDate"
            defaultValue={params.checkOutDate || ''}
            required
            style={inputStyle}
          />
        </label>

        <label>
          Guests
          <input
            type="number"
            name="guests"
            min="1"
            step="1"
            defaultValue={params.guests || '1'}
            required
            style={inputStyle}
          />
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
            defaultValue={params.sortBy || 'name'}
            style={inputStyle}
          >
            <option value="name">Hotel name</option>
            <option value="city">City</option>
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
          Search Hotels
        </button>

        <Link
          href="/hotels"
          style={{
            padding: '12px',
            textAlign: 'center',
            border: '1px solid #cccccc',
            borderRadius: '8px',
          }}
        >
          Reset Filters
        </Link>
      </form>

      {error && (
        <p
          role="alert"
          style={{
            marginTop: '24px',
            padding: '16px',
            background: '#fee2e2',
            color: '#991b1b',
            borderRadius: '8px',
          }}
        >
          {error}
        </p>
      )}

      {!hasSearch && (
        <p style={{ marginTop: '24px' }}>
          Enter your destination and travel dates to search.
        </p>
      )}

      {results && (
        <section style={{ marginTop: '32px' }}>
          <h2
            style={{
              fontSize: '24px',
              fontWeight: 600,
              marginBottom: '16px',
            }}
          >
            {results.pagination.totalResults} hotels found
          </h2>

          {results.hotels.length === 0 && (
            <p>
              No hotels match your search. Try different
              dates or filters.
            </p>
          )}

          <div
            style={{
              display: 'grid',
              gridTemplateColumns:
                'repeat(auto-fit, minmax(280px, 1fr))',
              gap: '20px',
            }}
          >
            {results.hotels.map((hotel) => (
              <article
                key={hotel._id}
                style={{
                  padding: '24px',
                  background: '#ffffff',
                  border: '1px solid #e2e8f0',
                  borderRadius: '12px',
                  boxShadow:
                    '0 2px 8px rgba(0,0,0,0.06)',
                }}
              >
                <h3
                  style={{
                    fontSize: '22px',
                    fontWeight: 600,
                  }}
                >
                  {hotel.name}
                </h3>

                <p style={{ color: '#64748b' }}>
                  {hotel.city}, {hotel.country}
                </p>

                <p style={{ marginTop: '12px' }}>
                  {hotel.description ||
                    'Explore available rooms and hotel details.'}
                </p>

                <p style={{ marginTop: '16px' }}>
                  {hotel.availableRooms.length} matching
                  room types
                </p>

                <p
                  style={{
                    fontSize: '22px',
                    fontWeight: 700,
                    color: '#2563eb',
                    margin: '16px 0',
                  }}
                >
                  From {hotel.lowestPricePerNight.toFixed(2)}
                  {' / night'}
                </p>

                <Link
                  href={`/hotels/${hotel._id}?${buildParams(
                    params,
                  ).toString()}`}
                  style={{
                    ...buttonStyle,
                    display: 'inline-block',
                    textDecoration: 'none',
                  }}
                >
                  View Hotel
                </Link>
              </article>
            ))}
          </div>

          {results.pagination.totalPages > 0 && (
            <nav
              aria-label="Hotel search pagination"
              style={{
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '16px',
                marginTop: '32px',
              }}
            >
              {results.pagination.page > 1 && (
                <Link
                  href={pageLink(
                    results.pagination.page - 1,
                  )}
                  style={buttonStyle}
                >
                  Previous
                </Link>
              )}

              <span>
                Page {results.pagination.page} of{' '}
                {results.pagination.totalPages}
              </span>

              {results.pagination.page <
                results.pagination.totalPages && (
                <Link
                  href={pageLink(
                    results.pagination.page + 1,
                  )}
                  style={buttonStyle}
                >
                  Next
                </Link>
              )}
            </nav>
          )}
        </section>
      )}
    </main>
  );
}

export default function HotelsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  return (
    <Suspense fallback={<p>Loading hotels...</p>}>
      <HotelSearchContent searchParams={searchParams} />
    </Suspense>
  );
}
