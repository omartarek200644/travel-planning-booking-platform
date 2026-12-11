'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth-context';
import { roleHome } from '@/lib/role-home';
import NotificationsBell from '@/components/NotificationsBell';

type NavLink = { href: string; label: string };

const GUEST_LINKS: NavLink[] = [
  { href: '/search', label: 'Search flights' },
  { href: '/hotels', label: 'Hotels' },
  { href: '/blog', label: 'Blog' },
];

const LINKS_BY_ROLE: Record<string, NavLink[]> = {
  user: [
    { href: '/search', label: 'Search flights' },
    { href: '/hotels', label: 'Hotels' },
    { href: '/bookings', label: 'My bookings' },
    { href: '/blog', label: 'Blog' },
  ],
  airline_moderator: [{ href: '/flights/moderator', label: 'Flight management' }],
  hotel_moderator: [{ href: '/hotels/moderator', label: 'Hotel management' }],
  admin: [{ href: '/admin', label: 'Admin' }],
};

export default function Navbar() {
  const { user, loading, logout } = useAuth();
  const router = useRouter();

  async function handleLogout() {
    await logout();
    router.push('/login');
  }

  const displayName = user?.fullName || user?.firstName || user?.email;
  const links = loading ? [] : user ? LINKS_BY_ROLE[user.role] ?? [] : GUEST_LINKS;

  return (
    <nav className="flex flex-wrap items-center gap-x-6 gap-y-2 border-b px-4 py-3 sm:px-6">
      <Link href={user ? roleHome(user.role) : '/'} className="font-bold">GIU Travel</Link>
      {links.map((link) => (
        <Link key={link.href} href={link.href} className="hover:underline">
          {link.label}
        </Link>
      ))}

      <div className="ml-auto flex flex-wrap items-center gap-4">
        {loading ? null : user ? (
          <>
            <NotificationsBell />
            <Link href="/profile" className="hover:underline">Profile</Link>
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