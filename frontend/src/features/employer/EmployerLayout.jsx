import { useMemo, useState } from 'react';
import { Outlet } from 'react-router';
import { fetchCompany } from '@/api/employer';
import { Alert, Button } from '@/components';
import { SectionBar } from '@/components/SectionBar/SectionBar';
import { useFetch } from '@/hooks/useFetch';
import { EmployerContext } from './EmployerContext';
import styles from './EmployerLayout.module.scss';

const SECTIONS = [
  { to: '/employer', label: 'Overview', end: true },
  { to: '/employer/jobs', label: 'Jobs' },
  { to: '/employer/applicants', label: 'Applicants' },
  { to: '/employer/company', label: 'Company' },
];

/** Shell for every employer page: section navigation + shared company state. */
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
      <SectionBar
        kicker="Hiring"
        title={company?.name ?? 'Your company'}
        label="Employer sections"
        links={SECTIONS}
        action={
          company && (
            <Button to="/employer/jobs/new" size="sm" iconStart="plus">
              Post a job
            </Button>
          )
        }
      />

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
    </EmployerContext.Provider>
  );
}
