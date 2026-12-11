import Link from 'next/link';
import styles from './not-found.module.css';

export default function NotFound() {
  return (
    <div className={styles.container} role="main">
      <div className={styles.card}>
        <h1 className={styles.code}>404</h1>
        <h2 className={styles.title}>Page Not Found</h2>
        <p className={styles.message}>
          Sorry, we couldn&apos;t find the page you&apos;re looking for.
        </p>
        <Link href="/" className={styles.link}>
          Go Home
        </Link>
      </div>
    </div>
  );
}