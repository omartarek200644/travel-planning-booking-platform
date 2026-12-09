'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import styles from './global-error.module.css';

interface GlobalErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
  title?: string;
  showReset?: boolean;
  showHomeLink?: boolean;
}

export function GlobalError({
  error,
  reset,
  title = 'Something went wrong',
  showReset = true,
  showHomeLink = true,
}: GlobalErrorProps) {
  const router = useRouter();

  useEffect(() => {
    console.error('Application error:', error);
  }, [error]);

  const handleReset = () => {
    reset();
  };

  const handleRefresh = () => {
    router.refresh();
  };

  return (
    <div className={styles.container} role="alert">
      <div className={styles.card}>
        <div className={styles.icon} aria-hidden="true">
          ⚠️
        </div>
        <h1 className={styles.title}>{title}</h1>
        <p className={styles.message}>
          {error.message || 'An unexpected error occurred. Please try again.'}
        </p>

        <div className={styles.actions}>
          {showReset && (
            <button
              type="button"
              onClick={handleReset}
              className={`${styles.btn} ${styles.btnPrimary}`}
            >
              Try Again
            </button>
          )}
          {showHomeLink && (
            <Link href="/" className={`${styles.btn} ${styles.btnSecondary}`}>
              Go Home
            </Link>
          )}
          {showReset && (
            <button
              type="button"
              onClick={handleRefresh}
              className={`${styles.btn} ${styles.btnSecondary}`}
            >
              Refresh Page
            </button>
          )}
        </div>

        {error.digest && (
          <details className={styles.details}>
            <summary>Error Details</summary>
            <pre className={styles.digest}>{error.digest}</pre>
          </details>
        )}
      </div>
    </div>
  );
}

export function InlineError({
  message,
  onRetry,
  retryLabel = 'Retry',
}: {
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
}) {
  return (
    <div className={styles.inlineContainer} role="alert">
      <div className={styles.inlineCard}>
        <span className={styles.inlineIcon} aria-hidden="true">⚠️</span>
        <p className={styles.inlineMessage}>{message}</p>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className={`${styles.btn} ${styles.btnPrimary} ${styles.inlineBtn}`}
          >
            {retryLabel}
          </button>
        )}
      </div>
    </div>
  );
}

export function NotFoundError() {
  return (
    <GlobalError
      error={{ message: 'Page not found', name: 'NotFound' } as Error & { digest?: string }}
      reset={() => {}}
      title="Page Not Found"
      showReset={false}
    />
  );
}