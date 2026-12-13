import { Outlet, useMatches } from 'react-router';
import { Alert } from '@/components';
import { useEmployer } from './EmployerContext';
import styles from './EmployerLayout.module.scss';

/** The employer's pages (inside the signed-in shell, under CompanyProvider). */
export function EmployerLayout() {
  const { error, reload } = useEmployer();
  // Routes marked `handle: { wide: true }` (overview, lists, the board) get the wide container.
  const wide = useMatches().some((match) => match.handle?.wide);

  return (
    <div className={['container', wide && 'container-wide', styles.content].filter(Boolean).join(' ')}>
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
