
'use client';

import Link from 'next/link';
import { Suspense, useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'next/navigation';

type Room = {
  _id: string;
  name: string;
  capacity: number;
  pricePerNight: number;
  totalUnits: number;
};

type Hotel = {
  _id: string;
  name: string;
  city: string;
  country: string;
};

const cardStyle = {
  background: '#ffffff',
  border: '1px solid #e2e8f0',
  borderRadius: '12px',
  padding: '24px',
  marginBottom: '20px',
};

const buttonStyle = {
  padding: '12px 20px',
  background: '#2563eb',
  color: '#ffffff',
  border: 'none',
  borderRadius: '8px',
  cursor: 'pointer',
};

async function fetchApi<T>(
  path: string,
  signal?: AbortSignal,
): Promise<T> {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL;

  if (!apiUrl) {
    throw new Error('API URL is not configured.');
  }

  const base = apiUrl.replace(/\/+$/, '');
  const apiBase = base.endsWith('/api')
    ? base
    : `${base}/api`;

  const response = await fetch(`${apiBase}${path}`, {
    credentials: 'include',
    cache: 'no-store',
    signal,
  });

  if (!response.ok) {
    const error = await response.json().catch(() => null);

    throw new Error(
      Array.isArray(error?.message)
        ? error.message.join(', ')
        : error?.message || 'Unable to load information.',
    );
  }

  return response.json();
}

function BookingContent() {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();

  const hotelId = params.id;

  const checkInDate =
    searchParams.get('checkInDate') || '';

  const checkOutDate =
    searchParams.get('checkOutDate') || '';

  const guests = Number(
    searchParams.get('guests') || '1',
  );

  const [hotel, setHotel] = useState<Hotel | null>(null);
  const [rooms, setRooms] = useState<Room[]>([]);

  const [quantities, setQuantities] = useState<
    Record<string, number>
  >({});

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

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
    Number.isInteger(guests) && guests >= 1;

  useEffect(() => {
    const controller = new AbortController();

    async function loadRooms() {
      setLoading(true);
      setError('');
      setRooms([]);
      setQuantities({});

      try {
        if (!validDates || !validGuests) {
          throw new Error(
            'Please select valid dates and guest count.',
          );
        }

        const query = new URLSearchParams({
          startDate: checkInDate,
          endDate: checkOutDate,
          guests: '1',
        });

        const id = encodeURIComponent(hotelId);

        const [hotelData, roomData] =
          await Promise.all([
            fetchApi<Hotel>(
              `/hotels/${id}`,
              controller.signal,
            ),

            fetchApi<{ rooms: Room[] }>(
              `/hotels/${id}/rooms/available?${query.toString()}`,
              controller.signal,
            ),
          ]);

        if (controller.signal.aborted) return;

        setHotel(hotelData);

        setRooms(
          roomData.rooms.filter(
            (room) => room.totalUnits > 0,
          ),
        );
      } catch (err) {
        if (controller.signal.aborted) return;

        setError(
          err instanceof Error
            ? err.message
            : 'Unable to load available rooms.',
        );
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    loadRooms();

    return () => controller.abort();
  }, [
    hotelId,
    checkInDate,
    checkOutDate,
    guests,
    validDates,
    validGuests,
  ]);

  function updateQuantity(
    room: Room,
    quantity: number,
  ) {
    const safeQuantity = Math.max(
      0,
      Math.min(
        room.totalUnits,
        Math.floor(
          Number.isFinite(quantity) ? quantity : 0,
        ),
      ),
    );

    setQuantities((previous) => ({
      ...previous,
      [room._id]: safeQuantity,
    }));
  }

  const selectedRooms = rooms
    .filter((room) => (quantities[room._id] || 0) > 0)
    .map((room) => ({
      ...room,
      quantity: quantities[room._id],
    }));

  const totalRooms = selectedRooms.reduce(
    (total, room) => total + room.quantity,
    0,
  );

  const totalCapacity = selectedRooms.reduce(
    (total, room) =>
      total + room.capacity * room.quantity,
    0,
  );

  const pricePerNight = selectedRooms.reduce(
    (total, room) =>
      total + room.pricePerNight * room.quantity,
    0,
  );

  const totalPrice =
    pricePerNight * (validDates ? nights : 0);

  const canContinue =
    !loading &&
    !error &&
    validDates &&
    validGuests &&
    totalRooms > 0 &&
    totalCapacity >= guests;

  const bookingParams = new URLSearchParams({
    checkInDate,
    checkOutDate,
    guests: String(guests),
  });

  const checkoutParams = new URLSearchParams(
    bookingParams,
  );

  checkoutParams.set(
    'rooms',
    JSON.stringify(
      selectedRooms.map((room) => ({
        roomId: room._id,
        quantity: room.quantity,
      })),
    ),
  );

  const detailsUrl =
    `/hotels/${encodeURIComponent(hotelId)}` +
    `?${bookingParams.toString()}`;

  const checkoutUrl =
    `/hotels/${encodeURIComponent(hotelId)}/checkout` +
    `?${checkoutParams.toString()}`;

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
        href={detailsUrl}
        style={{ color: '#2563eb' }}
      >
        Back to Hotel Details
      </Link>

      <h1
        style={{
          fontSize: '32px',
          fontWeight: 700,
          marginTop: '24px',
        }}
      >
        Select Your Rooms
      </h1>

      {hotel && (
        <p style={{ color: '#64748b' }}>
          {hotel.name} — {hotel.city}, {hotel.country}
        </p>
      )}

      <section
        style={{
          ...cardStyle,
          marginTop: '24px',
          background: '#eff6ff',
        }}
      >
        <h2>Trip Information</h2>

        <p>Check-in: {checkInDate || 'Not selected'}</p>

        <p>Check-out: {checkOutDate || 'Not selected'}</p>

        <p>Guests: {guests}</p>

        <p>Nights: {validDates ? nights : 0}</p>

        <Link
          href={detailsUrl}
          style={{ color: '#2563eb' }}
        >
          Change Dates or Guests
        </Link>
      </section>

      {loading && (
        <p role="status">Loading available rooms...</p>
      )}

      {error && (
        <p
          role="alert"
          style={{
            background: '#fee2e2',
            color: '#991b1b',
            padding: '16px',
            borderRadius: '8px',
          }}
        >
          {error}
        </p>
      )}

      {!loading &&
        !error &&
        rooms.length === 0 && (
          <p>
            No matching room types for these dates.
          </p>
        )}

      {!loading && !error && rooms.length > 0 && (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns:
              'repeat(auto-fit, minmax(280px, 1fr))',
            gap: '24px',
            alignItems: 'start',
          }}
        >
          <section>
            <h2>Choose Room Types</h2>

            {rooms.map((room) => (
              <article
                key={room._id}
                style={cardStyle}
              >
                <h3
                  style={{
                    fontSize: '22px',
                    fontWeight: 600,
                  }}
                >
                  {room.name}
                </h3>

                <p>
                  Capacity: {room.capacity} guests
                  per room
                </p>

                <p>
                  Total room units: {room.totalUnits}
                </p>

                <p
                  style={{
                    fontSize: '20px',
                    color: '#2563eb',
                    fontWeight: 700,
                  }}
                >
                  {room.pricePerNight.toFixed(2)}
                  {' / night'}
                </p>

                <label>
                  Number of rooms

                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '12px',
                      marginTop: '12px',
                    }}
                  >
                    <button
                      type="button"
                      aria-label={`Remove one ${room.name}`}
                      disabled={
                        !quantities[room._id]
                      }
                      onClick={() =>
                        updateQuantity(
                          room,
                          (quantities[room._id] || 0) - 1,
                        )
                      }
                      style={{
                        ...buttonStyle,
                        opacity: quantities[room._id]
                          ? 1
                          : 0.4,
                      }}
                    >
                      -
                    </button>

                    <input
                      type="number"
                      aria-label={`${room.name} quantity`}
                      min="0"
                      max={room.totalUnits}
                      step="1"
                      value={
                        quantities[room._id] || 0
                      }
                      onChange={(event) =>
                        updateQuantity(
                          room,
                          Number(event.target.value),
                        )
                      }
                      style={{
                        width: '70px',
                        padding: '10px',
                        textAlign: 'center',
                        border: '1px solid #cbd5e1',
                        borderRadius: '8px',
                      }}
                    />

                    <button
                      type="button"
                      aria-label={`Add one ${room.name}`}
                      disabled={
                        (quantities[room._id] || 0) >=
                        room.totalUnits
                      }
                      onClick={() =>
                        updateQuantity(
                          room,
                          (quantities[room._id] || 0) + 1,
                        )
                      }
                      style={buttonStyle}
                    >
                      +
                    </button>
                  </div>
                </label>
              </article>
            ))}
          </section>

          <aside
            style={{
              ...cardStyle,
              background: '#f8fafc',
            }}
          >
            <h2>Booking Summary</h2>

            {selectedRooms.length === 0 && (
              <p>No rooms selected yet.</p>
            )}

            {selectedRooms.map((room) => (
              <div
                key={room._id}
                style={{
                  padding: '12px 0',
                  borderBottom: '1px solid #e2e8f0',
                }}
              >
                <strong>{room.name}</strong>

                <p>Quantity: {room.quantity}</p>

                <p>
                  Subtotal:{' '}
                  {(
                    room.quantity *
                    room.pricePerNight *
                    nights
                  ).toFixed(2)}
                </p>
              </div>
            ))}

            <p>Total rooms: {totalRooms}</p>

            <p>Required capacity: {guests}</p>

            <p>Selected capacity: {totalCapacity}</p>

            <p>Number of nights: {nights}</p>

            <hr
              style={{
                border: 'none',
                borderTop: '1px solid #cbd5e1',
                margin: '20px 0',
              }}
            />

            <p>
              Price per night: {pricePerNight.toFixed(2)}
            </p>

            <h3
              style={{
                fontSize: '26px',
                color: '#2563eb',
                fontWeight: 700,
              }}
            >
              Total: {totalPrice.toFixed(2)}
            </h3>

            {totalRooms > 0 &&
              totalCapacity < guests && (
                <p
                  role="alert"
                  style={{ color: '#b91c1c' }}
                >
                  Select enough rooms to accommodate
                  all guests.
                </p>
              )}

            <p
              style={{
                fontSize: '14px',
                color: '#64748b',
                margin: '16px 0',
              }}
            >
              Final room availability and price will
              be verified by the server when you
              submit your reservation.
            </p>

            {canContinue ? (
              <Link
                href={checkoutUrl}
                style={{
                  ...buttonStyle,
                  display: 'block',
                  textAlign: 'center',
                  textDecoration: 'none',
                }}
              >
                Continue to Reservation
              </Link>
            ) : (
              <button
                type="button"
                disabled
                style={{
                  ...buttonStyle,
                  width: '100%',
                  background: '#94a3b8',
                  cursor: 'not-allowed',
                }}
              >
                Continue to Reservation
              </button>
            )}
          </aside>
        </div>
      )}
    </main>
  );
}

export default function HotelBookingPage() {
  return (
    <Suspense fallback={<p>Loading booking page...</p>}>
      <BookingContent />
    </Suspense>
  );
}
