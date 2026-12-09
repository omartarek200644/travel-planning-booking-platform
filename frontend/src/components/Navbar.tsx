'use client';

import Link from 'next/link';

export default function Navbar() {
  return (
    <nav className="border-b px-6 py-3 flex items-center gap-6">
      <Link href="/" className="font-bold">GIU Travel</Link>
      <Link href="/search" className="hover:underline">Search flights</Link>
      <Link href="/bookings" className="hover:underline">My bookings</Link>
      <Link href="/login" className="ml-auto hover:underline">Login</Link>
    </nav>
  );
}