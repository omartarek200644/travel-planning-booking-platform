'use client';

import { useState, type FormEvent } from 'react';
import { useConfirm } from '@/components/confirm-dialog';
import { useRouter } from 'next/navigation';
import { apiFetch } from '../../../lib/api';
import styles from '../admin.module.css';

// GEN-10: an admin can hide or delete any post, comment, review or itinerary directly.
export default function DeleteContent() {
  const router = useRouter();

  const { confirm, dialog } = useConfirm();
  const [contentType, setContentType] = useState('POST');
  const [contentId, setContentId] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  async function moderate(action: 'hide' | 'delete') {
    if (busy) return;

    setError('');
    setSuccess('');

    const id = contentId.trim();

    if (!/^[a-fA-F0-9]{24}$/.test(id)) {
      setError('Please enter a valid content ID.');
      return;
    }

    const label = contentType.toLowerCase();

    if (action === 'delete') {
      const confirmed = await confirm({
        message: `Permanently delete this ${label}?`,
        details: ['This action cannot be undone.'],
        confirmLabel: 'Delete',
        danger: true,
      });
      if (!confirmed) return;
    }

    setBusy(true);

    const path = `/admin/content/${encodeURIComponent(contentType)}/${encodeURIComponent(id)}`;

    try {
      await apiFetch(path + (action === 'hide' ? '/hide' : ''), {
        method: action === 'hide' ? 'PATCH' : 'DELETE',
      });

      setSuccess(
        action === 'hide'
          ? `${label} hidden. Only its author and admins can see it now.`
          : `${label} deleted successfully.`
      );
      setContentId('');
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to moderate content');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section>
      {dialog}
      <h2>Direct Content Moderation</h2>

      <p>Hide or delete a post, comment, review or itinerary directly, without a report.</p>

      <form
        className={styles.controls}
        onSubmit={(event: FormEvent<HTMLFormElement>) => {
          event.preventDefault();
          moderate('hide');
        }}
      >
        <select
          aria-label="Content type"
          value={contentType}
          onChange={(event) => setContentType(event.target.value)}
          disabled={busy}
        >
          <option value="POST">Post</option>
          <option value="COMMENT">Comment</option>
          <option value="REVIEW">Hotel review</option>
          <option value="ITINERARY">Itinerary</option>
        </select>

        <input
          aria-label="Content ID"
          placeholder="Enter content ID"
          value={contentId}
          onChange={(event) => setContentId(event.target.value)}
          disabled={busy}
          required
        />

        <button type="submit" disabled={busy}>
          {busy ? 'Working...' : 'Hide Content'}
        </button>

        <button type="button" disabled={busy} onClick={() => moderate('delete')}>
          Delete Content
        </button>
      </form>

      {error && <p role="alert">{error}</p>}
      {success && <p role="status">{success}</p>}
    </section>
  );
}
