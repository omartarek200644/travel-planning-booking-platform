'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { loadStripe } from '@stripe/stripe-js';
import {
  Elements,
  PaymentElement,
  useElements,
  useStripe,
} from '@stripe/react-stripe-js';

const stripePromise = loadStripe(
  process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? '',
);

type PayResponse = {
  bookingId: string;
  paymentIntentId: string;
  clientSecret: string;
  amount: number;
  currency: string;
};

function apiBase() {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000/api';
  return apiUrl.replace(/\/+$/, '');
}

function PayForm({
  amount,
  currency,
  onPaid,
}: {
  amount: number;
  currency: string;
  onPaid: () => void;
}) {
  const stripe = useStripe();
  const elements = useElements();
  const [message, setMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!stripe || !elements || submitting) return;

    setSubmitting(true);
    setMessage(null);

    const { error, paymentIntent } = await stripe.confirmPayment({
      elements,
      redirect: 'if_required',
    });

    if (error) {
      setMessage(error.message ?? 'Payment failed. Please try again.');
      setSubmitting(false);
    } else if (paymentIntent?.status === 'succeeded') {
      onPaid();
    } else {
      setMessage(`Payment status: ${paymentIntent?.status ?? 'unknown'}`);
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} style={{ display: 'grid', gap: '16px' }}>
      <p style={{ margin: 0, fontWeight: 600 }}>
        Total: {(amount / 100).toFixed(2)} {currency.toUpperCase()}
      </p>
      <PaymentElement />
      <button
        type="submit"
        disabled={!stripe || submitting}
        style={{
          background: '#2563eb',
          color: '#ffffff',
          padding: '14px 24px',
          borderRadius: '8px',
          border: 'none',
          fontWeight: 600,
          cursor: 'pointer',
          opacity: !stripe || submitting ? 0.5 : 1,
        }}
      >
        {submitting ? 'Processing...' : 'Pay now'}
      </button>
      {message && <p role="alert" style={{ color: '#b91c1c', margin: 0 }}>{message}</p>}
    </form>
  );
}

// Pays for a pending hotel reservation. The booking is confirmed by the Stripe
// webhook, so onPaid only means the card was charged.
export default function HotelPaymentForm({
  bookingId,
  onPaid,
}: {
  bookingId: string;
  onPaid: () => void;
}) {
  const [intent, setIntent] = useState<PayResponse | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    fetch(`${apiBase()}/payments/hotel-bookings/${encodeURIComponent(bookingId)}`, {
      method: 'POST',
      credentials: 'include',
      cache: 'no-store',
      headers: { 'Content-Type': 'application/json' },
    })
      .then(async (response) => {
        const data = await response.json().catch(() => null);
        if (!response.ok) {
          throw new Error(
            Array.isArray(data?.message)
              ? data.message.join(', ')
              : data?.message || 'Could not start payment.',
          );
        }
        return data as PayResponse;
      })
      .then((data) => {
        if (active) setIntent(data);
      })
      .catch((err: Error) => {
        if (active) setError(err.message);
      });

    return () => {
      active = false;
    };
  }, [bookingId]);

  if (error) {
    return <p role="alert" style={{ color: '#b91c1c' }}>{error}</p>;
  }

  if (!intent) {
    return <p role="status">Preparing payment...</p>;
  }

  return (
    <Elements stripe={stripePromise} options={{ clientSecret: intent.clientSecret }}>
      <PayForm amount={intent.amount} currency={intent.currency} onPaid={onPaid} />
    </Elements>
  );
}
