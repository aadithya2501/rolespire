import { useState } from 'react';
import { Link } from 'react-router';
import { fetchMyApplications } from '@/api/seeker';
import { Alert, Button, ProgressSteps, Skeleton, stageIndex, Tabs } from '@/components';
import { ApplicationStatusBadge } from '@/components/Badge/ApplicationStatusBadge';
import { useFetch } from '@/hooks/useFetch';
import { usePageTitle } from '@/hooks/usePageTitle';
import { formatRelativeTime } from '@/lib/format';
import styles from '../Seeker.module.scss';

// Ended: hired, not selected or withdrawn (no step on the four-step bar).
const isClosed = (application) => stageIndex(application.status) < 0;

const FILTERS = [
  { value: 'active', label: 'Active', test: (application) => !isClosed(application) },
  { value: 'closed', label: 'Closed', test: isClosed },
  { value: 'all', label: 'All', test: () => true },
];

export function MyApplicationsPage() {
  usePageTitle('Your applications');
  const { data, error, reload } = useFetch((signal) => fetchMyApplications({ signal }), 'my-applications');
  const [filter, setFilter] = useState('active');

  if (error) {
    return (
      <Alert tone="danger" title="We couldn’t load your applications">
        {error.message}{' '}
        <button type="button" className={styles.retry} onClick={reload}>
          Try again
        </button>
      </Alert>
    );
  }

  const applications = data ?? [];
  const tabs = FILTERS.map((item) => ({ ...item, count: applications.filter(item.test).length }));
  const shown = applications.filter(FILTERS.find((item) => item.value === filter).test);

  return (
    <section className={styles.page}>
      <header className={styles.pageHeader}>
        <h1>Your applications</h1>
        {data && <Tabs items={tabs} value={filter} onChange={setFilter} label="Filter applications" />}
      </header>

      {!data ? (
        <div className={styles.list} aria-busy="true">
          {[0, 1, 2].map((n) => (
            <div key={n} className={styles.row}>
              <Skeleton height="3rem" />
            </div>
          ))}
        </div>
      ) : shown.length === 0 ? (
        <div className={styles.empty}>
          <p>
            {applications.length === 0
              ? 'You haven’t applied to any jobs yet. When you do, you can follow each one here.'
              : 'Nothing here.'}
          </p>
          {applications.length === 0 && (
            <Button to="/jobs" iconEnd="arrowRight">
              Browse jobs
            </Button>
          )}
        </div>
      ) : (
        <ul className={styles.list} role="list">
          {shown.map((application) => (
            <li key={application.id} className={styles.row}>
              <div className={styles.main}>
                <Link to={`/seeker/applications/${application.id}`} className={styles.title}>
                  {application.job.title}
                </Link>
                <p className={styles.meta}>{application.job.company_name}</p>
                {/* Active: where it is on the four steps. Closed: how it ended. */}
                {isClosed(application) ? (
                  <p className={styles.ended}>
                    <ApplicationStatusBadge status={application.status} label={application.status_label} />
                  </p>
                ) : (
                  <div className={styles.steps}>
                    <ProgressSteps status={application.status} />
                  </div>
                )}
              </div>
              <span className={styles.when}>Updated {formatRelativeTime(application.updated_at)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
