import { Link, useParams } from 'react-router';
import { fetchJob } from '@/api/jobs';
import { Button, Icon, RetryButton, Skeleton } from '@/components';
import { useFetch } from '@/hooks/useFetch';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { usePageTitle } from '@/hooks/usePageTitle';
import { JobActionsBar } from '../components/JobActionsBar';
import { JobCard } from '../components/JobCard';
import { JobDetails } from '../components/JobDetails';
import styles from './JobDetailPage.module.scss';

/**
 * One job (spec 6.2, sample 02). On phones and tablets Save and Apply sit in
 * a bar at the bottom (the route hides the shell's tabs for it); on desktop
 * they sit under the pay.
 */
export function JobDetailPage() {
  const { slug } = useParams();
  const isDesktop = useMediaQuery('(min-width: 64rem)');
  const { data, error, reload } = useFetch((signal) => fetchJob(slug, { signal }), slug);
  // useFetch keeps the previous result while the next slug loads; showing it
  // under the new URL would display the wrong job, so treat it as loading.
  const isCurrent = data?.data?.slug === slug;
  const job = isCurrent ? data.data : null;
  const related = isCurrent ? (data.more_from_company ?? []) : [];
  const viewerApplication = isCurrent ? (data.viewer_application ?? null) : null;
  const viewerReported = isCurrent && Boolean(data.viewer_reported);
  const viewerIsOwner = isCurrent && Boolean(data.viewer_is_owner);

  usePageTitle(job ? `${job.title} at ${job.company.name}` : error?.status === 404 ? 'Job not found' : 'Job');

  if (error) {
    return (
      <div className={`container ${styles.message}`}>
        <h1>{error.status === 404 ? 'Job not found' : 'Something went wrong'}</h1>
        <p>{error.status === 404 ? 'This job does not exist or is no longer listed.' : error.message}</p>
        <div className={styles.actions}>
          {error.status !== 404 && <RetryButton onRetry={reload} />}
          <Button to="/jobs" iconEnd="arrowRight">
            Browse jobs
          </Button>
        </div>
      </div>
    );
  }

  if (!job) {
    return (
      <div className={`container ${styles.page}`} aria-busy="true">
        <Skeleton height="1.25rem" width="30%" />
        <Skeleton height="2.5rem" width="70%" />
        <Skeleton height="2.25rem" width="45%" />
        <Skeleton height="18rem" radius="var(--radius-md)" />
      </div>
    );
  }

  return (
    <div className={`container ${styles.page}`}>
      <Link to="/jobs" className={styles.back}>
        <Icon name="arrowRight" size={16} /> All jobs
      </Link>

      <JobDetails
        job={job}
        viewerApplication={viewerApplication}
        viewerReported={viewerReported}
        viewerIsOwner={viewerIsOwner}
        variant="page"
        showActions={isDesktop}
      />

      {related.length > 0 && (
        <section aria-labelledby="related-title" className={styles.related}>
          <h2 id="related-title">More from {job.company.name}</h2>
          <ul role="list">
            {related.map((item) => (
              <li key={item.id}>
                <JobCard job={item} />
              </li>
            ))}
          </ul>
        </section>
      )}

      {!isDesktop && <JobActionsBar job={job} viewerApplication={viewerApplication} />}
    </div>
  );
}
