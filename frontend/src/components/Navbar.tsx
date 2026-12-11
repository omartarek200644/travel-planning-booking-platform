'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth-context';
import NotificationsBell from '@/components/NotificationsBell';

export default function Navbar() {
  const { user, loading, logout } = useAuth();
  const router = useRouter();

  async function handleLogout() {
    await logout();
    router.push('/login');
  }

  const displayName = user?.fullName || user?.firstName || user?.email;

  return (
    <nav className="flex flex-wrap items-center gap-x-6 gap-y-2 border-b px-4 py-3 sm:px-6">
      <Link href="/" className="font-bold">GIU Travel</Link>
      <Link href="/search" className="hover:underline">Search flights</Link>
      {user && (
        <Link href="/bookings" className="hover:underline">My bookings</Link>
      )}
      {user?.role === 'admin' && (
        <Link href="/admin" className="hover:underline">Admin</Link>
      )}

      <div className="ml-auto flex flex-wrap items-center gap-4">
        {loading ? null : user ? (
          <>
            <NotificationsBell />
            <span className="hidden text-sm sm:inline">
              {displayName}
              {user.role ? ` (${user.role})` : ''}
            </span>
            <button onClick={handleLogout} className="hover:underline">
              Logout
            </button>
          </>
        ) : (
          <>
            <Link href="/register" className="hover:underline">Register</Link>
            <Link href="/login" className="hover:underline">Login</Link>
          </>
        )}
      </div>
    </nav>
  );
}