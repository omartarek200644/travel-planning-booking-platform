import Link from 'next/link';
import { Suspense } from 'react';
import { connection } from 'next/server';

type Hotel = {
  _id: string;
  name: string;
  city: string;
  country: string;
  description?: string;
  checkInTime?: string;
  checkOutTime?: string;
  cancellationPolicy?: string;
  isActive: boolean;
};

type Room = {
  _id: string;
  name: string;
  capacity: number;
  pricePerNight: number;
  totalUnits?: number;
};

type Review = {
  _id: string;
  rating: number;
  comment: string;
  createdAt?: string;
};

type ReviewsResponse = {
  totalReviews: number;
  averageRating: number;
  reviews: Review[];
};

type SearchParams = {
  checkInDate?: string;
  checkOutDate?: string;
  guests?: string;
};

const colors = {
  ink: '#0f172a',
  muted: '#64748b',
  line: '#e2e8f0',
  brand: '#2563eb',
  page: '#f1f5f9',
};

const card: React.CSSProperties = {
  background: '#ffffff',
  border: `1px solid ${colors.line}`,
  borderRadius: '16px',
  padding: '24px',
  marginBottom: '24px',
  color: colors.ink,
};

const field: React.CSSProperties = {
  width: '100%',
  padding: '12px',
  border: '1px solid #cbd5e1',
  borderRadius: '10px',
  background: '#ffffff',
  color: colors.ink,
  boxSizing: 'border-box',
};

const primary: React.CSSProperties = {
  display: 'inline-block',
  padding: '12px 20px',
  borderRadius: '10px',
  background: colors.brand,
  color: '#ffffff',
  border: 'none',
  textDecoration: 'none',
  fontWeight: 600,
  cursor: 'pointer',
  textAlign: 'center',
};

function apiBase() {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL;

  if (!apiUrl) {
    throw new Error('API URL is not configured.');
  }

  const base = apiUrl.replace(/\/+$/, '');
  return base.endsWith('/api') ? base : `${base}/api`;
}

async function fetchApi<T>(path: string): Promise<T> {
  const response = await fetch(`${apiBase()}${path}`, { cache: 'no-store' });

  if (!response.ok) {
    const error = await response.json().catch(() => null);

    throw new Error(
      Array.isArray(error?.message)
        ? error.message.join(', ')
        : error?.message || 'Unable to load hotel information.',
    );
  }

  return response.json();
}

function Stars({ rating }: { rating: number }) {
  const value = Math.max(0, Math.min(5, Math.round(rating)));

  return (
    <span aria-label={`${rating} out of 5 stars`} style={{ color: '#d97706', fontSize: '18px' }}>
      {'★'.repeat(value)}
      {'☆'.repeat(5 - value)}
    </span>
  );
}

function dayOffset(days: number) {
  return new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);
}

async function HotelDetailsContent({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<SearchParams>;
}) {
  // Tells Next.js this page depends on the current time, so it renders per request
  // instead of being prerendered. Must run before any Date.now() call.
  await connection();

  const { id } = await params;
  const query = await searchParams;
  const hotelId = encodeURIComponent(id);

  const today = dayOffset(0);
  const tomorrow = dayOffset(1);

  // Dates default to tomorrow-night so rooms and booking are available straight away.
  const checkInDate = query.checkInDate || today;
  const checkOutDate = query.checkOutDate || tomorrow;
  const guests = Math.max(1, Number(query.guests) || 1);

  const datesValid = new Date(checkOutDate) > new Date(checkInDate);

  let hotel: Hotel;

  try {
    hotel = await fetchApi<Hotel>(`/hotels/${hotelId}`);
  } catch (error) {
    return (
      <main style={{ maxWidth: '900px', margin: '0 auto', padding: '32px 20px' }}>
        <h1>Unable to load hotel</h1>
        <p role="alert">{error instanceof Error ? error.message : 'Something went wrong.'}</p>
        <Link href="/hotels">Back to hotels</Link>
      </main>
    );
  }

  let rooms: Room[] = [];
  let roomsError = '';

  if (!datesValid) {
    roomsError = 'Check-out must be after check-in.';
  } else {
    try {
      const roomParams = new URLSearchParams({
        startDate: checkInDate,
        endDate: checkOutDate,
        guests: String(guests),
      });

      const response = await fetchApi<{ rooms: Room[] }>(
        `/hotels/${hotelId}/rooms/available?${roomParams.toString()}`,
      );
      rooms = response.rooms;
    } catch (error) {
      roomsError = error instanceof Error ? error.message : 'Unable to load rooms.';
    }
  }

  let reviews: ReviewsResponse | null = null;
  let reviewsError = '';

  try {
    reviews = await fetchApi<ReviewsResponse>(`/hotels/${hotelId}/reviews`);
  } catch (error) {
    reviewsError = error instanceof Error ? error.message : 'Unable to load reviews.';
  }

  const bookingQuery = new URLSearchParams({
    checkInDate,
    checkOutDate,
    guests: String(guests),
  }).toString();

  const canBook = hotel.isActive && datesValid && rooms.length > 0;

  return (
    <main
      style={{
        maxWidth: '1100px',
        margin: '0 auto',
        padding: '32px 20px',
        minHeight: '100vh',
        background: colors.page,
        color: colors.ink,
      }}
    >
      <Link href="/hotels" style={{ color: colors.brand, textDecoration: 'none', fontWeight: 600 }}>
        ← Back to hotels
      </Link>

      <section
        style={{
          background: 'linear-gradient(135deg, #0f172a, #1e3a8a)',
          color: '#ffffff',
          borderRadius: '20px',
          padding: '36px 32px',
          margin: '20px 0 24px',
        }}
      >
        <h1 style={{ margin: 0, fontSize: '38px', fontWeight: 800 }}>{hotel.name}</h1>
        <p style={{ margin: '8px 0', opacity: 0.85 }}>
          {hotel.city}, {hotel.country}
        </p>
        {reviews && (
          <p style={{ margin: 0 }}>
            <Stars rating={reviews.averageRating} /> {reviews.averageRating.toFixed(1)} / 5 ·{' '}
            {reviews.totalReviews} review(s)
          </p>
        )}
        {!hotel.isActive && (
          <p role="alert" style={{ marginTop: '12px', color: '#fecaca' }}>
            This hotel is currently unavailable for booking.
          </p>
        )}
      </section>

      <section style={card}>
        <h2 style={{ marginTop: 0 }}>About this hotel</h2>
        <p style={{ lineHeight: 1.6 }}>{hotel.description || 'No description available.'}</p>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '14px', marginTop: '16px' }}>
          <div>
            <strong>Check-in</strong>
            <p style={{ margin: '4px 0', color: colors.muted }}>{hotel.checkInTime || 'Not specified'}</p>
          </div>
          <div>
            <strong>Check-out</strong>
            <p style={{ margin: '4px 0', color: colors.muted }}>{hotel.checkOutTime || 'Not specified'}</p>
          </div>
          <div>
            <strong>Cancellation</strong>
            <p style={{ margin: '4px 0', color: colors.muted }}>
              {hotel.cancellationPolicy || 'No cancellation policy specified.'}
            </p>
          </div>
        </div>
      </section>

      <section style={card}>
        <h2 style={{ marginTop: 0 }}>Rooms</h2>

        <form method="get" action={`/hotels/${hotelId}`} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '14px', alignItems: 'end' }}>
          <label style={{ display: 'grid', gap: '6px', fontWeight: 600 }}>
            Check-in
            <input type="date" name="checkInDate" min={today} defaultValue={checkInDate} required style={field} />
          </label>
          <label style={{ display: 'grid', gap: '6px', fontWeight: 600 }}>
            Check-out
            <input type="date" name="checkOutDate" min={today} defaultValue={checkOutDate} required style={field} />
          </label>
          <label style={{ display: 'grid', gap: '6px', fontWeight: 600 }}>
            Guests
            <input type="number" name="guests" min="1" step="1" defaultValue={guests} required style={field} />
          </label>
          <button type="submit" style={primary}>
            Check availability
          </button>
        </form>

        {!roomsError && (
          <p style={{ color: colors.muted, marginTop: '16px' }}>
            Showing rooms free from <strong>{checkInDate}</strong> to <strong>{checkOutDate}</strong> for {guests}{' '}
            guest(s). Change the dates above to check other nights.
          </p>
        )}

        {roomsError && (
          <p role="alert" style={{ color: '#991b1b', marginTop: '16px' }}>
            {roomsError}
          </p>
        )}

        {!roomsError && rooms.length === 0 && (
          <p style={{ marginTop: '16px' }}>No rooms are free for these dates. Try different dates.</p>
        )}

        {rooms.length > 0 && (
          <>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: '16px', marginTop: '20px' }}>
              {rooms.map((room) => (
                <article key={room._id} style={{ border: `1px solid ${colors.line}`, borderRadius: '12px', padding: '18px', display: 'flex', flexDirection: 'column' }}>
                  <h3 style={{ margin: '0 0 8px' }}>{room.name}</h3>
                  <p style={{ margin: '4px 0', color: colors.muted }}>Up to {room.capacity} guest(s)</p>
                  <p style={{ margin: '8px 0 0', color: colors.brand, fontSize: '20px', fontWeight: 700 }}>
                    {room.pricePerNight.toFixed(2)} EGP / night
                  </p>

                  {canBook && (
                    <Link
                      href={`/hotels/${hotelId}/booking?${bookingQuery}`}
                      style={{ ...primary, marginTop: '14px' }}
                    >
                      Book this room
                    </Link>
                  )}
                </article>
              ))}
            </div>

            {canBook && (
              <Link href={`/hotels/${hotelId}/booking?${bookingQuery}`} style={{ ...primary, marginTop: '20px' }}>
                Choose rooms and book
              </Link>
            )}
          </>
        )}
      </section>

      <section style={card}>
        <h2 style={{ marginTop: 0 }}>Guest reviews</h2>

        {reviewsError && <p role="alert">{reviewsError}</p>}

        {reviews && reviews.reviews.length === 0 && <p>No reviews yet.</p>}

        {reviews?.reviews.map((review) => (
          <article key={review._id} style={{ padding: '14px 0', borderBottom: `1px solid ${colors.line}` }}>
            <Stars rating={review.rating} />
            <p style={{ margin: '8px 0' }}>{review.comment}</p>
            {review.createdAt && (
              <small style={{ color: colors.muted }}>
                {new Date(review.createdAt).toLocaleDateString('en-GB')}
              </small>
            )}
          </article>
        ))}
      </section>
    </main>
  );
}

export default function HotelDetailsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<SearchParams>;
}) {
  return (
    <Suspense fallback={<p style={{ padding: '32px' }}>Loading hotel details...</p>}>
      <HotelDetailsContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}