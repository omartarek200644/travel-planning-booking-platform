import styles from './admin.module.css';

export default function AdminLoading() {
  return (
    <main
      className={styles.container}
      aria-busy="true"
    >
      <h1>Loading Admin Dashboard</h1>

      <p role="status">
        Please wait while the data is being retrieved...
      </p>
    </main>
  );
}