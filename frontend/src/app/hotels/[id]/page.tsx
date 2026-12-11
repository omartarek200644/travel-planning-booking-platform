
import Link from 'next/link';
import { Suspense } from 'react';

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
  totalUnits: number;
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

const cardStyle = {
  padding: '24px',
  background: '#ffffff',
  border: '1px solid #e2e8f0',
  borderRadius: '12px',
  marginBottom: '24px',
};

const inputStyle = {
  width: '100%',
  padding: '12px',
  border: '1px solid #cbd5e1',
  borderRadius: '8px',
  background: '#ffffff',
  color: '#111827',
};

const buttonStyle = {
  padding: '12px 20px',
  background: '#2563eb',
  color: '#ffffff',
  border: 'none',
  borderRadius: '8px',
  cursor: 'pointer',
  textDecoration: 'none',
  display: 'inline-block',
};

async function fetchApi<T>(path: string): Promise<T> {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL;

  if (!apiUrl) {
    throw new Error('API URL is not configured.');
  }

  const base = apiUrl.replace(/\/+$/, '');
  const apiBase = base.endsWith('/api')
    ? base
    : `${base}/api`;

  const response = await fetch(`${apiBase}${path}`, {
    cache: 'no-store',
  });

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

async function HotelDetailsContent({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<SearchParams>;
}) {
  const { id } = await params;
  const query = await searchParams;
  const hotelId = encodeURIComponent(id);

  let hotel: Hotel;

  try {
    hotel = await fetchApi<Hotel>(`/hotels/${hotelId}`);
  } catch (error) {
    return (
      <main style={{ padding: '32px' }}>
        <h1>Unable to load hotel</h1>
        <p role="alert">
          {error instanceof Error
            ? error.message
            : 'Something went wrong.'}
        </p>
        <Link href="/hotels">Back to Hotels</Link>
      </main>
    );
  }

  let reviews: ReviewsResponse | null = null;
  let reviewsError = '';

  try {
    reviews = await fetchApi<ReviewsResponse>(
      `/hotels/${hotelId}/reviews`,
    );
  } catch (error) {
    reviewsError =
      error instanceof Error
        ? error.message
        : 'Unable to load reviews.';
  }

  let rooms: Room[] = [];
  let roomsError = '';

  const hasDates = Boolean(
    query.checkInDate &&
      query.checkOutDate &&
      query.guests,
  );

  if (hasDates) {
    try {
      const guests = Number(query.guests);

      if (
        !Number.isInteger(guests) ||
        guests < 1
      ) {
        throw new Error('Guests must be at least 1.');
      }

      if (
        !Number.isFinite(
          new Date(query.checkInDate!).getTime(),
        ) ||
        !Number.isFinite(
          new Date(query.checkOutDate!).getTime(),
        ) ||
        new Date(query.checkOutDate!) <=
          new Date(query.checkInDate!)
      ) {
        throw new Error(
          'Check-out must be after check-in.',
        );
      }

      const roomParams = new URLSearchParams({
        startDate: query.checkInDate!,
        endDate: query.checkOutDate!,
        guests: String(guests),
      });

      const response = await fetchApi<{
        rooms: Room[];
      }>(
        `/hotels/${hotelId}/rooms/available?${roomParams.toString()}`,
      );

      rooms = response.rooms;
    } catch (error) {
      roomsError =
        error instanceof Error
          ? error.message
          : 'Unable to load rooms.';
    }
  }

  const bookingParams = new URLSearchParams();

  if (query.checkInDate) {
    bookingParams.set(
      'checkInDate',
      query.checkInDate,
    );
  }

  if (query.checkOutDate) {
    bookingParams.set(
      'checkOutDate',
      query.checkOutDate,
    );
  }

  if (query.guests) {
    bookingParams.set('guests', query.guests);
  }

  return (
    <main
      style={{
        maxWidth: '1100px',
        margin: '0 auto',
        padding: '32px 20px',
        color: '#111827',
      }}
    >
      <Link
        href="/hotels"
        style={{
          color: '#2563eb',
          textDecoration: 'none',
        }}
      >
        Back to Hotels
      </Link>

      <header
        style={{
          ...cardStyle,
          marginTop: '20px',
          background: '#eff6ff',
        }}
      >
        <h1
          style={{
            fontSize: '36px',
            fontWeight: 700,
          }}
        >
          {hotel.name}
        </h1>

        <p style={{ color: '#64748b' }}>
          {hotel.city}, {hotel.country}
        </p>

        {reviews && (
          <p
            style={{
              fontWeight: 600,
              color: '#2563eb',
              marginTop: '12px',
            }}
          >
            {reviews.averageRating.toFixed(1)} / 5
            {' — '}
            {reviews.totalReviews} reviews
          </p>
        )}

        {!hotel.isActive && (
          <p role="alert">
            This hotel is currently unavailable.
          </p>
        )}
      </header>

      <section style={cardStyle}>
        <h2>About this hotel</h2>

        <p>
          {hotel.description ||
            'No description available.'}
        </p>
      </section>

      <section style={cardStyle}>
        <h2>Hotel Policies</h2>

        <p>
          <strong>Check-in:</strong>{' '}
          {hotel.checkInTime || 'Not specified'}
        </p>

        <p>
          <strong>Check-out:</strong>{' '}
          {hotel.checkOutTime || 'Not specified'}
        </p>

        <p>
          <strong>Cancellation policy:</strong>{' '}
          {hotel.cancellationPolicy ||
            'No cancellation policy specified.'}
        </p>
      </section>

      <section style={cardStyle}>
        <h2>Check Room Availability</h2>

        <form
          method="get"
          action={`/hotels/${hotelId}`}
          style={{
            display: 'grid',
            gridTemplateColumns:
              'repeat(auto-fit, minmax(180px, 1fr))',
            gap: '16px',
            marginTop: '20px',
          }}
        >
          <label>
            Check-in
            <input
              type="date"
              name="checkInDate"
              defaultValue={query.checkInDate || ''}
              required
              style={inputStyle}
            />
          </label>

          <label>
            Check-out
            <input
              type="date"
              name="checkOutDate"
              defaultValue={query.checkOutDate || ''}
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
              defaultValue={query.guests || '1'}
              required
              style={inputStyle}
            />
          </label>

          <button
            type="submit"
            style={buttonStyle}
          >
            Check Availability
          </button>
        </form>

        {roomsError && (
          <p
            role="alert"
            style={{
              color: '#991b1b',
              marginTop: '16px',
            }}
          >
            {roomsError}
          </p>
        )}

        {hasDates &&
          !roomsError &&
          rooms.length === 0 && (
            <p style={{ marginTop: '20px' }}>
              No matching rooms for the selected dates.
            </p>
          )}

        {rooms.length > 0 && (
          <div style={{ marginTop: '24px' }}>
            <h3>Matching Room Types</h3>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns:
                  'repeat(auto-fit, minmax(230px, 1fr))',
                gap: '16px',
              }}
            >
              {rooms.map((room) => (
                <article
                  key={room._id}
                  style={{
                    border: '1px solid #e2e8f0',
                    borderRadius: '10px',
                    padding: '20px',
                  }}
                >
                  <h3>{room.name}</h3>

                  <p>
                    Capacity: {room.capacity} guests
                  </p>

                  <p
                    style={{
                      color: '#2563eb',
                      fontSize: '20px',
                      fontWeight: 700,
                    }}
                  >
                    {room.pricePerNight.toFixed(2)}
                    {' / night'}
                  </p>
                </article>
              ))}
            </div>

            <p style={{ color: '#64748b' }}>
              Final availability is checked when booking.
            </p>

            {hotel.isActive && (
              <Link
                href={`/hotels/${hotelId}/booking?${bookingParams.toString()}`}
                style={{
                  ...buttonStyle,
                  marginTop: '20px',
                }}
              >
                Select Rooms and Continue
              </Link>
            )}
          </div>
        )}
      </section>

      <section style={cardStyle}>
        <h2>Guest Reviews</h2>

        {reviewsError && (
          <p role="alert">{reviewsError}</p>
        )}

        {reviews && (
          <>
            <p>
              Average rating:{' '}
              <strong>
                {reviews.averageRating.toFixed(1)} / 5
              </strong>
            </p>

            <p>
              Total reviews: {reviews.totalReviews}
            </p>

            {reviews.reviews.length === 0 && (
              <p>No reviews yet.</p>
            )}

            {reviews.reviews.map((review) => (
              <article
                key={review._id}
                style={{
                  padding: '16px 0',
                  borderBottom: '1px solid #e2e8f0',
                }}
              >
                <p
                  aria-label={`${review.rating} out of 5 stars`}
                  style={{
                    color: '#d97706',
                    fontSize: '20px',
                  }}
                >
                  {'★'.repeat(
                    Math.max(0, Math.min(5, review.rating)),
                  )}
                  {'☆'.repeat(
                    5 - Math.max(0, Math.min(5, review.rating)),
                  )}
                </p>

                <p>{review.comment}</p>

                {review.createdAt && (
                  <small style={{ color: '#64748b' }}>
                    {new Date(
                      review.createdAt,
                    ).toLocaleDateString('en-GB')}
                  </small>
                )}
              </article>
            ))}
          </>
        )}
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
    <Suspense fallback={<p>Loading hotel details...</p>}>
      <HotelDetailsContent
        params={params}
        searchParams={searchParams}
      />
    </Suspense>
  );
}
