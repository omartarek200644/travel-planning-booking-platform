import { Suspense } from 'react';
import Link from 'next/link';
import { requireAdmin } from '../server-auth';
import { adminServerFetch } from '../server-api';
import type { AuditLogsResponse } from '../types';
import styles from '../admin.module.css';

interface AuditLogsPageProps {
  searchParams: Promise<{ page?: string }>;
}

async function AdminAuditLogsContent({
  searchParams,
}: AuditLogsPageProps) {
  await requireAdmin();

  const params = await searchParams;
  const requestedPage = Number(params.page ?? '1');

  const page =
    Number.isSafeInteger(requestedPage) && requestedPage > 0
      ? requestedPage
      : 1;

  const limit = 10;

  let data: AuditLogsResponse = {
    logs: [],
    total: 0,
    page,
    limit,
  };

  let error = '';

  try {
    data = await adminServerFetch<AuditLogsResponse>(
      `/admin/audit-logs?page=${page}&limit=${limit}`
    );
  } catch (err) {
    error =
      err instanceof Error
        ? err.message
        : 'Failed to load audit logs';
  }

  return (
    <main className={styles.container}>
      <h1>Admin Audit Logs</h1>
      <p>Monitor administrative actions across the platform.</p>

      {error ? (
        <p role="alert">{error}</p>
      ) : data.logs.length === 0 ? (
        <p>No audit logs found.</p>
      ) : (
        <div className={styles.tableWrapper}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Administrator</th>
                <th>Action</th>
                <th>Target Type</th>
                <th>Target ID</th>
                <th>Details</th>
                <th>Date and Time</th>
              </tr>
            </thead>

            <tbody>
              {data.logs.map((log) => (
                <tr key={log._id}>
                  <td>{log.adminEmail}</td>
                  <td>{log.action}</td>
                  <td>{log.targetType || '-'}</td>
                  <td>{log.targetId || '-'}</td>
                  <td>
                    {log.details
                      ? JSON.stringify(log.details)
                      : '-'}
                  </td>
                  <td>
                    {new Date(log.createdAt).toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {!error && (
        <div className={styles.pagination}>
          {page > 1 ? (
            <Link href={`/admin/audit-logs?page=${page - 1}`}>
              Previous
            </Link>
          ) : (
            <span>Previous</span>
          )}

          <span>Page {page}</span>

          {page * limit < data.total ? (
            <Link href={`/admin/audit-logs?page=${page + 1}`}>
              Next
            </Link>
          ) : (
            <span>Next</span>
          )}
        </div>
      )}
    </main>
  );
}

export default function AdminAuditLogsPage({
  searchParams,
}: AuditLogsPageProps) {
  return (
    <Suspense fallback={<p>Loading audit logs...</p>}>
      <AdminAuditLogsContent searchParams={searchParams} />
    </Suspense>
  );
}