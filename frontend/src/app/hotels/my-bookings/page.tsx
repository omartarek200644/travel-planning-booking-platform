'use client';

import Link from 'next/link';
import { RouteGuard } from '../../../lib/route-guards';
import { useAuth } from '../../../lib/auth-context';
import { useEffect, useRef, useState } from 'react';
import HotelPaymentForm from '../HotelPaymentForm';
import { refundLine } from '@/lib/refund';
import { estimateHotelRefund, HotelCancellationTier } from '@/lib/hotel-refund';

type Hotel = {
  _id: string;
  name: string;
  city: string;
  country: string;
  cancellationPolicy?: string;
  cancellationTiers?: HotelCancellationTier[];
};

type BookedRoom = {
  roomId: string;
  quantity: number;
  pricePerNight: number;
};

type Booking = {
  _id: string;
  bookingReference: string;
  hotelId: Hotel | string | null;
  rooms: BookedRoom[];
  checkInDate: string;
  checkOutDate: string;
  guests: number;
  totalPrice: number;
  status: string;
  refundAmount?: number;
  refundStatus?: string | null;
  createdAt?: string;
};

type CancellationResponse = {
  message: string;
  bookingReference: string;
  status: string;
  refundPercent: number;
  refundAmount: number;
  refundStatus: string | null;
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
  borderRadius: '8px',
  background: '#2563eb',
  color: '#ffffff',
  border: 'none',
  cursor: 'pointer',
  textDecoration: 'none',
  display: 'inline-block',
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
  });

  if (response.status === 401) {
    throw new Error(
      'Please sign in to view your hotel reservations.',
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

function formatDate(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return 'Not available';
  }

  return date.toLocaleDateString('en-GB', {
    timeZone: 'UTC',
  });
}

function statusColor(status: string) {
  switch (status.toLowerCase()) {
    case 'confirmed':
      return '#15803d';

    case 'pending':
      return '#b45309';

    case 'cancelled':
      return '#b91c1c';

    default:
      return '#475569';
  }
}

// Text for the cancel dialog. The estimate uses the hotel's tiers; the backend's
// answer after cancelling is the final amount.
function describeRefund(booking: Booking): string {
  if (booking.status.toLowerCase() === 'pending') {
    return 'This reservation is unpaid, so there is nothing to refund.';
  }

  const hotel =
    booking.hotelId && typeof booking.hotelId === 'object'
      ? booking.hotelId
      : null;

  const estimate = estimateHotelRefund({
    checkInDate: booking.checkInDate,
    totalPrice: booking.totalPrice,
    tiers: hotel?.cancellationTiers,
  });

  if (!estimate.cancellable) {
    return 'This stay has already started, so it cannot be cancelled.';
  }

  return `Estimated refund: ${estimate.refundAmount.toFixed(2)} EGP (${estimate.refundPercent}% of ${Number(booking.totalPrice).toFixed(2)} EGP), based on the hotel's cancellation policy.`;
}

function MyHotelBookingsContent() {
  const { user, loading: authLoading } = useAuth();
  const [bookings, setBookings] = useState<Booking[]>([]);

  const [loading, setLoading] = useState(true);

  const [error, setError] = useState('');

  const [actionError, setActionError] = useState('');

  const [success, setSuccess] = useState('');

  const [filter, setFilter] = useState('all');

  const [cancellingId, setCancellingId] = useState('');

  const [payingId, setPayingId] = useState('');

  const [selectedBooking, setSelectedBooking] =
    useState<Booking | null>(null);

  const [refresh, setRefresh] = useState(0);

  const cancellationLock = useRef(false);

  useEffect(() => {
    if (authLoading || !user) return;
    const controller = new AbortController();

    async function loadBookings() {
      setLoading(true);
      setError('');

      try {
        const data = await apiRequest<Booking[]>(
          '/hotels/my-bookings',
          {
            signal: controller.signal,
          },
        );

        if (!Array.isArray(data)) {
          throw new Error(
            'Invalid booking response from the server.',
          );
        }

        if (!controller.signal.aborted) {
          setBookings(data);
        }
      } catch (err) {
        if (controller.signal.aborted) {
          return;
        }

        setBookings([]);

        setError(
          err instanceof Error
            ? err.message
            : 'Unable to load reservations.',
        );
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    loadBookings();

    return () => controller.abort();
  }, [refresh, authLoading, user]);

  async function cancelBooking(bookingId: string) {
    if (authLoading || !user || cancellationLock.current) {
      return;
    }

    cancellationLock.current = true;
    setCancellingId(bookingId);
    setActionError('');
    setSuccess('');

    try {
      const response =
        await apiRequest<CancellationResponse>(
          `/hotels/bookings/${encodeURIComponent(bookingId)}`,
          {
            method: 'DELETE',
          },
        );

      setBookings((previous) =>
        previous.map((booking) =>
          booking._id === bookingId
            ? {
                ...booking,
                status: response.status,
                refundAmount: response.refundAmount,
                refundStatus: response.refundStatus,
              }
            : booking,
        ),
      );

      setSuccess(
        response.refundAmount > 0
          ? `Reservation cancelled. A refund of ${response.refundAmount.toFixed(2)} EGP is being processed.`
          : 'Reservation cancelled successfully. No refund applies.',
      );

      setSelectedBooking(null);
      setRefresh((previous) => previous + 1);
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : 'Unable to cancel reservation.',
      );
    } finally {
      cancellationLock.current = false;
      setCancellingId('');
    }
  }

  const filteredBookings = bookings.filter(
    (booking) =>
      filter === 'all' ||
      booking.status.toLowerCase() === filter,
  );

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
        style={{ color: '#2563eb' }}
      >
        Back to Hotels
      </Link>

      <h1
        style={{
          fontSize: '34px',
          fontWeight: 700,
          marginTop: '24px',
        }}
      >
        My Hotel Reservations
      </h1>

      <p style={{ color: '#64748b' }}>
        View and manage your hotel bookings.
      </p>

      <section
        style={{
          ...cardStyle,
          display: 'grid',
          gridTemplateColumns:
            'repeat(auto-fit, minmax(150px, 1fr))',
          gap: '20px',
          marginTop: '24px',
        }}
      >
        <div>
          <p>Total reservations</p>
          <h2>{bookings.length}</h2>
        </div>

        <div>
          <p>Confirmed</p>
          <h2 style={{ color: '#15803d' }}>
            {
              bookings.filter(
                (booking) =>
                  booking.status.toLowerCase() ===
                  'confirmed',
              ).length
            }
          </h2>
        </div>

        <div>
          <p>Pending</p>
          <h2 style={{ color: '#b45309' }}>
            {
              bookings.filter(
                (booking) =>
                  booking.status.toLowerCase() ===
                  'pending',
              ).length
            }
          </h2>
        </div>

        <div>
          <p>Cancelled</p>
          <h2 style={{ color: '#b91c1c' }}>
            {
              bookings.filter(
                (booking) =>
                  booking.status.toLowerCase() ===
                  'cancelled',
              ).length
            }
          </h2>
        </div>
      </section>

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '16px',
          marginBottom: '24px',
        }}
      >
        <label>
          Filter by status:{' '}
          <select
            value={filter}
            onChange={(event) =>
              setFilter(event.target.value)
            }
            style={{
              padding: '10px',
              border: '1px solid #cbd5e1',
              borderRadius: '8px',
            }}
          >
            <option value="all">All reservations</option>
            <option value="confirmed">Confirmed</option>
            <option value="pending">Pending</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </label>

        <button
          type="button"
          disabled={loading || Boolean(cancellingId)}
          onClick={() =>
            setRefresh((previous) => previous + 1)
          }
          style={buttonStyle}
        >
          Refresh
        </button>
      </div>

      {loading && (
        <p role="status">Loading reservations...</p>
      )}

      {error && (
        <p
          role="alert"
          style={{
            padding: '16px',
            background: '#fee2e2',
            color: '#991b1b',
            borderRadius: '8px',
          }}
        >
          {error}
        </p>
      )}

      {success && (
        <p
          role="status"
          style={{
            padding: '16px',
            background: '#dcfce7',
            color: '#166534',
            borderRadius: '8px',
          }}
        >
          {success}
        </p>
      )}

      {actionError && (
        <p role="alert" style={{ color: '#b91c1c' }}>
          {actionError}
        </p>
      )}

      {!loading && !error && filteredBookings.length === 0 && (
        <section style={cardStyle}>
          <h2>No reservations found</h2>

          <p>
            There are no hotel reservations matching
            your selected filter.
          </p>

          <Link href="/hotels" style={buttonStyle}>
            Find Hotels
          </Link>
        </section>
      )}

      {!loading &&
        !error &&
        filteredBookings.map((booking) => {
          const hotel =
            booking.hotelId &&
            typeof booking.hotelId === 'object'
              ? booking.hotelId
              : null;

          const hotelId =
            typeof booking.hotelId === 'string'
              ? booking.hotelId
              : hotel?._id;

          const status = booking.status.toLowerCase();

          const totalRooms = booking.rooms.reduce(
            (total, room) => total + room.quantity,
            0,
          );

          const canCancel =
            (status === 'pending' ||
              status === 'confirmed') &&
            new Date(booking.checkInDate).getTime() >
              Date.now();

          return (
            <article
              key={booking._id}
              style={cardStyle}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '12px',
                }}
              >
                <h2
                  style={{
                    fontSize: '24px',
                    fontWeight: 700,
                  }}
                >
                  {hotel?.name || 'Hotel Reservation'}
                </h2>

                <strong
                  style={{
                    color: statusColor(status),
                    textTransform: 'capitalize',
                  }}
                >
                  {booking.status}
                </strong>
              </div>

              {hotel && (
                <p style={{ color: '#64748b' }}>
                  {hotel.city}, {hotel.country}
                </p>
              )}

              <p>
                <strong>Booking reference:</strong>{' '}
                {booking.bookingReference}
              </p>

              {status === 'cancelled' && (
                <p>
                  <strong>Refund:</strong>{' '}
                  {refundLine(booking.refundAmount, booking.refundStatus)}
                </p>
              )}

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns:
                    'repeat(auto-fit, minmax(180px, 1fr))',
                  gap: '16px',
                  marginTop: '20px',
                }}
              >
                <div>
                  <strong>Check-in</strong>
                  <p>{formatDate(booking.checkInDate)}</p>
                </div>

                <div>
                  <strong>Check-out</strong>
                  <p>{formatDate(booking.checkOutDate)}</p>
                </div>

                <div>
                  <strong>Guests</strong>
                  <p>{booking.guests}</p>
                </div>

                <div>
                  <strong>Total rooms</strong>
                  <p>{totalRooms}</p>
                </div>
              </div>

              <h3
                style={{
                  color: '#2563eb',
                  fontSize: '24px',
                  fontWeight: 700,
                }}
              >
                Total: {booking.totalPrice.toFixed(2)}
              </h3>

              {booking.createdAt && (
                <p style={{ color: '#64748b' }}>
                  Booked on: {formatDate(booking.createdAt)}
                </p>
              )}

              {status === 'pending' && (
                <p style={{ color: '#b45309' }}>
                  Reservation pending payment. Pay within
                  10 minutes of booking or the rooms are released.
                </p>
              )}

              {status === 'pending' && (
                <div style={{ marginTop: '16px' }}>
                  {payingId === booking._id ? (
                    <HotelPaymentForm
                      bookingId={booking._id}
                      onPaid={() => {
                        setPayingId('');
                        setSuccess('Payment received. Your booking will show as confirmed shortly.');
                        setRefresh((value) => value + 1);
                      }}
                    />
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setActionError('');
                        setSuccess('');
                        setPayingId(booking._id);
                      }}
                      style={buttonStyle}
                    >
                      Pay now
                    </button>
                  )}
                </div>
              )}

              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: '12px',
                  marginTop: '20px',
                }}
              >
                {hotelId && (
                  <Link
                    href={`/hotels/${encodeURIComponent(hotelId)}`}
                    style={buttonStyle}
                  >
                    View Hotel
                  </Link>
                )}

                {canCancel && (
                  <button
                    type="button"
                    disabled={Boolean(cancellingId)}
                    onClick={() => {
                      setActionError('');
                      setSuccess('');
                      setSelectedBooking(booking);
                    }}
                    style={{
                      ...buttonStyle,
                      background: '#dc2626',
                    }}
                  >
                    Cancel Reservation
                  </button>
                )}
              </div>
            </article>
          );
        })}

      {selectedBooking && (
        <section
          aria-labelledby="cancel-title"
          style={{
            ...cardStyle,
            border: '2px solid #dc2626',
            background: '#fef2f2',
          }}
        >
          <h2 id="cancel-title">
            Confirm Cancellation
          </h2>

          <p>
            Are you sure you want to cancel reservation{' '}
            <strong>
              {selectedBooking.bookingReference}
            </strong>
            ?
          </p>

          {selectedBooking.hotelId &&
            typeof selectedBooking.hotelId === 'object' &&
            selectedBooking.hotelId.cancellationPolicy && (
              <p>
                Cancellation policy:{' '}
                {selectedBooking.hotelId.cancellationPolicy}
              </p>
            )}

          <p>{describeRefund(selectedBooking)}</p>

          {actionError && (
            <p role="alert" style={{ color: '#b91c1c' }}>
              {actionError}
            </p>
          )}

          <div
            style={{
              display: 'flex',
              gap: '12px',
              flexWrap: 'wrap',
            }}
          >
            <button
              type="button"
              disabled={Boolean(cancellingId)}
              onClick={() =>
                cancelBooking(selectedBooking._id)
              }
              style={{
                ...buttonStyle,
                background: '#dc2626',
              }}
            >
              {cancellingId
                ? 'Cancelling...'
                : 'Confirm Cancellation'}
            </button>

            <button
              type="button"
              disabled={Boolean(cancellingId)}
              onClick={() => setSelectedBooking(null)}
              style={{
                ...buttonStyle,
                background: '#475569',
              }}
            >
              Keep Reservation
            </button>
          </div>
        </section>
      )}
    </main>
  );
}

export default function MyHotelBookingsPage() {
  return (
    <RouteGuard requireAuth>
      <MyHotelBookingsContent />
    </RouteGuard>
  );
}