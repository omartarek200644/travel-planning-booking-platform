'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { apiFetch, ApiError } from '@/lib/api';
import { refundLine } from '@/lib/refund';
import { estimateHotelRefund, HotelCancellationTier } from '@/lib/hotel-refund';
import HotelPaymentForm from '../hotels/HotelPaymentForm';
import { useConfirm } from '@/components/confirm-dialog';

type BookingSummary = {
  bookingId: string;
  reference?: string;
  status: string;
  flightNumber: string;
  departureAt: string;
  cabinClass: string;
  seats: number;
  refundAmount?: number;
  refundStatus?: string | null;
  totalPrice: number;
};

type BookingList = {
  upcoming: BookingSummary[];
  past: BookingSummary[];
  cancelled: BookingSummary[];
};

type CancelPreview = {
  bookingId: string;
  reference?: string;
  totalPrice: number;
  cancellable: boolean;
  daysRemaining: number;
  refundPercent: number;
  refundAmount: number;
};

type HotelRef = {
  name?: string;
  city?: string;
  cancellationTiers?: HotelCancellationTier[];
};

type HotelBooking = {
  _id: string;
  bookingReference: string;
  status: string;
  checkInDate: string;
  checkOutDate: string;
  guests: number;
  totalPrice: number;
  refundAmount?: number;
  refundStatus?: string | null;
  hotelId?: HotelRef | string | null;
  hotel?: { name?: string; city?: string } | null;
  hotelName?: string;
  city?: string;
};

type HotelCancelResponse = {
  message: string;
  bookingReference: string;
  status: string;
  refundPercent: number;
  refundAmount: number;
  refundStatus: string | null;
};

function hotelRefOf(b: HotelBooking): HotelRef | null {
  return b.hotelId && typeof b.hotelId === 'object' ? b.hotelId : null;
}

function describeCancelDetails(b: HotelBooking): string[] {
  if (b.status === 'pending') {
    return ['This booking is unpaid, so there is nothing to refund.'];
  }

  const estimate = estimateHotelRefund({
    checkInDate: b.checkInDate,
    totalPrice: b.totalPrice,
    tiers: hotelRefOf(b)?.cancellationTiers,
  });

  if (!estimate.cancellable) {
    return ['This stay has already started, so it cannot be cancelled.'];
  }

  return [
    `Estimated refund: ${estimate.refundAmount.toFixed(2)} EGP (${estimate.refundPercent}%)`,
    "Based on the hotel's cancellation policy.",
  ];
}

function BookingRow({ b, onChanged }: { b: BookingSummary; onChanged: () => void }) {
  const [preview, setPreview] = useState<CancelPreview | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const isConfirmed = b.status === 'CONFIRMED';
  const isPending = b.status === 'PENDING_PAYMENT';
  const isCancelled = b.status === 'CANCELLED';

  async function startCancel() {
    setBusy(true);
    setMessage(null);
    try {
      const data = await apiFetch<CancelPreview>(`/flight-bookings/${b.bookingId}/cancel-preview`);
      setPreview(data);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Could not load refund details');
    } finally {
      setBusy(false);
    }
  }

  async function confirmCancel() {
    setBusy(true);
    setMessage(null);
    try {
      await apiFetch(`/flight-bookings/${b.bookingId}/cancel`, {
        method: 'POST',
        body: JSON.stringify({ confirmRefund: true }),
      });
      onChanged();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Cancellation failed');
      setBusy(false);
    }
  }

  return (
    <li className="rounded-lg border border-slate-200 bg-white p-4 space-y-3 text-slate-900 shadow-sm">
      <div className="flex justify-between items-center gap-4">
        <div className="space-y-1">
          <p className="font-mono font-semibold">{b.reference ?? 'Pending'}</p>
          <p>
            {b.flightNumber} · {b.cabinClass} · {b.seats} seat(s)
          </p>
          <p className="text-sm text-slate-600">
            {new Date(b.departureAt).toLocaleString()}
          </p>
          <p className="text-sm">Status: {b.status}</p>
          {isCancelled && (
            <p className="text-sm">Refund: {refundLine(b.refundAmount, b.refundStatus)}</p>
          )}
        </div>
        <div className="text-right space-y-2">
          <p>{b.totalPrice.toFixed(2)} EGP</p>
          {!isPending && (
            <Link href={`/bookings/${b.bookingId}`} className="inline-block underline">
              View details
            </Link>
          )}
          {isPending && (
            <Link href={`/checkout?bookingId=${b.bookingId}`} className="inline-block underline">
              Complete payment
            </Link>
          )}
          {isConfirmed && !preview && (
            <button
              onClick={startCancel}
              disabled={busy}
              className="block underline text-red-600 disabled:opacity-50"
            >
              Cancel booking
            </button>
          )}
        </div>
      </div>

      {preview && (
        <div className="bg-slate-100 text-slate-900 p-3 text-sm space-y-2">
          {preview.cancellable ? (
            <>
              <p>
                Refund: {preview.refundAmount.toFixed(2)} EGP ({preview.refundPercent}%),
                {' '}{preview.daysRemaining} day(s) before departure.
              </p>
              <div className="flex gap-3">
                <button
                  onClick={confirmCancel}
                  disabled={busy}
                  className="bg-red-600 text-white px-3 py-1 disabled:opacity-50"
                >
                  {busy ? 'Cancelling...' : 'Confirm cancel'}
                </button>
                <button
                  onClick={() => setPreview(null)}
                  disabled={busy}
                  className="underline"
                >
                  Keep booking
                </button>
              </div>
            </>
          ) : (
            <p>This booking can no longer be cancelled.</p>
          )}
        </div>
      )}

      {message && <p className="text-red-600 text-sm">{message}</p>}
    </li>
  );
}

function Section({
  title,
  items,
  onChanged,
}: {
  title: string;
  items: BookingSummary[];
  onChanged: () => void;
}) {
  return (
    <section className="space-y-3">
      <h2 className="text-xl font-semibold">{title}</h2>
      {items.length === 0 ? (
        <p className="text-slate-600">No bookings.</p>
      ) : (
        <ul className="space-y-3">
          {items.map((b) => (
            <BookingRow key={b.bookingId} b={b} onChanged={onChanged} />
          ))}
        </ul>
      )}
    </section>
  );
}

function HotelBookingsSection() {
  const [items, setItems] = useState<HotelBooking[] | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [cancelNotice, setCancelNotice] = useState<string | null>(null);
  const { confirm, dialog } = useConfirm();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [payingId, setPayingId] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ id: string; kind: 'confirmed' | 'processing' } | null>(null);

  const load = useCallback(() => {
    apiFetch<HotelBooking[]>('/hotels/my-bookings')
      .then((data) => setItems(Array.isArray(data) ? data : []))
      .catch((err) => {
        setMessage(err instanceof Error ? err.message : 'Could not load hotel bookings');
        setItems([]);
      });
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // After a successful Stripe payment, wait for the webhook to confirm the booking.
  useEffect(() => {
    if (!confirming) return;
    const bookingId = confirming;
    let attempts = 0;

    const timer = window.setInterval(async () => {
      attempts += 1;
      try {
        const data = await apiFetch<HotelBooking[]>('/hotels/my-bookings');
        const list = Array.isArray(data) ? data : [];
        setItems(list);
        if (list.find((x) => x._id === bookingId)?.status === 'confirmed') {
          window.clearInterval(timer);
          setConfirming(null);
          setNotice({ id: bookingId, kind: 'confirmed' });
          return;
        }
      } catch {
        // A failed request is retried on the next tick.
      }
      if (attempts >= 15) {
        window.clearInterval(timer);
        setConfirming(null);
        setNotice({ id: bookingId, kind: 'processing' });
      }
    }, 2000);

    return () => window.clearInterval(timer);
  }, [confirming]);

  async function cancelHotel(b: HotelBooking) {
    const ok = await confirm({
      message: 'Cancel this hotel booking?',
      details: describeCancelDetails(b),
      confirmLabel: 'Cancel booking',
      danger: true,
    });
    if (!ok) return;
    setBusyId(b._id);
    setMessage(null);
    setCancelNotice(null);
    try {
      const result = await apiFetch<HotelCancelResponse>(`/hotels/bookings/${b._id}`, {
        method: 'DELETE',
      });
      setCancelNotice(
        result.refundAmount > 0
          ? `Booking ${result.bookingReference} cancelled. A refund of ${result.refundAmount.toFixed(2)} EGP is being processed.`
          : `Booking ${result.bookingReference} cancelled. No refund applies.`,
      );
      load();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Cancellation failed');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className="space-y-3">
      {dialog}
      <h2 className="text-xl font-semibold">Hotel bookings</h2>

      {message && <p className="text-red-600 text-sm">{message}</p>}
      {cancelNotice && <p className="text-slate-700 text-sm">{cancelNotice}</p>}

      {items === null ? (
        <p className="text-slate-600">Loading hotel bookings...</p>
      ) : items.length === 0 ? (
        <p className="text-slate-600">No hotel bookings.</p>
      ) : (
        <ul className="space-y-3">
          {items.map((b) => {
            const hotelObj = hotelRefOf(b);
            const hotelName = hotelObj?.name ?? b.hotel?.name ?? b.hotelName ?? 'Hotel';
            const city = hotelObj?.city ?? b.hotel?.city ?? b.city ?? '';
            const canCancel =
              (b.status === 'confirmed' || b.status === 'pending') &&
              new Date(b.checkInDate).getTime() > Date.now();
            const isConfirming = confirming === b._id;
            const checkIn = new Date(b.checkInDate).toLocaleDateString('en-GB', { timeZone: 'UTC' });
            const checkOut = new Date(b.checkOutDate).toLocaleDateString('en-GB', { timeZone: 'UTC' });

            return (
              <li
                key={b._id}
                className="rounded-lg border border-slate-200 bg-white p-4 space-y-2 text-slate-900 shadow-sm"
              >
                <div className="flex justify-between items-start gap-4">
                  <div className="space-y-1">
                    <p className="font-mono font-semibold">{b.bookingReference}</p>
                    <p className="font-semibold">
                      {hotelName}
                      {city ? `, ${city}` : ''}
                    </p>
                    <p className="text-sm text-slate-600">
                      Check-in {checkIn} · Check-out {checkOut}
                    </p>
                    <p className="text-sm">
                      Guests: {b.guests} · Status: <span className="capitalize">{b.status}</span>
                    </p>
                    {b.status === 'cancelled' && (
                      <p className="text-sm">Refund: {refundLine(b.refundAmount, b.refundStatus)}</p>
                    )}
                  </div>
                  <div className="text-right space-y-2">
                    <p>{Number(b.totalPrice).toFixed(2)} EGP</p>
                    {b.status === 'pending' && payingId !== b._id && (
                      <button
                        type="button"
                        onClick={() => {
                          setMessage(null);
                          setPayingId(b._id);
                        }}
                        className="block underline text-blue-700"
                      >
                        Pay now
                      </button>
                    )}
                    {canCancel && (
                      <button
                        onClick={() => cancelHotel(b)}
                        disabled={busyId === b._id}
                        className="block underline text-red-600 disabled:opacity-50"
                      >
                        {busyId === b._id ? 'Cancelling...' : 'Cancel booking'}
                      </button>
                    )}
                  </div>
                </div>
                {b.status === 'pending' && payingId === b._id && (
                  <div className="pt-3 border-t border-slate-200">
                    <HotelPaymentForm
                      bookingId={b._id}
                      onPaid={() => {
                        setPayingId(null);
                        setNotice(null);
                        setConfirming(b._id);
                      }}
                    />
                  </div>
                )}

                {isConfirming && (
                  <div
                    role="status"
                    className="rounded-md bg-blue-50 border border-blue-200 p-3 text-sm text-blue-900"
                  >
                    Payment received. Confirming your booking...
                  </div>
                )}

                {notice?.id === b._id && notice.kind === 'confirmed' && (
                  <div
                    role="status"
                    className="rounded-md bg-green-50 border border-green-200 p-3 space-y-1 text-sm text-green-900"
                  >
                    <p className="font-semibold">Payment confirmed. Your room is booked.</p>
                    <p>
                      Reference <span className="font-mono">{b.bookingReference}</span>
                      {' · '}
                      {hotelName}
                      {city ? `, ${city}` : ''}
                    </p>
                    <p>
                      Check-in {checkIn} · Check-out {checkOut} · {b.guests} guest(s)
                    </p>
                    <p>Paid {Number(b.totalPrice).toFixed(2)} EGP</p>
                    <button
                      type="button"
                      onClick={() => setNotice(null)}
                      className="underline text-green-900"
                    >
                      Dismiss
                    </button>
                  </div>
                )}

                {notice?.id === b._id && notice.kind === 'processing' && (
                  <div
                    role="status"
                    className="rounded-md bg-amber-50 border border-amber-200 p-3 text-sm text-amber-900"
                  >
                    Payment received, but confirmation is taking longer than expected. Refresh this page in a moment.
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <p className="text-xs text-slate-500">
        Hotel refunds follow the hotel&apos;s cancellation tiers, measured from check-in.
      </p>
    </section>
  );
}

export default function BookingsPage() {
  const [data, setData] = useState<BookingList | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<'flights' | 'hotels'>('flights');

  const load = useCallback(() => {
    apiFetch<BookingList>('/flight-bookings')
      .then(setData)
      .catch((err) => {
        if (err instanceof ApiError && err.status === 401) {
          setError('Please log in to see your bookings.');
        } else {
          setError(err instanceof Error ? err.message : 'Could not load bookings');
        }
      });
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (error) {
    return (
      <div className="max-w-2xl mx-auto p-6 space-y-3">
        <p className="text-red-600">{error}</p>
        {error.startsWith('Please log in') && (
          <Link href="/login" className="underline">Go to login</Link>
        )}
      </div>
    );
  }

  if (!data) return <p className="p-6">Loading your bookings...</p>;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <div className="max-w-2xl mx-auto p-6 space-y-8">
        <h1 className="text-2xl font-bold">My bookings</h1>

        <div role="tablist" aria-label="Booking types" className="flex gap-2 border-b border-slate-200">
          {(['flights', 'hotels'] as const).map((key) => {
            const active = tab === key;
            return (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(key)}
                className={`px-4 py-2 -mb-px border-b-2 font-semibold ${
                  active
                    ? 'border-blue-700 text-blue-700'
                    : 'border-transparent text-slate-600 hover:text-slate-900'
                }`}
              >
                {key === 'flights' ? 'Flights' : 'Hotels'}
              </button>
            );
          })}
        </div>

        {tab === 'flights' ? (
          <>
            <Section title="Upcoming" items={data.upcoming} onChanged={load} />
            <Section title="Past" items={data.past} onChanged={load} />
            <Section title="Cancelled" items={data.cancelled} onChanged={load} />
          </>
        ) : (
          <HotelBookingsSection />
        )}
      </div>
    </div>
  );
}