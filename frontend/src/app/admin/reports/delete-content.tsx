'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { apiFetch } from '../../../lib/api';
import styles from '../admin.module.css';

export default function DeleteContent() {
  const router = useRouter();

  const [contentType, setContentType] = useState('POST');
  const [contentId, setContentId] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  async function handleDelete(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (busy) return;

    setError('');
    setSuccess('');

    const id = contentId.trim();

    if (!/^[a-fA-F0-9]{24}$/.test(id)) {
      setError('Please enter a valid content ID.');
      return;
    }

    const confirmed = window.confirm(
      `Permanently delete this ${contentType.toLowerCase()}? This action cannot be undone.`
    );

    if (!confirmed) return;

    setBusy(true);

    try {
      await apiFetch(
        `/admin/content/${encodeURIComponent(contentType)}/${encodeURIComponent(id)}`,
        {
          method: 'DELETE',
        }
      );

      setSuccess('Content deleted successfully.');
      setContentId('');
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Failed to delete content'
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section>
      <h2>Direct Content Deletion</h2>

      <p>Delete inappropriate content directly.</p>

      <form
        onSubmit={handleDelete}
        className={styles.controls}
      >
        <select
          aria-label="Content type"
          value={contentType}
          onChange={(event) =>
            setContentType(event.target.value)
          }
          disabled={busy}
        >
          <option value="POST">Post</option>
          <option value="COMMENT">Comment</option>
        </select>

        <input
          aria-label="Content ID"
          placeholder="Enter content ID"
          value={contentId}
          onChange={(event) =>
            setContentId(event.target.value)
          }
          disabled={busy}
          required
        />

        <button type="submit" disabled={busy}>
          {busy ? 'Deleting...' : 'Delete Content'}
        </button>
      </form>

      {error && <p role="alert">{error}</p>}
      {success && <p role="status">{success}</p>}
    </section>
  );
}