'use client';

import Link from 'next/link';
import styles from './empty-state.module.css';

interface EmptyStateProps {
  icon?: string;
  title: string;
  message: string;
  actionLabel?: string;
  actionHref?: string;
  actionOnClick?: () => void;
  className?: string;
}

export function EmptyState({
  icon = '📭',
  title,
  message,
  actionLabel,
  actionHref,
  actionOnClick,
  className = '',
}: EmptyStateProps) {
  return (
    <div className={`${styles.container} ${className}`} role="status">
      <div className={styles.card}>
        <div className={styles.icon} aria-hidden="true">
          {icon}
        </div>
        <h3 className={styles.title}>{title}</h3>
        <p className={styles.message}>{message}</p>
        {(actionLabel && (actionHref || actionOnClick)) && (
          <div className={styles.action}>
            {actionHref ? (
              <Link href={actionHref} className={styles.btn}>
                {actionLabel}
              </Link>
            ) : (
              <button
                type="button"
                onClick={actionOnClick!}
                className={styles.btn}
              >
                {actionLabel}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export function NoResults({
  message = 'No results found',
  actionLabel,
  actionHref,
  actionOnClick,
}: {
  message?: string;
  actionLabel?: string;
  actionHref?: string;
  actionOnClick?: () => void;
}) {
  return (
    <EmptyState
      icon="🔍"
      title="No Results"
      message={message}
      actionLabel={actionLabel}
      actionHref={actionHref}
      actionOnClick={actionOnClick}
    />
  );
}

export function NoData({
  message = 'No data available',
  actionLabel,
  actionHref,
  actionOnClick,
}: {
  message?: string;
  actionLabel?: string;
  actionHref?: string;
  actionOnClick?: () => void;
}) {
  return (
    <EmptyState
      icon="📄"
      title="No Data"
      message={message}
      actionLabel={actionLabel}
      actionHref={actionHref}
      actionOnClick={actionOnClick}
    />
  );
}