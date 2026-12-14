import { Link } from 'react-router';
import { fetchHealth } from '@/api/system';
import { InstallAppButton } from '@/app/install/InstallAppButton';
import { APP_NAME } from '@/config';
import { useFetch } from '@/hooks/useFetch';
import styles from './SiteFooter.module.scss';

const STATUS_LABELS = { checking: 'Checking API…', online: 'API online', offline: 'API offline' };

/** Live API/database indicator. Development only: it costs a request per page view. */
function ApiStatus() {
  const { data, error, isLoading } = useFetch((signal) => fetchHealth({ signal }), 'health');

  let status = 'checking';
  if (!isLoading) status = !error && data?.status === 'ok' ? 'online' : 'offline';

  return (
    <p className={styles.status} data-status={status} role="status">
      <span className={styles.dot} aria-hidden="true" />
      {STATUS_LABELS[status]}
    </p>
  );
}

export function SiteFooter() {
  return (
    <footer className={styles.footer}>
      <div className={`container container-wide ${styles.inner}`}>
        <p className={styles.copy}>
          © {new Date().getFullYear()} {APP_NAME}. Made in India, hiring worldwide.
        </p>
        <nav aria-label="Legal" className={styles.links}>
          <Link to="/privacy">Privacy policy</Link>
          <Link to="/terms">Terms of use</Link>
        </nav>
        <InstallAppButton className={styles.install} icon />
        {import.meta.env.DEV && <ApiStatus />}
      </div>
    </footer>
  );
}
