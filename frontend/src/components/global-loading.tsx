'use client';

import styles from './global-loading.module.css';

interface GlobalLoadingProps {
  message?: string;
  fullScreen?: boolean;
}

export function GlobalLoading({ message = 'Loading...', fullScreen = false }: GlobalLoadingProps) {
  return (
    <div
      className={`${styles.container} ${fullScreen ? styles.fullScreen : ''}`}
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      <div className={styles.spinnerWrapper}>
        <div className={styles.spinner} aria-hidden="true" />
        <p className={styles.message}>{message}</p>
      </div>
    </div>
  );
}

export function PageLoading() {
  return (
    <GlobalLoading message="Loading page..." fullScreen />
  );
}

export function InlineLoading(message = 'Loading...') {
  return <GlobalLoading message={message} />;
}