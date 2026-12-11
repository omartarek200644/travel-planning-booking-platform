import { Suspense } from 'react';
import Link from 'next/link';
import { requireAdmin } from '../server-auth';
import { adminServerFetch } from '../server-api';
import type { BookingsResponse } from '../types';
import styles from '../admin.module.css';

interface BookingFilters {
  page?: string;
  type?: string;
  status?: string;
  dateFrom?: string;
  dateTo?: string;
}

interface BookingsPageProps {
  searchParams: Promise<BookingFilters>;
}

async function AdminBookingsContent({
  searchParams,
}: BookingsPageProps) {
  await requireAdmin();

  const filters = await searchParams;
  const requestedPage = Number(filters.page ?? '1');

  const page =
    Number.isSafeInteger(requestedPage) && requestedPage > 0
      ? requestedPage
      : 1;

  const limit = 10;

  const type =
    filters.type === 'flight' || filters.type === 'hotel'
      ? filters.type
      : '';

  const status = filters.status ?? '';
  const dateFrom = filters.dateFrom ?? '';
  const dateTo = filters.dateTo ?? '';

  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });

  if (type) params.set('type', type);
  if (status) params.set('status', status);
  if (dateFrom) params.set('dateFrom', dateFrom);
  if (dateTo) params.set('dateTo', dateTo);

  let data: BookingsResponse = {
    bookings: [],
    total: 0,
  };

  let error = '';

  if (dateFrom && dateTo && dateFrom > dateTo) {
    error = 'The start date must be before or equal to the end date.';
  } else {
    try {
      data = await adminServerFetch<BookingsResponse>(
        `/admin/bookings?${params.toString()}`
      );
    } catch (err) {
      error =
        err instanceof Error
          ? err.message
          : 'Failed to load bookings';
    }
  }

  function pageLink(nextPage: number) {
    const query = new URLSearchParams(params);
    query.set('page', String(nextPage));
    query.delete('limit');

    return `/admin/bookings?${query.toString()}`;
  }

  return (
    <main className={styles.container}>
      <h1>Platform Bookings</h1>
      <p>View all flight and hotel bookings.</p>

      <form
        method="GET"
        action="/admin/bookings"
        className={styles.controls}
      >
        <select
          name="type"
          aria-label="Booking type"
          defaultValue={type}
        >
          <option value="">All Types</option>
          <option value="flight">Flight</option>
          <option value="hotel">Hotel</option>
        </select>

        <input
          name="status"
          aria-label="Booking status"
          placeholder="Booking status"
          defaultValue={status}
        />

        <label>
          From:
          <input
            type="date"
            name="dateFrom"
            defaultValue={dateFrom}
          />
        </label>

        <label>
          To:
          <input
            type="date"
            name="dateTo"
            defaultValue={dateTo}
          />
        </label>

        <button type="submit">
          Apply Filters
        </button>

        <Link href="/admin/bookings">
          Clear Filters
        </Link>
      </form>

      {error ? (
        <p role="alert">{error}</p>
      ) : data.bookings.length === 0 ? (
        <p>No bookings found.</p>
      ) : (
        <div className={styles.tableWrapper}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Booking ID</th>
                <th>User Email</th>
                <th>Provider</th>
                <th>Type</th>
                <th>Status</th>
                <th>Total Price</th>
                <th>Created At</th>
              </tr>
            </thead>

            <tbody>
              {data.bookings.map((booking) => (
                <tr key={`${booking.type}-${booking.id}`}>
                  <td>{booking.id}</td>
                  <td>{booking.userEmail}</td>
                  <td>{booking.providerName}</td>
                  <td>{booking.type}</td>
                  <td>{booking.status}</td>
                  <td>{booking.totalPrice.toFixed(2)}</td>
                  <td>
                    {new Date(
                      booking.createdAt
                    ).toLocaleDateString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {!error && (
        <div className={styles.pagination}>
          {page > 1 ? (
            <Link href={pageLink(page - 1)}>
              Previous
            </Link>
          ) : (
            <span>Previous</span>
          )}

          <span>Page {page}</span>

          {page * limit < data.total ? (
            <Link href={pageLink(page + 1)}>
              Next
            </Link>
          ) : (
            <span>Next</span>
          )}
        </div>
      )}
    </main>
  );
}

export default function AdminBookingsPage({
  searchParams,
}: BookingsPageProps) {
  return (
    <Suspense fallback={<p>Loading bookings...</p>}>
      <AdminBookingsContent searchParams={searchParams} />
    </Suspense>
  );
}