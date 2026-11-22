import { fetchHealth } from '@/api/system';
import { APP_NAME } from '@/config';
import { useFetch } from '@/hooks/useFetch';
import styles from './SiteFooter.module.scss';

/** Footer with a live API status indicator (useful during development). */
export function SiteFooter() {
  const { data, error, isLoading } = useFetch((signal) => fetchHealth({ signal }), 'health');

  let status = 'checking';
  if (!isLoading) status = !error && data?.status === 'ok' ? 'online' : 'offline';

  const statusLabel = { checking: 'Checking API…', online: 'API online', offline: 'API offline' }[status];

  return (
    <footer className={styles.footer}>
      <div className={`container ${styles.inner}`}>
        <p className={styles.copy}>
          © {new Date().getFullYear()} {APP_NAME}. Made in India, hiring worldwide.
        </p>
        <p className={styles.status} data-status={status} role="status">
          <span className={styles.dot} aria-hidden="true" />
          {statusLabel}
        </p>
      </div>
    </footer>
  );
}
