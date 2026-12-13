import Link from 'next/link';
import { Suspense } from 'react';
import { connection } from 'next/server';

type SearchParams = {
  destination?: string;
  checkInDate?: string;
  checkOutDate?: string;
  guests?: string;
  rooms?: string;
  minPrice?: string;
  maxPrice?: string;
  minRating?: string;
  minStars?: string;
  sortBy?: string;
  sortOrder?: string;
  page?: string;
};

type RoomLite = {
  _id: string;
  name: string;
  capacity: number;
  pricePerNight: number;
};

type SearchHotel = {
  _id: string;
  name: string;
  city: string;
  country: string;
  description?: string;
  starClass?: number;
  lowestPricePerNight: number;
  averageRating: number;
  availableRooms: RoomLite[];
};

type CatalogHotel = {
  _id: string;
  name: string;
  city: string;
  country: string;
  description?: string;
  rooms: RoomLite[];
};

type SearchResponse = {
  hotels: SearchHotel[];
  pagination: {
    page: number;
    limit: number;
    totalResults: number;
    totalPages: number;
  };
};

const colors = {
  ink: '#0f172a',
  muted: '#64748b',
  line: '#e2e8f0',
  brand: '#2563eb',
  page: '#f1f5f9',
};

const field: React.CSSProperties = {
  width: '100%',
  padding: '12px',
  border: '1px solid #cbd5e1',
  borderRadius: '10px',
  background: '#ffffff',
  color: colors.ink,
  boxSizing: 'border-box',
  fontSize: '15px',
};

const primary: React.CSSProperties = {
  display: 'inline-block',
  padding: '11px 18px',
  borderRadius: '10px',
  background: colors.brand,
  color: '#ffffff',
  border: 'none',
  textDecoration: 'none',
  fontWeight: 600,
  textAlign: 'center',
  cursor: 'pointer',
};

const secondary: React.CSSProperties = {
  ...primary,
  background: '#ffffff',
  color: colors.ink,
  border: `1px solid ${colors.line}`,
};

const heroButton: React.CSSProperties = {
  display: 'inline-block',
  marginTop: '20px',
  padding: '11px 18px',
  borderRadius: '10px',
  background: 'rgba(255, 255, 255, 0.15)',
  color: '#ffffff',
  border: '1px solid rgba(255, 255, 255, 0.4)',
  textDecoration: 'none',
  fontWeight: 600,
};

function apiBase() {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL;

  if (!apiUrl) {
    throw new Error('API URL is not configured.');
  }

  const base = apiUrl.replace(/\/+$/, '');
  return base.endsWith('/api') ? base : `${base}/api`;
}

function buildParams(params: SearchParams) {
  const query = new URLSearchParams();

  Object.entries(params).forEach(([key, value]) => {
    if (typeof value === 'string' && value.trim()) {
      query.set(key, value);
    }
  });

  return query;
}

async function searchHotels(params: SearchParams): Promise<SearchResponse> {
  const query = buildParams(params);
  query.set('limit', '9');

  const response = await fetch(`${apiBase()}/hotels/search?${query.toString()}`, {
    cache: 'no-store',
  });

  if (!response.ok) {
    const error = await response.json().catch(() => null);
    const message = Array.isArray(error?.message)
      ? error.message.join(', ')
      : error?.message;

    throw new Error(message || 'Unable to search hotels.');
  }

  return response.json();
}

async function loadCatalog(): Promise<CatalogHotel[]> {
  const response = await fetch(`${apiBase()}/hotels/catalog`, {
    cache: 'no-store',
  });

  if (!response.ok) {
    throw new Error('Unable to load hotels.');
  }

  const data = await response.json();
  return Array.isArray(data) ? data : [];
}

function HotelCard({
  href,
  name,
  city,
  country,
  description,
  price,
  roomLabel,
  rating,
  stars,
}: {
  href: string;
  name: string;
  city: string;
  country: string;
  description?: string;
  price: number | null;
  roomLabel: string;
  rating?: number;
  stars?: number;
}) {
  return (
    <article
      style={{
        background: '#ffffff',
        border: `1px solid ${colors.line}`,
        borderRadius: '16px',
        overflow: 'hidden',
        boxShadow: '0 4px 14px rgba(15, 23, 42, 0.06)',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <div
        style={{
          height: '110px',
          background: 'linear-gradient(135deg, #1e3a8a, #2563eb)',
          color: '#ffffff',
          display: 'flex',
          alignItems: 'flex-end',
          padding: '16px',
          fontSize: '30px',
          fontWeight: 800,
        }}
      >
        {name.charAt(0).toUpperCase()}
      </div>

      <div style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '8px', flex: 1 }}>
        <h3 style={{ margin: 0, fontSize: '20px', color: colors.ink }}>{name}</h3>
        <p style={{ margin: 0, color: colors.muted }}>
          {city}, {country}
        </p>

        {stars !== undefined && (
          <p style={{ margin: 0, color: '#334155', fontSize: '14px' }}>
            {'★'.repeat(stars)} {stars}-star hotel
          </p>
        )}

        {rating !== undefined && (
          <p style={{ margin: 0, color: '#334155', fontSize: '14px' }}>
            {rating > 0 ? `Guest rating ${rating.toFixed(1)} / 5` : 'No guest reviews yet'}
          </p>
        )}

        {description && (
          <p
            style={{
              margin: 0,
              color: '#334155',
              fontSize: '14px',
              lineHeight: 1.5,
              display: '-webkit-box',
              WebkitLineClamp: 2,
              WebkitBoxOrient: 'vertical',
              overflow: 'hidden',
            }}
          >
            {description}
          </p>
        )}

        <p style={{ margin: '4px 0', color: colors.muted, fontSize: '14px' }}>{roomLabel}</p>

        <div
          style={{
            marginTop: 'auto',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '12px',
            flexWrap: 'wrap',
          }}
        >
          <span style={{ fontWeight: 700, color: colors.brand, fontSize: '16px' }}>
            {price === null ? 'No rooms listed' : `From ${price.toFixed(2)} EGP / night`}
          </span>
          <Link href={href} style={primary}>
            View hotel
          </Link>
        </div>
      </div>
    </article>
  );
}

async function HotelSearchContent({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  // Tells Next.js this page depends on the current time, so it renders per request
  // instead of being prerendered. Must run before any new Date() call.
  await connection();

  const params = await searchParams;
  const today = new Date().toISOString().slice(0, 10);

  const hasSearch = Boolean(
    params.destination && params.checkInDate && params.checkOutDate && params.guests,
  );

  let search: SearchResponse | null = null;
  let catalog: CatalogHotel[] = [];
  let error = '';

  try {
    if (hasSearch) {
      if (new Date(params.checkOutDate!) <= new Date(params.checkInDate!)) {
        throw new Error('Check-out must be after check-in.');
      }
      search = await searchHotels(params);
    } else {
      catalog = await loadCatalog();
    }
  } catch (err) {
    error = err instanceof Error ? err.message : 'Something went wrong.';
  }

  function pageLink(page: number) {
    const query = buildParams(params);
    query.set('page', String(page));
    return `/hotels?${query.toString()}`;
  }

  const detailQuery = hasSearch
    ? buildParams({
        checkInDate: params.checkInDate,
        checkOutDate: params.checkOutDate,
        guests: params.guests,
      }).toString()
    : '';

  return (
    <main
      style={{
        maxWidth: '1200px',
        margin: '0 auto',
        padding: '32px 20px',
        minHeight: '100vh',
        background: colors.page,
        color: colors.ink,
      }}
    >
      <section
        style={{
          background: 'linear-gradient(135deg, #0f172a, #1e3a8a)',
          color: '#ffffff',
          borderRadius: '20px',
          padding: '40px 32px',
          marginBottom: '24px',
        }}
      >
        <p style={{ margin: 0, letterSpacing: '0.2em', fontSize: '12px', opacity: 0.7 }}>HOTELS</p>
        <h1 style={{ margin: '8px 0', fontSize: '38px', fontWeight: 800 }}>Find your perfect stay</h1>
        <p style={{ margin: 0, opacity: 0.85 }}>
          Browse every hotel, compare room prices, and book the rooms you need.
        </p>
        <Link href="/hotels/my-bookings" style={heroButton}>
          My reservations
        </Link>
      </section>

      <form
        action="/hotels"
        method="get"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))',
          gap: '14px',
          padding: '22px',
          background: '#ffffff',
          border: `1px solid ${colors.line}`,
          borderRadius: '16px',
          marginBottom: '28px',
          alignItems: 'end',
        }}
      >
        <label style={{ display: 'grid', gap: '6px', fontSize: '14px', fontWeight: 600 }}>
          Destination
          <input name="destination" placeholder="City or country" defaultValue={params.destination || ''} required style={field} />
        </label>

        <label style={{ display: 'grid', gap: '6px', fontSize: '14px', fontWeight: 600 }}>
          Check-in
          <input type="date" name="checkInDate" min={today} defaultValue={params.checkInDate || ''} required style={field} />
        </label>

        <label style={{ display: 'grid', gap: '6px', fontSize: '14px', fontWeight: 600 }}>
          Check-out
          <input type="date" name="checkOutDate" min={today} defaultValue={params.checkOutDate || ''} required style={field} />
        </label>

        <label style={{ display: 'grid', gap: '6px', fontSize: '14px', fontWeight: 600 }}>
          Guests
          <input type="number" name="guests" min="1" step="1" defaultValue={params.guests || '1'} required style={field} />
        </label>

        <label style={{ display: 'grid', gap: '6px', fontSize: '14px', fontWeight: 600 }}>
          Rooms
          <input type="number" name="rooms" min="1" step="1" defaultValue={params.rooms || '1'} style={field} />
        </label>

        <label style={{ display: 'grid', gap: '6px', fontSize: '14px', fontWeight: 600 }}>
          Min price (EGP)
          <input type="number" name="minPrice" min="0" step="0.01" defaultValue={params.minPrice || ''} style={field} />
        </label>

        <label style={{ display: 'grid', gap: '6px', fontSize: '14px', fontWeight: 600 }}>
          Max price (EGP)
          <input type="number" name="maxPrice" min="0" step="0.01" defaultValue={params.maxPrice || ''} style={field} />
        </label>

        <label style={{ display: 'grid', gap: '6px', fontSize: '14px', fontWeight: 600 }}>
          Min stars
          <select name="minStars" defaultValue={params.minStars || ''} style={field}>
            <option value="">Any</option>
            <option value="1">1 star or more</option>
            <option value="2">2 stars or more</option>
            <option value="3">3 stars or more</option>
            <option value="4">4 stars or more</option>
            <option value="5">5 stars</option>
          </select>
        </label>

        <label style={{ display: 'grid', gap: '6px', fontSize: '14px', fontWeight: 600 }}>
          Min guest rating
          <input type="number" name="minRating" min="0" max="5" step="0.5" defaultValue={params.minRating || ''} placeholder="Any" style={field} />
        </label>

        <label style={{ display: 'grid', gap: '6px', fontSize: '14px', fontWeight: 600 }}>
          Sort by
          <select name="sortBy" defaultValue={params.sortBy || 'name'} style={field}>
            <option value="name">Hotel name</option>
            <option value="city">City</option>
            <option value="price">Price</option>
            <option value="rating">Rating</option>
          </select>
        </label>

        <label style={{ display: 'grid', gap: '6px', fontSize: '14px', fontWeight: 600 }}>
          Order
          <select name="sortOrder" defaultValue={params.sortOrder || 'asc'} style={field}>
            <option value="asc">Ascending</option>
            <option value="desc">Descending</option>
          </select>
        </label>

        <button type="submit" style={primary}>
          Search hotels
        </button>
        <Link href="/hotels" style={secondary}>
          Clear
        </Link>
      </form>

      {error && (
        <p
          role="alert"
          style={{
            padding: '14px',
            background: '#fee2e2',
            color: '#991b1b',
            borderRadius: '10px',
            marginBottom: '24px',
          }}
        >
          {error}
        </p>
      )}

      {search && (
        <h2 style={{ fontSize: '22px', marginBottom: '16px' }}>
          {search.pagination.totalResults} hotels available for your dates
        </h2>
      )}

      {!search && !error && (
        <h2 style={{ fontSize: '22px', marginBottom: '16px' }}>
          {catalog.length} hotels {catalog.length === 0 ? '' : 'to explore'}
        </h2>
      )}

      {search && search.hotels.length === 0 && (
        <p>No hotels match your dates and filters. Try different dates or filters.</p>
      )}

      {search && search.hotels.length > 0 && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '20px' }}>
          {search.hotels.map((hotel) => (
            <HotelCard
              key={hotel._id}
              href={`/hotels/${hotel._id}?${detailQuery}`}
              name={hotel.name}
              city={hotel.city}
              country={hotel.country}
              description={hotel.description}
              price={hotel.lowestPricePerNight}
              roomLabel={`${hotel.availableRooms.length} room type(s) free for your dates`}
              rating={hotel.averageRating}
              stars={hotel.starClass}
            />
          ))}
        </div>
      )}

      {!search && catalog.length > 0 && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '20px' }}>
          {catalog.map((hotel) => {
            const prices = hotel.rooms.map((room) => room.pricePerNight);
            const lowest = prices.length ? Math.min(...prices) : null;

            return (
              <HotelCard
                key={hotel._id}
                href={`/hotels/${hotel._id}`}
                name={hotel.name}
                city={hotel.city}
                country={hotel.country}
                description={hotel.description}
                price={lowest}
                roomLabel={`${hotel.rooms.length} room type(s)`}
              />
            );
          })}
        </div>
      )}

      {search && search.pagination.totalPages > 1 && (
        <nav style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '16px', marginTop: '32px' }}>
          {search.pagination.page > 1 && (
            <Link href={pageLink(search.pagination.page - 1)} style={secondary}>
              Previous
            </Link>
          )}
          <span>
            Page {search.pagination.page} of {search.pagination.totalPages}
          </span>
          {search.pagination.page < search.pagination.totalPages && (
            <Link href={pageLink(search.pagination.page + 1)} style={secondary}>
              Next
            </Link>
          )}
        </nav>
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
    <Suspense fallback={<p style={{ padding: '32px' }}>Loading hotels...</p>}>
      <HotelSearchContent searchParams={searchParams} />
    </Suspense>
  );
}