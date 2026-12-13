'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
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
    { href: '/itineraries/itineraries', label: 'Itineraries' },
    { href: '/blog', label: 'Blog' },
  ],
  airline_moderator: [{ href: '/flights/moderator', label: 'Flight management' }],
  hotel_moderator: [{ href: '/hotels/moderator', label: 'Hotel management' }],
  admin: [{ href: '/admin', label: 'Admin' }],
};

export default function Navbar() {
  const { user, loading, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  // Where the "GIU Travel" logo goes: the user's own dashboard, or the public home for guests.
  const homeHref = user ? roleHome(user.role) : '/';

  async function handleLogout() {
    await logout();
    router.push('/login');
  }

  // Clicking the logo while already on the dashboard reloads it, so open panels and filters reset.
  function handleBrandClick(event: React.MouseEvent<HTMLAnchorElement>) {
    if (pathname === homeHref) {
      event.preventDefault();
      window.location.href = homeHref;
    }
  }

  // Marks the link for the current page so keyboard and screen-reader users know where they are.
  function isCurrent(href: string) {
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  const displayName = user?.fullName || user?.firstName || user?.email;
  const links = loading ? [] : user ? LINKS_BY_ROLE[user.role] ?? [] : GUEST_LINKS;

  return (
    <header className="site-header">
      <nav className="site-nav" aria-label="Main">
        <Link
          href={homeHref}
          className="site-brand"
          onClick={handleBrandClick}
        >
          GIU Travel
        </Link>

        <div className="site-links">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="site-link"
              aria-current={isCurrent(link.href) ? 'page' : undefined}
            >
              {link.label}
            </Link>
          ))}
        </div>

        <div className="site-actions">
          {loading ? null : user ? (
            <>
              <NotificationsBell />
              <Link
                href="/profile"
                className="site-link"
                aria-current={isCurrent('/profile') ? 'page' : undefined}
              >
                Profile
              </Link>
              <span className="site-user">
                {displayName}
                {user.role ? ` (${user.role})` : ''}
              </span>
              <button type="button" className="site-button" onClick={handleLogout}>
                Log out
              </button>
            </>
          ) : (
            <>
              <Link href="/register" className="site-button">
                Register
              </Link>
              <Link href="/login" className="site-button site-button-solid">
                Log in
              </Link>
            </>
          )}
        </div>
      </nav>
    </header>
  );
}