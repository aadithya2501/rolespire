import { Link } from 'react-router';
import { fetchJob } from '@/api/jobs';
import { Alert, Icon, Skeleton, RetryButton } from '@/components';
import { useFetch } from '@/hooks/useFetch';
import { JobDetails } from './JobDetails';
import styles from './JobPreviewPane.module.scss';

/**
 * The selected job beside the search results (desktop, `?job=<slug>`).
 * A job that has gone (404) says so; the list beside it is unaffected.
 *
 * @param {{ slug: string|null, onClose: () => void, ref?: React.Ref<HTMLElement> }} props
 */
export function JobPreviewPane({ slug, onClose, ref }) {
  if (!slug) {
    return (
      <div ref={ref} className={`${styles.pane} ${styles.hint}`}>
        <Icon name="briefcase" size={28} />
        <p>Choose a job to see the details here.</p>
      </div>
    );
  }

  return <SelectedJob key={slug} slug={slug} onClose={onClose} paneRef={ref} />;
}

function SelectedJob({ slug, onClose, paneRef }) {
  const { data, error, reload } = useFetch((signal) => fetchJob(slug, { signal }), slug);
  const job = data?.data?.slug === slug ? data.data : null;

  return (
    <section ref={paneRef} className={styles.pane} aria-label="Selected job">
      <div className={styles.bar}>
        <Link to={`/jobs/${slug}`} className={styles.open}>
          Open the job page <Icon name="arrowRight" size={16} />
        </Link>
        <button type="button" className={styles.close} onClick={onClose} aria-label="Close the job">
          <Icon name="x" />
        </button>
      </div>

      {error ? (
        error.status === 404 ? (
          <div className={styles.gone}>
            <p className={styles.goneTitle}>This job is no longer listed</p>
            <p>It may have closed or been removed by the employer.</p>
          </div>
        ) : (
          <Alert tone="danger" title="We couldn’t load this job">
            {error.message} <RetryButton onRetry={reload} />
          </Alert>
        )
      ) : job ? (
        <JobDetails
          job={job}
          viewerApplication={data.viewer_application ?? null}
          viewerReported={Boolean(data.viewer_reported)}
          viewerIsOwner={Boolean(data.viewer_is_owner)}
          variant="pane"
        />
      ) : (
        <div className={styles.loading} aria-busy="true">
          <Skeleton height="1.25rem" width="40%" />
          <Skeleton height="2rem" width="80%" />
          <Skeleton height="2.25rem" width="50%" />
          <Skeleton height="12rem" radius="var(--radius-md)" />
        </div>
      )}
    </section>
  );
}
