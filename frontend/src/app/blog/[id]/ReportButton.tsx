'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

import { useAuth } from '../../../lib/auth-context';

interface ReportButtonProps {
  targetType: 'POST' | 'COMMENT';
  targetId: string;
}

const API_URL =
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000/api';

export default function ReportButton({
  targetType,
  targetId,
}: ReportButtonProps) {
  const { user } = useAuth();
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function handleReport() {
    if (!user) {
      router.push('/login');
      return;
    }

    const reason = window.prompt(
      'Why are you reporting this? (5 to 300 characters)'
    );

    if (reason === null) return;

    const trimmed = reason.trim();

    if (trimmed.length < 5 || trimmed.length > 300) {
      alert('Reason must be 5 to 300 characters.');
      return;
    }

    setBusy(true);

    try {
      const res = await fetch(`${API_URL}/reports`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetType, targetId, reason: trimmed }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        throw new Error(
          Array.isArray(data.message)
            ? data.message.join(', ')
            : data.message || 'Unable to send report.'
        );
      }

      alert('Thanks. An admin will review this.');
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Unable to send report.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      type="button"
      onClick={handleReport}
      disabled={busy}
      style={{
        border: 'none',
        background: 'none',
        cursor: 'pointer',
        color: '#6b7280',
        fontSize: '14px',
      }}
    >
      {busy ? 'Sending...' : 'Report'}
    </button>
  );
}