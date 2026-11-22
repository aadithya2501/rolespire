import { Link } from 'react-router';
import { fetchEmployerJobs } from '@/api/employer';
import { Button, Icon, Skeleton } from '@/components';
import { useAuth } from '@/features/auth/AuthProvider';
import { useFetch } from '@/hooks/useFetch';
import { formatRelativeTime } from '@/lib/format';
import { JobStatusBadge } from '../components/JobStatusBadge';
import { useEmployer } from '../EmployerContext';
import styles from './EmployerOverviewPage.module.scss';
import { usePageTitle } from '@/hooks/usePageTitle';

function Onboarding() {
  return (
    <section className={styles.onboarding} aria-labelledby="onboarding-title">
      <h2 id="onboarding-title">Let’s get you hiring</h2>
      <ol className={styles.steps}>
        <li className={styles.stepCurrent}>
          <span className={styles.stepNumber}>1</span>
          <div>
            <h3>Set up your company profile</h3>
            <p>Your name, industry and logo appear on every job you post.</p>
          </div>
          <Button to="/employer/company" iconEnd="arrowRight">
            Set up company
          </Button>
        </li>
        <li>
          <span className={styles.stepNumber}>2</span>
          <div>
            <h3>Post your first job</h3>
            <p>Write the listing, set the salary in any currency and publish.</p>
          </div>
        </li>
      </ol>
    </section>
  );
}

function Stats() {
  const { data, isLoading } = useFetch((signal) => fetchEmployerJobs({ status: 'all' }, { signal }), 'overview');
  const counts = data?.meta?.counts;
  const recent = data?.data?.slice(0, 5) ?? [];

  const cards = [
    { key: 'published', label: 'Live jobs', icon: 'send' },
    { key: 'draft', label: 'Drafts', icon: 'edit' },
    { key: 'closed', label: 'Closed', icon: 'pause' },
  ];

  return (
    <>
      <ul className={styles.stats} role="list">
        {cards.map((card) => (
          <li key={card.key} className={styles.stat}>
            <Link to={`/employer/jobs?status=${card.key}`} className={styles.statLink}>
              <span className={styles.statIcon}>
                <Icon name={card.icon} size={18} />
              </span>
              <span className={styles.statValue}>
                {isLoading ? <Skeleton width="2rem" height="1.75rem" /> : (counts?.[card.key] ?? 0)}
              </span>
              <span className={styles.statLabel}>{card.label}</span>
            </Link>
          </li>
        ))}
      </ul>

      <section className={styles.recent} aria-labelledby="recent-title">
        <div className={styles.sectionHead}>
          <h2 id="recent-title">Recently updated</h2>
          <Link to="/employer/jobs">View all jobs</Link>
        </div>

        {!isLoading && recent.length === 0 ? (
          <div className={styles.empty}>
            <p>You haven’t posted any jobs yet.</p>
            <Button to="/employer/jobs/new" iconStart="plus">
              Post your first job
            </Button>
          </div>
        ) : (
          <ul className={styles.recentList} role="list">
            {recent.map((job) => (
              <li key={job.id}>
                <Link to={`/employer/jobs/${job.id}/edit`} className={styles.recentItem}>
                  <span className={styles.recentTitle}>{job.title}</span>
                  <span className={styles.recentMeta}>Updated {formatRelativeTime(job.updated_at)}</span>
                  <JobStatusBadge status={job.status} label={job.status_label} />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

export function EmployerOverviewPage() {
  usePageTitle('Hiring overview');
  const { user } = useAuth();
  const { company, isLoading } = useEmployer();
  const firstName = user.name.split(' ')[0];

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <h1>Overview</h1>
        <p>
          {company ? `Signed in as ${firstName}, hiring for ${company.name}.` : `Signed in as ${firstName}. Set up your company to start hiring.`}
        </p>
      </header>

      {isLoading ? <Skeleton height="12rem" radius="12px" /> : company ? <Stats /> : <Onboarding />}
    </div>
  );
}
