import { Link, useNavigate } from 'react-router';
import { fetchMyApplications, fetchSeekerOverview } from '@/api/seeker';
import { Alert, Button, Icon, ProgressSteps, Skeleton, stageIndex } from '@/components';
import { ApplicationStatusBadge } from '@/components/Badge/ApplicationStatusBadge';
import { useAuth } from '@/features/auth/AuthProvider';
import { JobCard } from '@/features/jobs/components/JobCard';
import { SearchBox } from '@/features/jobs/components/SearchBox';
import { useSavedJobs } from '@/features/jobs/SavedJobsProvider';
import { useFetch } from '@/hooks/useFetch';
import { usePageTitle } from '@/hooks/usePageTitle';
import { formatRelativeTime } from '@/lib/format';
import styles from './SeekerHome.module.scss';

const LATEST_APPLICATIONS = 3;

function greeting(now = new Date()) {
  const hour = now.getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

/**
 * Up to three applications still in progress, each with the four-step bar.
 * Loads alongside the rest of the page and stands on its own if that fails.
 */
function YourApplications({ result }) {
  const { data, error, reload } = result;
  const inProgress = (data ?? []).filter((application) => stageIndex(application.status) >= 0);
  const active = inProgress.slice(0, LATEST_APPLICATIONS);

  return (
    <section className={styles.tile} aria-labelledby="applications-title">
      <header className={styles.tileHead}>
        <h2 id="applications-title">Your applications</h2>
        {data && <span className={styles.count}>{inProgress.length} active</span>}
      </header>
      {error ? (
        <p className={styles.muted}>
          We couldn’t load your applications.{' '}
          <Button variant="ghost" size="sm" onClick={reload}>
            Try again
          </Button>
        </p>
      ) : !data ? (
        <Skeleton height="7rem" />
      ) : active.length === 0 ? (
        <p className={styles.muted}>
          Nothing in progress. <Link to="/jobs">Find a job to apply to</Link>
        </p>
      ) : (
        <ul className={styles.applications} role="list">
          {active.map((application) => (
            <li key={application.id} className={styles.application}>
              <Link to={`/seeker/applications/${application.id}`} className={styles.applicationTitle}>
                {application.job.title}
              </Link>
              <p className={styles.meta}>{application.job.company_name}</p>
              <ProgressSteps status={application.status} />
            </li>
          ))}
        </ul>
      )}
      <Link to="/seeker/applications" className={styles.more}>
        All applications <Icon name="arrowRight" size={16} />
      </Link>
    </section>
  );
}

/** Profile completeness as a ring, and the next thing to add. */
function ProfileTile({ checklist }) {
  const next = checklist.items.find((item) => !item.done);

  return (
    <section className={`${styles.tile} ${styles.profile}`} aria-labelledby="profile-title">
      <div>
        <h2 id="profile-title">Profile</h2>
        {next ? (
          <Link to={next.key === 'resume' ? '/seeker/resumes' : '/seeker/profile'} className={styles.next}>
            {next.label} <Icon name="arrowRight" size={16} />
          </Link>
        ) : (
          <p className={styles.muted}>Complete. Employers you apply to see it with your resume.</p>
        )}
      </div>
      <div
        className={styles.ring}
        style={{ '--percent': `${checklist.percent}%` }}
        role="progressbar"
        aria-label="Profile completeness"
        aria-valuenow={checklist.percent}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <span>{checklist.percent}%</span>
      </div>
    </section>
  );
}

function SavedTile() {
  const { count } = useSavedJobs();
  return (
    <Link to="/seeker/saved" className={`${styles.tile} ${styles.saved}`}>
      <Icon name="bookmark" />
      <span>
        <strong>Saved jobs</strong>
        {/* Unknown until the saved list has loaded: no number rather than a wrong one. */}
        {count !== null && <span className={styles.meta}>{count === 1 ? '1 job' : `${count} jobs`}</span>}
      </span>
      <Icon name="arrowRight" size={16} />
    </Link>
  );
}

function RecentUpdates({ updates }) {
  return (
    <section className={styles.tile} aria-labelledby="updates-title">
      <header className={styles.tileHead}>
        <h2 id="updates-title">Recent updates</h2>
      </header>
      {updates.length === 0 ? (
        <p className={styles.muted}>When an employer moves one of your applications forward, you’ll see it here.</p>
      ) : (
        <ul className={styles.updates} role="list">
          {updates.map((update) => (
            <li key={update.id}>
              <Link to={`/seeker/applications/${update.application_id}`} className={styles.update}>
                <span className={styles.updateText}>
                  <span className={styles.applicationTitle}>{update.job_title}</span>
                  <span className={styles.meta}>
                    {update.company_name} · {formatRelativeTime(update.created_at)}
                  </span>
                  {update.note && <span className={styles.note}>{update.note}</span>}
                </span>
                <ApplicationStatusBadge status={update.status} label={update.status_label} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function JobsForYou({ jobs }) {
  return (
    <section aria-labelledby="jobs-title" className={styles.section}>
      <header className={styles.sectionHead}>
        <h2 id="jobs-title">Jobs for you</h2>
        <Link to="/jobs" className={styles.more}>
          Search all jobs <Icon name="arrowRight" size={16} />
        </Link>
      </header>
      {jobs.length === 0 ? (
        <p className={styles.muted}>No new matches right now. Add skills to your profile to see jobs that fit them.</p>
      ) : (
        <ul className={styles.jobs} role="list">
          {jobs.map((job) => (
            <li key={job.id}>
              <JobCard
                job={job}
                extraTag={job.matched_skills?.length > 0 ? `Matches ${job.matched_skills.join(', ')}` : undefined}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** The job seeker's home (spec 6.3, sample 04). */
export function SeekerOverviewPage() {
  usePageTitle('Home');
  const { user } = useAuth();
  const navigate = useNavigate();
  const { data, error, reload } = useFetch((signal) => fetchSeekerOverview({ signal }), 'seeker-overview');
  // Started together with the overview, not after it.
  const applications = useFetch((signal) => fetchMyApplications({ signal }), 'my-applications');

  return (
    <div className={styles.page}>
      <h1 className={styles.greeting}>
        {greeting()}, {user.name.split(' ')[0]}
      </h1>
      <SearchBox onSearch={(search) => navigate(`/jobs?${new URLSearchParams(search)}`)} />

      {error && (
        <Alert tone="danger" title="We couldn’t load the rest of your home page">
          {error.message}{' '}
          <Button variant="ghost" size="sm" onClick={reload}>
            Try again
          </Button>
        </Alert>
      )}

      <div className={styles.grid}>
        <YourApplications result={applications} />
        <div className={styles.side}>
          {data ? <ProfileTile checklist={data.checklist} /> : !error && <Skeleton height="6.5rem" radius="var(--radius-md)" />}
          <SavedTile />
        </div>
      </div>

      {data ? (
        <>
          <RecentUpdates updates={data.recent_updates} />
          <JobsForYou jobs={data.jobs_for_you} />
        </>
      ) : (
        !error && <Skeleton height="10rem" radius="var(--radius-md)" />
      )}
    </div>
  );
}
