import { useMemo, useState } from 'react';
import { Outlet } from 'react-router';
import { fetchCompany } from '@/api/employer';
import { AppShell } from '@/app/layouts/AppShell';
import { Alert } from '@/components';
import { useFetch } from '@/hooks/useFetch';
import { EmployerContext } from './EmployerContext';
import styles from './EmployerLayout.module.scss';

/** Every employer page: the signed-in shell + shared company state. */
export function EmployerLayout() {
  const { data, error, isLoading, reload } = useFetch((signal) => fetchCompany({ signal }), 'employer-company');
  const [override, setOverride] = useState(undefined);

  // Local edits (e.g. after saving the company form) win over the fetched copy.
  const company = override !== undefined ? override : data;

  const value = useMemo(
    () => ({ company, setCompany: setOverride, isLoading: isLoading && override === undefined, error }),
    [company, isLoading, override, error],
  );

  return (
    <EmployerContext.Provider value={value}>
      <AppShell subtitle={company?.name} showAction={Boolean(company)}>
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
      </AppShell>
    </EmployerContext.Provider>
  );
}
