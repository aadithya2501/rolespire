import { useMemo, useState } from 'react';
import { NavLink, Outlet } from 'react-router';
import { fetchCompany } from '@/api/employer';
import { Alert, Button } from '@/components';
import { useFetch } from '@/hooks/useFetch';
import { EmployerContext } from './EmployerContext';
import styles from './EmployerLayout.module.scss';

const SECTIONS = [
  { to: '/employer', label: 'Overview', end: true },
  { to: '/employer/jobs', label: 'Jobs' },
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
      <div className={styles.bar}>
        <div className={`container ${styles.barInner}`}>
          <div className={styles.identity}>
            <p className={styles.kicker}>Hiring</p>
            <p className={styles.company}>{company?.name ?? 'Your company'}</p>
          </div>

          <nav aria-label="Employer sections" className={styles.nav}>
            {SECTIONS.map((section) => (
              <NavLink
                key={section.to}
                to={section.to}
                end={section.end}
                className={({ isActive }) => [styles.navLink, isActive && styles.active].filter(Boolean).join(' ')}
              >
                {section.label}
              </NavLink>
            ))}
          </nav>

          {company && (
            <Button to="/employer/jobs/new" size="sm" iconStart="plus" className={styles.cta}>
              Post a job
            </Button>
          )}
        </div>
      </div>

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
