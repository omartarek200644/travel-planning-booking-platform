'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { RouteGuard } from '@/lib/route-guards';
import { useAuth } from '@/lib/auth-context';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000/api';

const NAV = [
  { href: '/admin', label: 'Overview' },
  { href: '/admin/bookings', label: 'Bookings' },
  { href: '/admin/hotels', label: 'Hotels' },
  { href: '/admin/airlines', label: 'Airlines' },
  { href: '/admin/airports', label: 'Airports' },
  { href: '/admin/accounts', label: 'Accounts' },
  { href: '/admin/audit-logs', label: 'Audit Logs' },
  { href: '/admin/reports', label: 'Content Reports' },
];

function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { user, refresh } = useAuth();

  async function signOut() {
    await fetch(`${API_URL}/auth/logout`, { method: 'POST', credentials: 'include' }).catch(() => undefined);
    // The guard sends the now-signed-out user to /admin-login.
    await refresh();
  }

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 md:flex">
      <aside className="bg-slate-900 text-white md:w-64 md:min-h-screen p-6 space-y-8">
        <div>
          <p className="text-xs uppercase tracking-widest text-slate-400">Travel Platform</p>
          <p className="text-xl font-bold">Admin Console</p>
          {user && <p className="text-sm text-slate-300 mt-1">{user.fullName || user.email}</p>}
        </div>

        <nav className="flex flex-wrap gap-2 md:flex-col">
          {NAV.map((item) => {
            const active =
              item.href === '/admin' ? pathname === '/admin' : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`rounded-lg px-3 py-2 text-sm font-medium ${
                  active ? 'bg-blue-600 text-white' : 'text-slate-200 hover:bg-slate-800'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <button
          type="button"
          onClick={signOut}
          className="rounded-lg border border-slate-600 px-3 py-2 text-sm hover:bg-slate-800"
        >
          Sign out
        </button>
      </aside>

      <main className="flex-1 p-6 md:p-10">{children}</main>
    </div>
  );
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <RouteGuard requireAuth allowedRoles={['admin']} loginPath="/admin-login">
      <AdminShell>{children}</AdminShell>
    </RouteGuard>
  );
}