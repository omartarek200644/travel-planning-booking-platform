'use client';

import Link from 'next/link';
import { useAuth } from '@/lib/auth-context';
import { useState } from 'react';
import styles from './navbar.module.css';

export default function Navbar() {
  const { user, logout, loading } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navLinks = [
    { href: '/flights', label: 'Flights' },
    { href: '/hotels', label: 'Hotels' },
    { href: '/itineraries', label: 'Itineraries' },
    { href: '/blog', label: 'Blog' },
  ];

  const authLinks = user ? [
    { href: '/bookings', label: 'My Bookings' },
    { href: '/profile', label: 'Profile' },
  ] : [
    { href: '/login', label: 'Login' },
    { href: '/register', label: 'Register' },
  ];

  const adminLinks = user?.role === 'admin' ? [
    { href: '/admin', label: 'Admin Dashboard' },
  ] : [];

  const handleLogout = async () => {
    await logout();
    setMobileMenuOpen(false);
  };

  return (
    <header className={styles.header} role="banner">
      <nav className={styles.nav} aria-label="Main navigation">
        <div className={styles.navInner}>
          <Link href="/" className={styles.logo} aria-label="Travel Platform Home">
            TravelPlanner
          </Link>

          <button
            className={styles.mobileToggle}
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-expanded={mobileMenuOpen}
            aria-controls="main-nav"
            aria-label="Toggle navigation menu"
          >
            <span className={styles.hamburger} aria-hidden="true">
              {mobileMenuOpen ? '✕' : '☰'}
            </span>
          </button>

          <div
            id="main-nav"
            className={`${styles.navLinks} ${mobileMenuOpen ? styles.open : ''}`}
          >
            <ul className={styles.navList}>
              {navLinks.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className={styles.navLink}>
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>

            <ul className={styles.navList}>
              {authLinks.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className={styles.navLink}>
                    {link.label}
                  </Link>
                </li>
              ))}
              {adminLinks.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className={`${styles.navLink} ${styles.adminLink}`}>
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>

            {user && (
              <div className={styles.userMenu}>
                <span className={styles.userName}>
                  {user.firstName} {user.lastName}
                </span>
                <button
                  onClick={handleLogout}
                  className={styles.logoutBtn}
                  disabled={loading}
                >
                  Logout
                </button>
              </div>
            )}
          </div>
        </div>
      </nav>
    </header>
  );
}