import { Suspense, type ReactNode } from 'react';
import Link from 'next/link';
import { requireAdmin } from './server-auth';
import styles from './admin.module.css';

async function ProtectedAdminLayout({
  children,
}: {
  children: ReactNode;
}) {
  await requireAdmin();

  return (
    <div>
      <nav
        aria-label="Admin navigation"
        className={styles.controls}
        style={{
          padding: '20px',
          borderBottom: '1px solid #ccc',
        }}
      >
        <Link href="/admin">Dashboard</Link>
        <Link href="/admin/accounts">Accounts</Link>
        <Link href="/admin/bookings">Bookings</Link>
        <Link href="/admin/audit-logs">Audit Logs</Link>
        <Link href="/admin/reports">Content Reports</Link>
      </nav>

      {children}
    </div>
  );
}

export default function AdminLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <Suspense fallback={<p>Loading admin dashboard...</p>}>
      <ProtectedAdminLayout>
        {children}
      </ProtectedAdminLayout>
    </Suspense>
  );
}