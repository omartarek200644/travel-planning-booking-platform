import { Suspense } from 'react';
import Link from 'next/link';
import { requireAdmin } from '../server-auth';
import { adminServerFetch } from '../server-api';
import styles from '../admin.module.css';

type BookingRow = {
  id: string;
  type: 'flight' | 'hotel';
  reference: string;
  customer: string;
  provider: string;
  startDate: string | null;
  endDate: string | null;
  amount: number;
  status: string;
  createdAt: string;
};

type BookingsResponse = {
  bookings: BookingRow[];
  total: number;
};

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

function formatDate(value: string | null | undefined) {
  return value ? new Date(value).toLocaleDateString() : '-';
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

        <select
          name="status"
          aria-label="Booking status"
          defaultValue={status}
        >
          <option value="">All statuses</option>
          <option value="pending">Pending</option>
          <option value="confirmed">Confirmed</option>
          <option value="cancelled">Cancelled</option>
        </select>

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
                <th>Reference</th>
                <th>Customer</th>
                <th>Provider</th>
                <th>Type</th>
                <th>Dates</th>
                <th>Status</th>
                <th>Amount</th>
                <th>Booked On</th>
              </tr>
            </thead>

            <tbody>
              {data.bookings.map((booking) => (
                <tr key={`${booking.type}-${booking.id}`}>
                  <td>{booking.reference || '-'}</td>
                  <td>{booking.customer || '-'}</td>
                  <td>{booking.provider || '-'}</td>
                  <td>{booking.type}</td>
                  <td>
                    {formatDate(booking.startDate)}
                    {booking.endDate ? ` → ${formatDate(booking.endDate)}` : ''}
                  </td>
                  <td>{booking.status}</td>
                  <td>{Number(booking.amount ?? 0).toFixed(2)}</td>
                  <td>{formatDate(booking.createdAt)}</td>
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