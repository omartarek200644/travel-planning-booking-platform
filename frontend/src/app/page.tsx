'use client';

import Link from 'next/link';
import { useAuth } from '@/lib/auth-context';

export default function HomePage() {
  const { user, loading } = useAuth();

  return (
    <main className="mx-auto w-full max-w-3xl p-6 space-y-8">
      <section className="space-y-2">
        <h1 className="text-3xl font-bold">
          {user ? `Welcome back, ${user.firstName ?? user.fullName ?? 'traveller'}` : 'Plan and book your trip'}
        </h1>
        <p className="text-gray-400">
          Search flights, hold your seats, pay securely, and manage your bookings in one place.
        </p>
      </section>

      <section className="grid gap-4 sm:grid-cols-2">
        <Link href="/search" className="border p-6 space-y-2 hover:underline">
          <h2 className="text-xl font-semibold">Search flights</h2>
          <p className="text-sm text-gray-400">Find flights by airport, date, and passengers.</p>
        </Link>

        {!loading && user && (
          <Link href="/bookings" className="border p-6 space-y-2 hover:underline">
            <h2 className="text-xl font-semibold">My bookings</h2>
            <p className="text-sm text-gray-400">View upcoming, past, and cancelled bookings.</p>
          </Link>
        )}

        {!loading && !user && (
          <Link href="/login" className="border p-6 space-y-2 hover:underline">
            <h2 className="text-xl font-semibold">Log in</h2>
            <p className="text-sm text-gray-400">Log in to book flights and view your bookings.</p>
          </Link>
        )}
      </section>
    </main>
  );
}