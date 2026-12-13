import { Suspense } from 'react';
import Link from 'next/link';
import { requireAdmin } from '../server-auth';
import { adminServerFetch } from '../server-api';
import type { ReportsResponse } from '../types';
import ReportActions from './report-actions';
import DeleteContent from './delete-content';
import styles from '../admin.module.css';

interface ReportsPageProps {
  searchParams: Promise<{ page?: string }>;
}

async function AdminReportsContent({
  searchParams,
}: ReportsPageProps) {
  await requireAdmin();

  const params = await searchParams;
  const requestedPage = Number(params.page ?? '1');

  const page =
    Number.isSafeInteger(requestedPage) && requestedPage > 0
      ? requestedPage
      : 1;

  const limit = 10;

  let data: ReportsResponse = {
    reports: [],
    total: 0,
  };

  let error = '';

  try {
    data = await adminServerFetch<ReportsResponse>(
      `/admin/reports?page=${page}&limit=${limit}`
    );
  } catch (err) {
    error =
      err instanceof Error
        ? err.message
        : 'Failed to load content reports';
  }

  return (
    <main className={styles.container}>
      <h1>Content Reports</h1>

      <p>
        Review reported content and take appropriate
        moderation actions.
      </p>

      {error ? (
        <p role="alert">{error}</p>
      ) : data.reports.length === 0 ? (
        <p>No content reports found.</p>
      ) : (
        <div className={styles.tableWrapper}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Report ID</th>
                <th>Content ID</th>
                <th>Content Type</th>
                <th>Reason</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>
              {data.reports.map((report) => (
                <tr key={report.id}>
                  <td>{report.id}</td>
                  <td>{report.reportedContentId}</td>
                  <td>{report.contentType}</td>
                  <td>{report.reason}</td>
                  <td>{report.status}</td>

                  <td>
                    {report.status === 'PENDING' ? (
                      <ReportActions reportId={report.id} />
                    ) : (
                      <span>Processed</span>
                    )}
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
            <Link href={`/admin/reports?page=${page - 1}`}>
              Previous
            </Link>
          ) : (
            <span>Previous</span>
          )}

          <span>Page {page}</span>

          {page * limit < data.total ? (
            <Link href={`/admin/reports?page=${page + 1}`}>
              Next
            </Link>
          ) : (
            <span>Next</span>
          )}
        </div>
      )}

      <hr style={{ margin: '32px 0' }} />

      <DeleteContent />
    </main>
  );
}

export default function AdminReportsPage({
  searchParams,
}: ReportsPageProps) {
  return (
    <Suspense fallback={<p>Loading content reports...</p>}>
      <AdminReportsContent searchParams={searchParams} />
    </Suspense>
  );
}