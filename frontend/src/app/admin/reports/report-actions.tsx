'use client';

import { useState } from 'react';
import { useConfirm } from '@/components/confirm-dialog';
import { useRouter } from 'next/navigation';
import { apiFetch } from '../../../lib/api';
import type { ReportAction } from '../types';

export default function ReportActions({
  reportId,
}: {
  reportId: string;
}) {
  const router = useRouter();

  const { confirm, dialog } = useConfirm();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  async function handleReport(action: ReportAction) {
    if (busy) return;

    const confirmed = await confirm({
      message: `Are you sure you want to ${action.toLowerCase()} this report or its content?`,
      confirmLabel: 'Continue',
    });

    if (!confirmed) return;

    setBusy(true);
    setError('');
    setSuccess('');

    try {
      await apiFetch(
        `/admin/reports/${encodeURIComponent(reportId)}`,
        {
          method: 'PATCH',
          body: JSON.stringify({ action }),
        }
      );

      setSuccess('Report action completed successfully.');
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Failed to process report'
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      {dialog}
      <div style={{
        display: 'flex',
        flexWrap: 'wrap',
        gap: '8px',
      }}>
        <button
          disabled={busy}
          onClick={() => handleReport('DISMISS')}
        >
          Dismiss
        </button>

        <button
          disabled={busy}
          onClick={() => handleReport('HIDE')}
        >
          Hide Content
        </button>

        <button
          disabled={busy}
          onClick={() => handleReport('DELETE')}
        >
          Delete Content
        </button>
      </div>

      {busy && <p role="status">Processing...</p>}
      {error && <p role="alert">{error}</p>}
      {success && <p role="status">{success}</p>}
    </div>
  );
}