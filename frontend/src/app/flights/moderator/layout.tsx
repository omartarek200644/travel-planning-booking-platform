'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { colors, font, space } from '@/lib/theme';

const NAV_ITEMS = [
  { href: '/flights/moderator', label: 'Flights' },
  { href: '/flights/moderator/settings', label: 'Airline settings' },
];

const ACCENT = '#2563eb';
const ACCENT_TEXT = '#1d4ed8';

export default function AirlineModeratorLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'flex-start',
        background: colors.background,
        color: colors.text,
        fontFamily: font.family,
        minHeight: '100vh',
      }}
    >
      <aside
        style={{
          width: 220,
          flexShrink: 0,
          position: 'sticky',
          top: 96,
          alignSelf: 'flex-start',
          minHeight: 'calc(100vh - 96px)',
          background: '#ffffff',
          borderRight: `1px solid ${colors.border}`,
          padding: `${space.xl}px ${space.md}px`,
        }}
      >
        <p
          style={{
            margin: `0 0 ${space.sm}px ${space.sm}px`,
            fontSize: 12,
            fontWeight: 600,
            letterSpacing: 0.5,
            textTransform: 'uppercase',
            color: colors.textMuted,
          }}
        >
          Airline moderator
        </p>

        <nav
          aria-label="Airline moderator sections"
          style={{ display: 'flex', flexDirection: 'column', gap: 4 }}
        >
          {NAV_ITEMS.map((item) => {
            const active =
              item.href === '/flights/moderator'
                ? pathname === item.href
                : pathname.startsWith(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                style={{
                  display: 'block',
                  padding: '10px 12px',
                  borderRadius: 8,
                  borderLeft: `3px solid ${active ? ACCENT : 'transparent'}`,
                  textDecoration: 'none',
                  fontSize: 14,
                  fontWeight: active ? 600 : 500,
                  background: active ? '#ffffff' : 'transparent',
                  color: active ? ACCENT_TEXT : '#334155',
                  boxShadow: active ? '0 1px 2px rgba(15, 23, 42, 0.08)' : 'none',
                }}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
      </aside>

      <div style={{ flex: 1, minWidth: 0 }}>{children}</div>
    </div>
  );
}