'use client';

import { Suspense, useEffect, useState, FormEvent } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { loadStripe } from '@stripe/stripe-js';
import {
  Elements,
  PaymentElement,
  useStripe,
  useElements,
} from '@stripe/react-stripe-js';
import { apiFetch } from '@/lib/api';

const stripePromise = loadStripe(
  process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? '',
);

type Policy = {
  id: string;
  version: string;
  title?: string;
  text?: string;
  accepted: boolean;
};

type PayResponse = {
  bookingId: string;
  paymentIntentId: string;
  clientSecret: string;
  amount: number;
  currency: string;
};

type BookingInfo = {
  expiresAt?: string;
};

function PaymentForm({
  bookingId,
  amount,
  currency,
}: {
  bookingId: string;
  amount: number;
  currency: string;
}) {
  const stripe = useStripe();
  const elements = useElements();
  const router = useRouter();
  const [message, setMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!stripe || !elements) return;

    setSubmitting(true);
    setMessage(null);

    const { error, paymentIntent } = await stripe.confirmPayment({
      elements,
      redirect: 'if_required',
    });

    if (error) {
      setMessage(error.message ?? 'Payment failed');
      setSubmitting(false);
    } else if (paymentIntent?.status === 'succeeded') {
      router.push(`/confirmation?bookingId=${bookingId}`);
    } else {
      setMessage(`Payment status: ${paymentIntent?.status}`);
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <p>
        Total: {(amount / 100).toFixed(2)} {currency.toUpperCase()}
      </p>
      <PaymentElement />
      <button
        type="submit"
        disabled={!stripe || submitting}
        className="w-full bg-black text-white py-3 disabled:opacity-50"
      >
        {submitting ? 'Processing...' : 'Pay now'}
      </button>
      {message && <p>{message}</p>}
    </form>
  );
}

function CheckoutForm() {
  const params = useSearchParams();
  const bookingId = params.get('bookingId') ?? '';

  const [policies, setPolicies] = useState<Policy[]>([]);
  const [payment, setPayment] = useState<PayResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [expiresAt, setExpiresAt] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!bookingId) return;
    apiFetch<Policy[]>(`/bookings/flight/${bookingId}/policies`)
      .then(setPolicies)
      .catch((err: Error) => setError(err.message));
    apiFetch<BookingInfo>(`/flight-bookings/${bookingId}`)
      .then((b) => setExpiresAt(b.expiresAt ?? null))
      .catch(() => setExpiresAt(null));
  }, [bookingId]);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const remainingMs = expiresAt ? new Date(expiresAt).getTime() - now : null;
  const expired = remainingMs !== null && remainingMs <= 0;

  const holdLine =
    remainingMs === null ? null : expired ? (
      <p className="text-red-600">
        Your seat hold has expired. Start a new booking.
      </p>
    ) : (
      <p className="text-sm">
        Seats held for {Math.floor(remainingMs / 60000)}:
        {String(Math.floor(remainingMs / 1000) % 60).padStart(2, '0')}
      </p>
    );

  const allAccepted = policies.length > 0 && policies.every((p) => p.accepted);

  async function acceptAndPay() {
    setLoading(true);
    setError(null);
    try {
      if (!allAccepted) {
        await apiFetch(`/bookings/flight/${bookingId}/accept-policies`, {
          method: 'POST',
        });
      }
      const res = await apiFetch<PayResponse>(
        `/flight-bookings/${bookingId}/pay`,
        { method: 'POST' },
      );
      setPayment(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setLoading(false);
    }
  }

  if (!bookingId) {
    return <p className="p-6">Missing booking ID.</p>;
  }

  if (payment) {
    return (
      <div className="max-w-xl mx-auto p-6 space-y-4">
        {holdLine}
        <Elements
          stripe={stripePromise}
          options={{ clientSecret: payment.clientSecret }}
        >
          <PaymentForm
            bookingId={bookingId}
            amount={payment.amount}
            currency={payment.currency}
          />
        </Elements>
      </div>
    );
  }

  return (
    <div className="max-w-xl mx-auto p-6 space-y-6">
      <h1 className="text-2xl font-bold">Checkout</h1>

      {holdLine}

      <section>
        <h2 className="font-semibold mb-2">Flight policies</h2>
        <ul className="space-y-2">
          {policies.map((p) => (
            <li key={`${p.id}:${p.version}`} className="border p-3">
              <p className="font-medium">{p.title ?? p.id}</p>
              {p.text && <p className="text-sm">{p.text}</p>}
            </li>
          ))}
        </ul>
      </section>

      <button
        onClick={acceptAndPay}
        disabled={loading || policies.length === 0 || expired}
        className="w-full bg-black text-white py-3 disabled:opacity-50"
      >
        {loading ? 'Please wait...' : 'Accept policies and continue to payment'}
      </button>

      {error && <p className="text-red-600">{error}</p>}
    </div>
  );
}

export default function CheckoutPage() {
  return (
    <Suspense fallback={<p className="p-6">Loading...</p>}>
      <CheckoutForm />
    </Suspense>
  );
}