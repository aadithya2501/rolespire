import { Outlet } from 'react-router';
import { Alert } from '@/components';
import { useEmployer } from './EmployerContext';
import styles from './EmployerLayout.module.scss';

/** The employer's pages (inside the signed-in shell, under CompanyProvider). */
export function EmployerLayout() {
  const { error, reload } = useEmployer();

  return (
    <div className={`container ${styles.content}`}>
      {error ? (
        <Alert tone="danger" title="We couldn’t load your company">
          {error.message}{' '}
          <button type="button" className={styles.retry} onClick={reload}>
            Try again
          </button>
        </Alert>
      ) : (
        <Outlet />
      )}
    </div>
  );
}
