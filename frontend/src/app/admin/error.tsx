'use client';

import styles from './admin.module.css';

export default function AdminError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className={styles.container}>
      <h1>Something Went Wrong</h1>

      <p role="alert">
        Unable to load the admin page.
        Please try again.
      </p>

      <button type="button" onClick={reset}>
        Try Again
      </button>
    </main>
  );
}