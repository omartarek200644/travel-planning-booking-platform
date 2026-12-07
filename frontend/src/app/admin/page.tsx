import Link from 'next/link';
import styles from './admin.module.css';

export default function AdminDashboard() {
  return (
    <main className={styles.container}>
      <h1>Admin Dashboard</h1>
      <p>
        Manage platform bookings, audit logs and content reports.
      </p>

      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
        gap: '20px',
        marginTop: '24px',
      }}>
        <Link href="/admin/bookings">
          <h2>Bookings</h2>
          <p>View and filter platform bookings.</p>
        </Link>

        <Link href="/admin/audit-logs">
          <h2>Audit Logs</h2>
          <p>Monitor administrative actions.</p>
        </Link>

        <Link href="/admin/reports">
          <h2>Content Reports</h2>
          <p>Review reports and moderate content.</p>
        </Link>
      </div>
    </main>
  );
}