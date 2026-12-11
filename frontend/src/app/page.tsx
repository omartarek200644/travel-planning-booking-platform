'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth-context';
import { roleHome } from '@/lib/role-home';

const features = [
  {
    title: 'Secure payment',
    text: 'Pay by card through Stripe. Your card details never reach our server.',
  },
  {
    title: 'Instant confirmation',
    text: 'Get your booking reference and e-ticket as soon as your payment clears.',
  },
  {
    title: 'Clear refunds',
    text: 'See your refund amount before you cancel, then track its status afterwards.',
  },
];

export default function HomePage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const isWorkspaceRole = !!user && user.role !== 'user';

  // Moderators and admins don't use the traveler home page: send them to their workspace.
  useEffect(() => {
    if (!loading && user && user.role !== 'user') {
      router.replace(roleHome(user.role));
    }
  }, [loading, user, router]);

  if (isWorkspaceRole) return null;

  const firstName = user?.firstName ?? user?.fullName ?? 'traveller';

  return (
    <div className="space-y-16 pb-16">
      <section className="border-b">
        <div className="mx-auto max-w-5xl space-y-6 px-6 py-20 text-center">
          <p className="text-xs uppercase tracking-[0.3em] text-gray-400">
            GIU Travel
          </p>
          <h1 className="text-4xl font-bold leading-tight sm:text-5xl">
            {!loading && user
              ? `Where to next, ${firstName}?`
              : 'Where do you want to go?'}
          </h1>
          <p className="mx-auto max-w-xl text-gray-400">
            Search flights, hold your seats for ten minutes, pay securely, and
            manage every booking in one place.
          </p>

          <div className="flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link
              href="/search"
              className="rounded-full bg-white px-6 py-3 font-medium text-black transition hover:bg-gray-200"
            >
              Search flights
            </Link>
            {!loading &&
              (user ? (
                <Link
                  href="/bookings"
                  className="rounded-full border px-6 py-3 font-medium transition hover:bg-white/10"
                >
                  My bookings
                </Link>
              ) : (
                <Link
                  href="/login"
                  className="rounded-full border px-6 py-3 font-medium transition hover:bg-white/10"
                >
                  Log in
                </Link>
              ))}
          </div>
        </div>
      </section>

      <section className="mx-auto grid max-w-5xl gap-6 px-6 sm:grid-cols-3">
        {features.map((f) => (
          <div
            key={f.title}
            className="space-y-2 rounded-2xl border p-6 transition hover:-translate-y-1 hover:bg-white/5"
          >
            <h2 className="text-lg font-semibold">{f.title}</h2>
            <p className="text-sm text-gray-400">{f.text}</p>
          </div>
        ))}
      </section>

      <section className="mx-auto max-w-5xl px-6">
        <div className="flex flex-col items-start justify-between gap-4 rounded-2xl border p-8 sm:flex-row sm:items-center">
          <div className="space-y-1">
            <h2 className="text-xl font-semibold">Ready to fly?</h2>
            <p className="text-sm text-gray-400">
              Pick a route, a date, and a cabin. Your seats are held while you
              finish checkout.
            </p>
          </div>
          <Link
            href="/search"
            className="rounded-full bg-white px-5 py-2 text-sm font-medium text-black transition hover:bg-gray-200"
          >
            Start a search
          </Link>
        </div>
      </section>
    </div>
  );
}