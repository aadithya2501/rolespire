import { Link } from 'react-router';
import { fetchSeekerOverview } from '@/api/seeker';
import { Alert, Button, Icon, Skeleton } from '@/components';
import { ApplicationStatusBadge } from '@/components/Badge/ApplicationStatusBadge';
import { useAuth } from '@/features/auth/AuthProvider';
import { jobSalary } from '@/features/jobs/components/JobCard';
import { useFetch } from '@/hooks/useFetch';
import { usePageTitle } from '@/hooks/usePageTitle';
import { formatRelativeTime } from '@/lib/format';
import { jobPlace } from '@/lib/locations';
import styles from '../Dashboard.module.scss';

const STATS = [
  { key: 'active', label: 'Active applications' },
  { key: 'interview', label: 'Interviews' },
  { key: 'offered', label: 'Offers' },
  { key: 'closed', label: 'Closed' },
];

function RecentUpdates({ updates }) {
  return (
    <section className={styles.panel} aria-labelledby="updates-title">
      <div className={styles.panelHead}>
        <h2 id="updates-title">Recent updates</h2>
        <Link to="/seeker/applications">All applications</Link>
      </div>
      {updates.length === 0 ? (
        <p className={styles.muted}>When an employer moves one of your applications forward, you’ll see it here.</p>
      ) : (
        <ul className={styles.list} role="list">
          {updates.map((update) => (
            <li key={update.id}>
              <Link to={`/seeker/applications/${update.application_id}`} className={styles.item}>
                <div>
                  <p className={styles.itemTitle}>{update.job_title}</p>
                  <p className={styles.itemMeta}>
                    {update.company_name} · {formatRelativeTime(update.created_at)}
                  </p>
                  {update.note && <p className={styles.note}>{update.note}</p>}
                </div>
                <ApplicationStatusBadge status={update.status} label={update.status_label} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Checklist({ checklist }) {
  const todo = checklist.items.filter((item) => !item.done);

  return (
    <section className={styles.panel} aria-labelledby="profile-title">
      <div className={styles.panelHead}>
        <h2 id="profile-title">Profile {checklist.percent}% complete</h2>
        <Link to="/seeker/profile">Edit profile</Link>
      </div>
      <div
        className={styles.meter}
        role="progressbar"
        aria-label="Profile completeness"
        aria-valuenow={checklist.percent}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <span style={{ width: `${checklist.percent}%` }} />
      </div>
      {todo.length === 0 ? (
        <p className={styles.muted}>Your profile is complete. Employers you apply to see it with your resume.</p>
      ) : (
        <>
          <p className={styles.muted}>Employers you apply to see your profile with your resume.</p>
          <ul className={styles.checklist} role="list">
            {todo.map((item) => (
              <li key={item.key}>
                <Link to={item.key === 'resume' ? '/seeker/resumes' : '/seeker/profile'}>
                  {item.label} <Icon name="arrowRight" size={16} />
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

function JobsForYou({ jobs }) {
  return (
    <section className={styles.panel} aria-labelledby="jobs-title">
      <div className={styles.panelHead}>
        <h2 id="jobs-title">Jobs for you</h2>
        <Link to="/jobs">Search all jobs</Link>
      </div>
      {jobs.length === 0 ? (
        <p className={styles.muted}>No new matches right now. Add skills to your profile to see jobs that fit them.</p>
      ) : (
        <ul className={styles.list} role="list">
          {jobs.map((job) => {
            const salary = jobSalary(job);
            return (
              <li key={job.id}>
                <Link to={`/jobs/${job.slug}`} className={styles.item}>
                  <div>
                    <p className={styles.itemTitle}>{job.title}</p>
                    <p className={styles.itemMeta}>
                      {job.company.name} · {jobPlace(job)}
                      {job.matched_skills.length > 0 && ` · Matches ${job.matched_skills.join(', ')}`}
                    </p>
                  </div>
                  <span className={styles.itemSide}>{salary ? <span className={styles.salary}>{salary}</span> : 'Salary not disclosed'}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export function SeekerOverviewPage() {
  usePageTitle('Overview');
  const { user } = useAuth();
  const { data, error, reload } = useFetch((signal) => fetchSeekerOverview({ signal }), 'seeker-overview');

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <h1>Overview</h1>
        <p>Signed in as {user.name.split(' ')[0]}. Here’s where your job search stands.</p>
      </header>

      {error ? (
        <Alert tone="danger" title="We couldn’t load your overview">
          {error.message}{' '}
          <Button variant="ghost" size="sm" onClick={reload}>
            Try again
          </Button>
        </Alert>
      ) : !data ? (
        <div aria-busy="true" className={styles.page}>
          <Skeleton height="6rem" radius="12px" />
          <Skeleton height="16rem" radius="12px" />
        </div>
      ) : (
        <>
          <ul className={styles.stats} role="list">
            {STATS.map((stat) => (
              <li key={stat.key}>
                <Link to="/seeker/applications" className={styles.stat}>
                  <span className={styles.statValue}>{data.counts[stat.key]}</span>
                  <span className={styles.statLabel}>{stat.label}</span>
                </Link>
              </li>
            ))}
          </ul>

          <div className={styles.columns}>
            <RecentUpdates updates={data.recent_updates} />
            <Checklist checklist={data.checklist} />
          </div>

          <JobsForYou jobs={data.jobs_for_you} />
        </>
      )}
    </div>
  );
}
