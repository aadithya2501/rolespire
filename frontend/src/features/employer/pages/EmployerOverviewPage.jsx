import { Link } from 'react-router';
import { fetchEmployerOverview } from '@/api/employer';
import { Alert, Button, Skeleton } from '@/components';
import { ApplicationStatusBadge } from '@/components/Badge/ApplicationStatusBadge';
import dash from '@/features/seeker/Dashboard.module.scss';
import { useAuth } from '@/features/auth/AuthProvider';
import { useFetch } from '@/hooks/useFetch';
import { formatRelativeTime } from '@/lib/format';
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

// Stages shown in the pipeline bar, in order, with their colours. Closed
// outcomes (not selected, withdrawn) are listed beside it instead.
const PIPELINE = {
  submitted: { background: 'var(--color-surface-muted)', color: 'var(--color-text)' },
  reviewing: { background: 'var(--color-accent-soft)', color: 'var(--color-accent)' },
  shortlisted: { background: 'var(--color-accent-soft)', color: 'var(--color-accent)' },
  interview: { background: 'var(--color-accent)', color: 'var(--color-on-accent)' },
  offered: { background: 'var(--color-success-soft)', color: 'var(--color-success)' },
  hired: { background: 'var(--color-success)', color: 'var(--color-on-accent)' },
};

const STATS = [
  { key: 'new_this_week', label: 'New this week', to: '/employer/applicants' },
  { key: 'waiting_for_review', label: 'Waiting for review', to: '/employer/applicants?status=submitted' },
  { key: 'in_interview', label: 'In interview', to: '/employer/applicants?status=interview' },
  { key: 'live_jobs', label: 'Live jobs', to: '/employer/jobs?status=published' },
];

function Pipeline({ stages }) {
  const active = stages.filter((stage) => PIPELINE[stage.status]);
  const closed = stages.filter((stage) => !PIPELINE[stage.status] && stage.count > 0);
  const shown = active.filter((stage) => stage.count > 0);

  return (
    <section className={dash.panel} aria-labelledby="pipeline-title">
      <div className={dash.panelHead}>
        <h2 id="pipeline-title">Pipeline, all jobs</h2>
        <Link to="/employer/applicants">All applicants</Link>
      </div>
      {shown.length === 0 ? (
        <p className={dash.muted}>No one is in progress right now.</p>
      ) : (
        <div className={dash.pipeline} aria-hidden="true">
          {shown.map((stage) => (
            <Link
              key={stage.status}
              to={`/employer/applicants?status=${stage.status}`}
              tabIndex={-1}
              className={dash.segment}
              style={{ flex: stage.count, ...PIPELINE[stage.status] }}
              title={`${stage.label}: ${stage.count}`}
            >
              {stage.count}
            </Link>
          ))}
        </div>
      )}
      <ul className={dash.legend} role="list" aria-label="Applicants by stage">
        {[...active, ...closed].map((stage) => (
          <li key={stage.status}>
            <Link to={`/employer/applicants?status=${stage.status}`}>
              <i style={{ background: PIPELINE[stage.status]?.background ?? 'transparent', border: '1px solid var(--color-border-strong)' }} aria-hidden="true" />
              {stage.label} <b>{stage.count}</b>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Dashboard() {
  const { data, error, reload } = useFetch((signal) => fetchEmployerOverview({ signal }), 'employer-overview');

  if (error) {
    return (
      <Alert tone="danger" title="We couldn’t load your overview">
        {error.message}{' '}
        <Button variant="ghost" size="sm" onClick={reload}>
          Try again
        </Button>
      </Alert>
    );
  }

  if (!data) return <Skeleton height="20rem" radius="12px" />;

  return (
    <>
      <ul className={dash.stats} role="list">
        {STATS.map((stat) => (
          <li key={stat.key}>
            <Link to={stat.to} className={dash.stat}>
              <span className={dash.statValue}>{data.counts[stat.key]}</span>
              <span className={dash.statLabel}>{stat.label}</span>
            </Link>
          </li>
        ))}
      </ul>

      <Pipeline stages={data.pipeline} />

      <div className={dash.columns}>
        <section className={dash.panel} aria-labelledby="live-title">
          <div className={dash.panelHead}>
            <h2 id="live-title">Live jobs</h2>
            <Link to="/employer/jobs">All jobs</Link>
          </div>
          {data.live_jobs.length === 0 ? (
            <div className={dash.empty}>
              <p>Nothing is live right now.</p>
              <Button to="/employer/jobs/new" iconStart="plus" size="sm">
                Post a job
              </Button>
            </div>
          ) : (
            <ul className={dash.list} role="list">
              {data.live_jobs.map((job) => (
                <li key={job.id}>
                  <Link to={`/employer/jobs/${job.id}/applicants`} className={dash.item}>
                    <span className={dash.itemTitle}>{job.title}</span>
                    <span className={dash.itemSide}>
                      {job.applications_count === 1 ? '1 applicant' : `${job.applications_count} applicants`}
                      {job.new_count > 0 && ` · ${job.new_count} new`}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className={dash.panel} aria-labelledby="latest-title">
          <div className={dash.panelHead}>
            <h2 id="latest-title">Latest applicants</h2>
          </div>
          {data.latest_applicants.length === 0 ? (
            <p className={dash.muted}>Applicants will appear here as soon as someone applies.</p>
          ) : (
            <ul className={dash.list} role="list">
              {data.latest_applicants.map((applicant) => (
                <li key={applicant.id}>
                  <Link to={`/employer/applicants/${applicant.id}`} className={dash.item}>
                    <div>
                      <p className={dash.itemTitle}>{applicant.name}</p>
                      <p className={dash.itemMeta}>
                        {applicant.job_title} · {formatRelativeTime(applicant.applied_at)}
                      </p>
                    </div>
                    <ApplicationStatusBadge status={applicant.status} label={applicant.status_label} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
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

      {isLoading ? <Skeleton height="12rem" radius="12px" /> : company ? <Dashboard /> : <Onboarding />}
    </div>
  );
}
