
'use client';

import Link from 'next/link';
import { useAuth } from '../../../../lib/auth-context';
import { useParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';

type Review = {
  _id: string;
  bookingId: string;
  rating: number;
  comment: string;
  createdAt?: string;
};

type ReviewsResponse = {
  hotelId: string;
  totalReviews: number;
  averageRating: number;
  reviews: Review[];
};

type Hotel = {
  _id: string;
  name: string;
  city: string;
  country: string;
};

type Booking = {
  _id: string;
  hotelId: Hotel | string | null;
  bookingReference: string;
  status: string;
  checkInDate: string;
  checkOutDate: string;
};

const cardStyle = {
  background: '#ffffff',
  border: '1px solid #e2e8f0',
  borderRadius: '12px',
  padding: '24px',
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
  padding: '12px 24px',
  background: '#2563eb',
  color: '#ffffff',
  border: 'none',
  borderRadius: '8px',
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
      'Please sign in to submit a hotel review.',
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
        : error?.message || 'Unable to complete request.',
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

function renderStars(rating: number) {
  const safeRating = Math.max(
    0,
    Math.min(5, Math.round(rating)),
  );

  return (
    '★'.repeat(safeRating) +
    '☆'.repeat(5 - safeRating)
  );
}

export default function HotelReviewsPage() {
  const params = useParams<{ id: string }>();

  const hotelId = params.id;
  const { user, loading: authLoading } = useAuth();
  const userId = user?.id;
  const loginUrl = `/login?redirect=${encodeURIComponent(`/hotels/${encodeURIComponent(hotelId)}/reviews`)}`;

  const [hotel, setHotel] =
    useState<Hotel | null>(null);

  const [reviews, setReviews] =
    useState<ReviewsResponse | null>(null);

  const [bookings, setBookings] =
    useState<Booking[]>([]);

  const [bookingId, setBookingId] =
    useState('');

  const [rating, setRating] =
    useState(5);

  const [comment, setComment] =
    useState('');

  const [loading, setLoading] =
    useState(true);

  const [bookingsLoading, setBookingsLoading] =
    useState(true);

  const [submitting, setSubmitting] =
    useState(false);

  const [error, setError] =
    useState('');

  const [bookingError, setBookingError] =
    useState('');

  const [submitError, setSubmitError] =
    useState('');

  const [success, setSuccess] =
    useState('');

  const [sortBy, setSortBy] =
    useState('newest');

  const [refresh, setRefresh] =
    useState(0);

  const submissionLock = useRef(false);

  useEffect(() => {
    const controller = new AbortController();

    async function loadReviews() {
      setLoading(true);
      setError('');
      setReviews(null);
      setHotel(null);

      try {
        const id = encodeURIComponent(hotelId);

        const [hotelData, reviewsData] =
          await Promise.all([
            apiRequest<Hotel>(
              `/hotels/${id}`,
              {
                signal: controller.signal,
              },
            ),

            apiRequest<ReviewsResponse>(
              `/hotels/${id}/reviews`,
              {
                signal: controller.signal,
              },
            ),
          ]);

        if (controller.signal.aborted) {
          return;
        }

        setHotel(hotelData);
        setReviews(reviewsData);
      } catch (err) {
        if (controller.signal.aborted) {
          return;
        }

        setError(
          err instanceof Error
            ? err.message
            : 'Unable to load hotel reviews.',
        );
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    async function loadBookings() {
      setBookingsLoading(true);
      setBookingError('');
      setBookings([]);
      setBookingId('');

      try {
        const data = await apiRequest<Booking[]>(
          '/hotels/my-bookings',
          {
            signal: controller.signal,
          },
        );

        if (!Array.isArray(data)) {
          throw new Error(
            'Invalid booking response.',
          );
        }

        if (!controller.signal.aborted) {
          setBookings(data);
        }
      } catch (err) {
        if (controller.signal.aborted) {
          return;
        }

        setBookingError(
          err instanceof Error
            ? err.message
            : 'Unable to load reservations.',
        );
      } finally {
        if (!controller.signal.aborted) {
          setBookingsLoading(false);
        }
      }
    }

    loadReviews();
    if (!authLoading && userId) {
      loadBookings();
    } else {
      setBookings([]);
      setBookingId('');
      setBookingError('');
      setBookingsLoading(false);
    }

    return () => controller.abort();
  }, [hotelId, refresh, authLoading, userId]);

  const reviewedBookings = new Set(
    (reviews?.reviews || []).map(
      (review) => String(review.bookingId),
    ),
  );

  const eligibleBookings = bookings.filter(
    (booking) => {
      const bookedHotelId =
        typeof booking.hotelId === 'string'
          ? booking.hotelId
          : booking.hotelId?._id;

      return (
        bookedHotelId === hotelId &&
        booking.status.toLowerCase() ===
          'confirmed' &&
        new Date(
          booking.checkOutDate,
        ).getTime() <= Date.now() &&
        !reviewedBookings.has(booking._id)
      );
    },
  );

  const sortedReviews = [
    ...(reviews?.reviews || []),
  ].sort((a, b) => {
    if (sortBy === 'highest') {
      return b.rating - a.rating;
    }

    if (sortBy === 'lowest') {
      return a.rating - b.rating;
    }

    return (
      new Date(b.createdAt || 0).getTime() -
      new Date(a.createdAt || 0).getTime()
    );
  });

  const canSubmit =
    !authLoading &&
    Boolean(userId) &&
    !loading &&
    !bookingsLoading &&
    !submitting &&
    !error &&
    !bookingError &&
    eligibleBookings.some(
      (booking) => booking._id === bookingId,
    ) &&
    Number.isInteger(rating) &&
    rating >= 1 &&
    rating <= 5 &&
    comment.trim().length > 0;

  async function submitReview(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();

    if (!canSubmit || submissionLock.current) {
      return;
    }

    submissionLock.current = true;
    setSubmitting(true);
    setSubmitError('');
    setSuccess('');

    try {
      await apiRequest<Review>(
        `/hotels/${encodeURIComponent(hotelId)}/reviews`,
        {
          method: 'POST',
          body: JSON.stringify({
            bookingId,
            rating,
            comment: comment.trim(),
          }),
        },
      );

      setSuccess(
        'Your hotel review was submitted successfully.',
      );

      setBookingId('');
      setRating(5);
      setComment('');

      setRefresh(
        (previous) => previous + 1,
      );
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : 'Unable to submit review.',
      );
    } finally {
      setSubmitting(false);
      submissionLock.current = false;
    }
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
      <div
        style={{
          display: 'flex',
          gap: '20px',
          flexWrap: 'wrap',
        }}
      >
        <Link
          href={`/hotels/${encodeURIComponent(hotelId)}`}
          style={{ color: '#2563eb' }}
        >
          Back to Hotel Details
        </Link>

        <Link
          href="/hotels/my-bookings"
          style={{ color: '#2563eb' }}
        >
          My Reservations
        </Link>
      </div>

      <h1
        style={{
          fontSize: '34px',
          fontWeight: 700,
          marginTop: '24px',
        }}
      >
        Hotel Reviews & Ratings
      </h1>

      {hotel && (
        <p style={{ color: '#64748b' }}>
          {hotel.name} — {hotel.city}, {hotel.country}
        </p>
      )}

      {loading && (
        <p role="status">
          Loading hotel reviews...
        </p>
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

      {success && (
        <p
          role="status"
          style={{
            background: '#dcfce7',
            color: '#166534',
            padding: '16px',
            borderRadius: '8px',
          }}
        >
          {success}
        </p>
      )}

      {reviews && (
        <section
          style={{
            ...cardStyle,
            background: '#eff6ff',
            marginTop: '24px',
          }}
        >
          <h2>Overall Guest Rating</h2>

          <h3
            style={{
              fontSize: '42px',
              color: '#2563eb',
              fontWeight: 700,
            }}
          >
            {reviews.averageRating.toFixed(1)} / 5
          </h3>

          <p
            aria-label={`${reviews.averageRating} out of 5 stars`}
            style={{
              fontSize: '30px',
              color: '#d97706',
            }}
          >
            {renderStars(reviews.averageRating)}
          </p>

          <p>
            Based on {reviews.totalReviews} reviews
          </p>

          {[5, 4, 3, 2, 1].map((value) => {
            const count =
              reviews.reviews.filter(
                (review) =>
                  review.rating === value,
              ).length;

            const percentage =
              reviews.totalReviews > 0
                ? (count / reviews.totalReviews) *
                  100
                : 0;

            return (
              <div
                key={value}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '12px',
                  marginTop: '10px',
                }}
              >
                <span>{value} stars</span>

                <div
                  role="progressbar"
                  aria-label={`${value} star reviews`}
                  aria-valuenow={percentage}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  style={{
                    flex: 1,
                    height: '10px',
                    borderRadius: '6px',
                    background: '#dbeafe',
                    overflow: 'hidden',
                  }}
                >
                  <div
                    style={{
                      width: `${percentage}%`,
                      height: '100%',
                      background: '#2563eb',
                    }}
                  />
                </div>

                <span>{count}</span>
              </div>
            );
          })}
        </section>
      )}

      <section style={cardStyle}>
        <h2>Write a Review</h2>

        <p style={{ color: '#64748b' }}>
          Only guests with a confirmed and completed
          stay can submit a review.
        </p>

        {authLoading && <p role="status">Checking authentication...</p>}

        {!authLoading && !userId && (
          <p><Link href={loginUrl} style={buttonStyle}>Sign in to write a review</Link></p>
        )}

        {!authLoading && userId && bookingsLoading && (
          <p>Checking eligible reservations...</p>
        )}

        {!authLoading && userId && bookingError && (
          <p
            role="alert"
            style={{ color: '#b91c1c' }}
          >
            {bookingError}
          </p>
        )}

        {!authLoading &&
          userId &&
          !loading &&
          !error &&
          !bookingsLoading &&
          !bookingError &&
          eligibleBookings.length === 0 && (
            <div>
              <p>
                You have no eligible reservations
                to review for this hotel.
              </p>

              <Link
                href="/hotels/my-bookings"
                style={{ color: '#2563eb' }}
              >
                View My Reservations
              </Link>
            </div>
          )}

        {!authLoading &&
          userId &&
          !loading &&
          !error &&
          !bookingsLoading &&
          !bookingError &&
          eligibleBookings.length > 0 && (
            <form
              onSubmit={submitReview}
              style={{
                display: 'grid',
                gap: '20px',
                marginTop: '24px',
              }}
            >
              <label>
                Select completed reservation

                <select
                  value={bookingId}
                  onChange={(event) =>
                    setBookingId(event.target.value)
                  }
                  required
                  disabled={submitting}
                  style={inputStyle}
                >
                  <option value="">
                    Select a reservation
                  </option>

                  {eligibleBookings.map(
                    (booking) => (
                      <option
                        key={booking._id}
                        value={booking._id}
                      >
                        {booking.bookingReference}
                        {' — '}
                        {formatDate(
                          booking.checkInDate,
                        )}
                        {' to '}
                        {formatDate(
                          booking.checkOutDate,
                        )}
                      </option>
                    ),
                  )}
                </select>
              </label>

              <fieldset
                style={{
                  border: 'none',
                  padding: 0,
                }}
              >
                <legend>Rating</legend>

                <div
                  style={{
                    display: 'flex',
                    gap: '8px',
                    flexWrap: 'wrap',
                  }}
                >
                  {[1, 2, 3, 4, 5].map(
                    (value) => (
                      <button
                        key={value}
                        type="button"
                        aria-label={`${value} stars`}
                        aria-pressed={
                          rating === value
                        }
                        disabled={submitting}
                        onClick={() =>
                          setRating(value)
                        }
                        style={{
                          background: 'transparent',
                          border: 'none',
                          fontSize: '36px',
                          cursor: 'pointer',
                          color:
                            value <= rating
                              ? '#d97706'
                              : '#cbd5e1',
                        }}
                      >
                        ★
                      </button>
                    ),
                  )}
                </div>

                <p>{rating} out of 5 stars</p>
              </fieldset>

              <label>
                Your review

                <textarea
                  value={comment}
                  onChange={(event) =>
                    setComment(event.target.value)
                  }
                  placeholder="Describe your experience at this hotel..."
                  required
                  maxLength={2000}
                  rows={6}
                  disabled={submitting}
                  style={{
                    ...inputStyle,
                    resize: 'vertical',
                  }}
                />
              </label>

              <small style={{ color: '#64748b' }}>
                {comment.length} / 2000 characters
              </small>

              {submitError && (
                <p
                  role="alert"
                  style={{ color: '#b91c1c' }}
                >
                  {submitError}
                </p>
              )}

              <button
                type="submit"
                disabled={!canSubmit}
                style={{
                  ...buttonStyle,
                  background: canSubmit
                    ? '#2563eb'
                    : '#94a3b8',
                  cursor: canSubmit
                    ? 'pointer'
                    : 'not-allowed',
                }}
              >
                {submitting
                  ? 'Submitting Review...'
                  : 'Submit Review'}
              </button>
            </form>
          )}
      </section>

      {reviews && (
        <section style={cardStyle}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '16px',
            }}
          >
            <h2>Guest Reviews</h2>

            <label>
              Sort by:{' '}

              <select
                value={sortBy}
                onChange={(event) =>
                  setSortBy(event.target.value)
                }
                style={{
                  padding: '10px',
                  border: '1px solid #cbd5e1',
                  borderRadius: '8px',
                }}
              >
                <option value="newest">
                  Newest first
                </option>

                <option value="highest">
                  Highest rating
                </option>

                <option value="lowest">
                  Lowest rating
                </option>
              </select>
            </label>
          </div>

          {sortedReviews.length === 0 && (
            <p>No guest reviews yet.</p>
          )}

          {sortedReviews.map((review) => (
            <article
              key={review._id}
              style={{
                padding: '24px 0',
                borderBottom:
                  '1px solid #e2e8f0',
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
                <strong>Verified Guest</strong>

                {review.createdAt && (
                  <small
                    style={{ color: '#64748b' }}
                  >
                    {formatDate(review.createdAt)}
                  </small>
                )}
              </div>

              <p
                aria-label={`${review.rating} out of 5 stars`}
                style={{
                  fontSize: '24px',
                  color: '#d97706',
                }}
              >
                {renderStars(review.rating)}
              </p>

              <p
                style={{
                  whiteSpace: 'pre-wrap',
                  overflowWrap: 'anywhere',
                }}
              >
                {review.comment}
              </p>
            </article>
          ))}
        </section>
      )}
    </main>
  );
}
