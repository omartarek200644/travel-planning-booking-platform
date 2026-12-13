'use client';

import Link from 'next/link';
import { useAuth } from '../../../../lib/auth-context';
import HotelPaymentForm from '../../HotelPaymentForm';
import {
  Suspense,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  useParams,
  useSearchParams,
} from 'next/navigation';

type SelectedRoom = {
  roomId: string;
  quantity: number;
};

type Room = {
  _id: string;
  name: string;
  capacity: number;
  pricePerNight: number;
  totalUnits: number;
  availableUnits?: number;
};

type Hotel = {
  _id: string;
  name: string;
  city: string;
  country: string;
  checkInTime?: string;
  checkOutTime?: string;
  cancellationPolicy?: string;
  isActive: boolean;
};

type BookingResponse = {
  _id?: string;
  bookingId?: string;
  bookingReference?: string;
  status?: string;
  totalPrice?: number;
};

const cardStyle = {
  background: '#ffffff',
  border: '1px solid #e2e8f0',
  borderRadius: '12px',
  padding: '24px',
  marginBottom: '20px',
};

const buttonStyle = {
  background: '#2563eb',
  color: '#ffffff',
  padding: '14px 24px',
  borderRadius: '8px',
  border: 'none',
  cursor: 'pointer',
  fontWeight: 600,
};

async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000/api';

  if (!apiUrl) {
    throw new Error('API URL is not configured.');
  }

  const base = apiUrl.replace(/\/+$/, '');

  const apiBase = base.endsWith('/api')
    ? base
    : `${base}/api`;

  const response = await fetch(`${apiBase}${path}`, {
    ...options,
    credentials: 'include',
    cache: 'no-store',
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
  });

  if (response.status === 401) {
    throw new Error(
      'Please sign in before creating your reservation.',
    );
  }

  if (response.status === 403) {
    throw new Error(
      'You are not authorized to perform this action.',
    );
  }

  if (!response.ok) {
    const error = await response.json().catch(() => null);

    throw new Error(
      Array.isArray(error?.message)
        ? error.message.join(', ')
        : error?.message || 'Unable to complete the request.',
    );
  }

  return response.json();
}

function parseSelectedRooms(
  value: string | null,
): SelectedRoom[] {
  if (!value) {
    return [];
  }

  try {
    const parsed: unknown = JSON.parse(value);

    if (!Array.isArray(parsed)) {
      return [];
    }

    const seen = new Set<string>();

    for (const room of parsed) {
      if (
        !room ||
        typeof room.roomId !== 'string' ||
        !/^[a-fA-F0-9]{24}$/.test(room.roomId) ||
        !Number.isSafeInteger(room.quantity) ||
        room.quantity < 1 ||
        seen.has(room.roomId)
      ) {
        return [];
      }

      seen.add(room.roomId);
    }

    return parsed;
  } catch {
    return [];
  }
}

function CheckoutContent() {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const { user, loading: authLoading } = useAuth();

  const hotelId = params.id;

  const checkInDate =
    searchParams.get('checkInDate') || '';

  const checkOutDate =
    searchParams.get('checkOutDate') || '';

  const guests = Number(
    searchParams.get('guests') || '0',
  );

  const roomsParam = searchParams.get('rooms');

  const selectedRooms =
    parseSelectedRooms(roomsParam);

  const [hotel, setHotel] =
    useState<Hotel | null>(null);

  const [rooms, setRooms] =
    useState<Room[]>([]);

  const [loading, setLoading] =
    useState(true);

  const [submitting, setSubmitting] =
    useState(false);

  const [acceptedPolicies, setAcceptedPolicies] =
    useState(false);

  const [error, setError] =
    useState('');

  const [submitError, setSubmitError] =
    useState('');

  const [booking, setBooking] =
    useState<BookingResponse | null>(null);

  const [paid, setPaid] = useState(false);

  const submissionLock = useRef(false);

  const nights = Math.ceil(
    (
      new Date(checkOutDate).getTime() -
      new Date(checkInDate).getTime()
    ) /
      (1000 * 60 * 60 * 24),
  );

  const validDates =
    Boolean(checkInDate && checkOutDate) &&
    Number.isFinite(nights) &&
    nights > 0;

  const validGuests =
    Number.isSafeInteger(guests) &&
    guests >= 1;

  useEffect(() => {
    const controller = new AbortController();

    async function loadCheckout() {
      setLoading(true);
      setError('');
      setHotel(null);
      setRooms([]);
      setAcceptedPolicies(false);

      try {
        if (!validDates || !validGuests) {
          throw new Error(
            'Invalid reservation dates or guest count.',
          );
        }

        if (
          parseSelectedRooms(roomsParam).length === 0
        ) {
          throw new Error(
            'Please select valid rooms before continuing.',
          );
        }

        const id = encodeURIComponent(hotelId);

        const query = new URLSearchParams({
          startDate: checkInDate,
          endDate: checkOutDate,
          guests: '1',
        });

        const [hotelData, roomData] =
          await Promise.all([
            apiRequest<Hotel>(
              `/hotels/${id}`,
              {
                signal: controller.signal,
              },
            ),

            apiRequest<{ rooms: Room[] }>(
              `/hotels/${id}/rooms/available?${query.toString()}`,
              {
                signal: controller.signal,
              },
            ),
          ]);

        if (controller.signal.aborted) {
          return;
        }

        if (!hotelData.isActive) {
          throw new Error(
            'This hotel is currently unavailable.',
          );
        }

        setHotel(hotelData);
        setRooms(roomData.rooms);
      } catch (err) {
        if (controller.signal.aborted) {
          return;
        }

        setError(
          err instanceof Error
            ? err.message
            : 'Unable to load reservation details.',
        );
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    loadCheckout();

    return () => controller.abort();
  }, [
    hotelId,
    checkInDate,
    checkOutDate,
    guests,
    roomsParam,
    validDates,
    validGuests,
  ]);

  const bookingRooms = selectedRooms.map(
    (selected) => ({
      ...selected,
      room: rooms.find(
        (room) => room._id === selected.roomId,
      ),
    }),
  );

  const unavailableRooms = bookingRooms.some(
    ({ room, quantity }) =>
      !room ||
      quantity >
        (room.availableUnits ?? room.totalUnits),
  );

  const totalCapacity = bookingRooms.reduce(
    (total, item) =>
      total +
      (item.room?.capacity || 0) *
        item.quantity,
    0,
  );

  const totalQuantity = selectedRooms.reduce(
    (total, room) =>
      total + room.quantity,
    0,
  );

  const pricePerNight = bookingRooms.reduce(
    (total, item) =>
      total +
      (item.room?.pricePerNight || 0) *
        item.quantity,
    0,
  );

  const totalPrice =
    pricePerNight * (validDates ? nights : 0);

  const canSubmit =
    !authLoading &&
    Boolean(user) &&
    !loading &&
    !submitting &&
    !error &&
    !booking &&
    Boolean(hotel?.isActive) &&
    validDates &&
    validGuests &&
    selectedRooms.length > 0 &&
    !unavailableRooms &&
    totalCapacity >= guests &&
    acceptedPolicies;

  const bookingParams = new URLSearchParams({
    checkInDate,
    checkOutDate,
    guests: String(guests),
  });

  const bookingUrl =
    `/hotels/${encodeURIComponent(hotelId)}/booking` +
    `?${bookingParams.toString()}`;

  async function submitReservation() {
    if (!canSubmit || submissionLock.current) {
      return;
    }

    submissionLock.current = true;
    setSubmitting(true);
    setSubmitError('');

    try {
      const response =
        await apiRequest<BookingResponse>(
          `/hotels/${encodeURIComponent(hotelId)}/bookings`,
          {
            method: 'POST',
            body: JSON.stringify({
              rooms: selectedRooms,
              checkInDate,
              checkOutDate,
              guests,
            }),
          },
        );

      setBooking(response);
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : 'Unable to create reservation.',
      );
    } finally {
      setSubmitting(false);
      submissionLock.current = false;
    }
  }

  const returnPath = `/hotels/${encodeURIComponent(hotelId)}/checkout?${searchParams.toString()}`;

  if (authLoading) {
    return <p role="status">Checking authentication...</p>;
  }

  if (!user) {
    return (
      <main style={{ maxWidth: '800px', margin: '0 auto', padding: '32px 20px', color: '#111827' }}>
        <section style={cardStyle}>
          <h1>Sign in to continue</h1>
          <p>Please sign in before creating your reservation.</p>
          <Link
            href={`/login?redirect=${encodeURIComponent(returnPath)}`}
            style={{ ...buttonStyle, display: 'inline-block', textDecoration: 'none' }}
          >
            Sign In
          </Link>
          <p><Link href={bookingUrl}>Back to Room Selection</Link></p>
        </section>
      </main>
    );
  }

  if (booking) {
    return (
      <main
        style={{
          maxWidth: '800px',
          margin: '0 auto',
          padding: '32px 20px',
          color: '#111827',
        }}
      >
        <section style={cardStyle}>
          <h1
            style={{
              color: '#15803d',
              fontSize: '30px',
              fontWeight: 700,
            }}
          >
            Reservation Created
          </h1>

          <p>
            Your reservation request has been
            accepted by the booking service.
          </p>

          {(booking.bookingReference ||
            booking.bookingId ||
            booking._id) && (
            <p>
              <strong>Booking reference:</strong>{' '}
              {booking.bookingReference ||
                booking.bookingId ||
                booking._id}
            </p>
          )}

          <p>
            <strong>Status:</strong>{' '}
            {booking.status || 'Created'}
          </p>

          <p>
            <strong>Hotel:</strong> {hotel?.name}
          </p>

          <p>
            <strong>Check-in:</strong> {checkInDate}
          </p>

          <p>
            <strong>Check-out:</strong> {checkOutDate}
          </p>

          <p>
            <strong>Guests:</strong> {guests}
          </p>

          {typeof booking.totalPrice === 'number' && (
            <p>
              <strong>Reservation total:</strong>{' '}
              {booking.totalPrice.toFixed(2)}
            </p>
          )}

          {paid ? (
            <p style={{ color: '#15803d', fontWeight: 600 }}>
              Payment received. Your booking will show
              as confirmed in My Hotel Reservations
              within a moment.
            </p>
          ) : (
            (booking.bookingId || booking._id) && (
              <section style={{ marginTop: '24px' }}>
                <h2 style={{ fontSize: '20px', fontWeight: 700 }}>
                  Pay to confirm your booking
                </h2>
                <p style={{ color: '#64748b' }}>
                  Your rooms are held for 10 minutes.
                  Pay now to confirm the reservation.
                </p>
                <HotelPaymentForm
                  bookingId={String(booking.bookingId || booking._id)}
                  onPaid={() => setPaid(true)}
                />
              </section>
            )
          )}

          <div
            style={{
              display: 'flex',
              gap: '16px',
              flexWrap: 'wrap',
              marginTop: '24px',
            }}
          >
            <Link
              href="/hotels/my-bookings"
              style={{
                ...buttonStyle,
                textDecoration: 'none',
              }}
            >
              My Hotel Reservations
            </Link>

            <Link
              href="/hotels"
              style={{
                color: '#2563eb',
                padding: '14px',
              }}
            >
              Browse Hotels
            </Link>
          </div>
        </section>
      </main>
    );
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
        href={bookingUrl}
        style={{ color: '#2563eb' }}
      >
        Back to Room Selection
      </Link>

      <h1
        style={{
          fontSize: '34px',
          fontWeight: 700,
          marginTop: '24px',
        }}
      >
        Review Your Reservation
      </h1>

      <p style={{ color: '#64748b' }}>
        Review your selected rooms and travel
        information before submitting.
      </p>

      {loading && (
        <p role="status">
          Loading reservation details...
        </p>
      )}

      {error && (
        <section style={cardStyle}>
          <p
            role="alert"
            style={{ color: '#b91c1c' }}
          >
            {error}
          </p>

          <Link href={bookingUrl}>
            Return to Room Selection
          </Link>
        </section>
      )}

      {!loading && !error && hotel && (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns:
              'repeat(auto-fit, minmax(280px, 1fr))',
            gap: '24px',
            alignItems: 'start',
            marginTop: '24px',
          }}
        >
          <div>
            <section style={cardStyle}>
              <h2>Hotel Information</h2>

              <h3>{hotel.name}</h3>

              <p>
                {hotel.city}, {hotel.country}
              </p>

              <p>
                Check-in: {checkInDate}
              </p>

              <p>
                Check-out: {checkOutDate}
              </p>

              <p>Guests: {guests}</p>

              <p>Nights: {nights}</p>
            </section>

            <section style={cardStyle}>
              <h2>Selected Rooms</h2>

              {bookingRooms.map((item) => (
                <article
                  key={item.roomId}
                  style={{
                    borderBottom:
                      '1px solid #e2e8f0',
                    padding: '16px 0',
                  }}
                >
                  <h3>
                    {item.room?.name ||
                      'Unavailable room'}
                  </h3>

                  <p>
                    Quantity: {item.quantity}
                  </p>

                  {item.room && (
                    <>
                      <p>
                        Capacity per room:{' '}
                        {item.room.capacity}
                      </p>

                      <p>
                        Price per night:{' '}
                        {item.room.pricePerNight.toFixed(2)}
                      </p>

                      <p>
                        Subtotal:{' '}
                        {(
                          item.room.pricePerNight *
                          item.quantity *
                          nights
                        ).toFixed(2)}
                      </p>
                    </>
                  )}
                </article>
              ))}

              {unavailableRooms && (
                <p
                  role="alert"
                  style={{ color: '#b91c1c' }}
                >
                  Some selected rooms are no longer
                  available. Please update your
                  room selection.
                </p>
              )}

              {totalCapacity < guests && (
                <p
                  role="alert"
                  style={{ color: '#b91c1c' }}
                >
                  Your selected rooms cannot
                  accommodate all guests.
                </p>
              )}
            </section>

            <section style={cardStyle}>
              <h2>Hotel Policies</h2>

              <p>
                <strong>Check-in time:</strong>{' '}
                {hotel.checkInTime ||
                  'Not specified'}
              </p>

              <p>
                <strong>Check-out time:</strong>{' '}
                {hotel.checkOutTime ||
                  'Not specified'}
              </p>

              <p>
                <strong>Cancellation policy:</strong>
              </p>

              <p>
                {hotel.cancellationPolicy ||
                  'No cancellation policy specified.'}
              </p>

              <label
                style={{
                  display: 'flex',
                  gap: '12px',
                  alignItems: 'center',
                  marginTop: '24px',
                }}
              >
                <input
                  type="checkbox"
                  checked={acceptedPolicies}
                  onChange={(event) =>
                    setAcceptedPolicies(
                      event.target.checked,
                    )
                  }
                />

                I have read the displayed hotel
                policies.
              </label>
            </section>
          </div>

          <aside
            style={{
              ...cardStyle,
              background: '#f8fafc',
            }}
          >
            <h2>Reservation Summary</h2>

            <p>Total rooms: {totalQuantity}</p>

            <p>Guests: {guests}</p>

            <p>Room capacity: {totalCapacity}</p>

            <p>Nights: {nights}</p>

            <p>
              Price per night:{' '}
              {pricePerNight.toFixed(2)}
            </p>

            <hr
              style={{
                border: 'none',
                borderTop: '1px solid #cbd5e1',
                margin: '20px 0',
              }}
            />

            <h3
              style={{
                fontSize: '28px',
                fontWeight: 700,
                color: '#2563eb',
              }}
            >
              Estimated total: {totalPrice.toFixed(2)}
            </h3>

            <p
              style={{
                fontSize: '14px',
                color: '#64748b',
                marginTop: '16px',
              }}
            >
              Final pricing and availability are
              determined by the backend booking
              service.
            </p>

            {submitError && (
              <div role="alert">
                <p style={{ color: '#b91c1c' }}>
                  {submitError}
                </p>

                <p>
                  Check your existing reservations
                  before retrying to avoid duplicate
                  bookings.
                </p>
              </div>
            )}

            <button
              type="button"
              disabled={!canSubmit}
              onClick={submitReservation}
              style={{
                ...buttonStyle,
                width: '100%',
                marginTop: '24px',
                background: canSubmit
                  ? '#2563eb'
                  : '#94a3b8',
                cursor: canSubmit
                  ? 'pointer'
                  : 'not-allowed',
              }}
            >
              {submitting
                ? 'Creating Reservation...'
                : 'Create Reservation'}
            </button>

            <p
              style={{
                color: '#64748b',
                fontSize: '14px',
              }}
            >
              Signed in as {user.email}.
            </p>
          </aside>
        </div>
      )}
    </main>
  );
}

export default function HotelCheckoutPage() {
  return (
    <Suspense
      fallback={<p>Loading checkout...</p>}
    >
      <CheckoutContent />
    </Suspense>
  );
}
