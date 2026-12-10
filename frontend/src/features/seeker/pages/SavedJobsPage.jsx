import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { fetchSavedJobs } from '@/api/seeker';
import { Alert, Badge, Button, PayLine, Skeleton, useToast } from '@/components';
import { ApplicationStatusBadge } from '@/components/Badge/ApplicationStatusBadge';
import { useSavedJobs } from '@/features/jobs/SavedJobsProvider';
import { useFetch } from '@/hooks/useFetch';
import { usePageTitle } from '@/hooks/usePageTitle';
import { formatDateline, formatRelativeTime } from '@/lib/format';
import { jobPlace } from '@/lib/locations';
import styles from '../Seeker.module.scss';

function SavedRow({ item, onRemove, buttonRef }) {
  const { job, application } = item;

  return (
    <li className={styles.row}>
      <div className={styles.main}>
        {/* Pay first, as on the cards (a job that has gone shows no pay). */}
        {item.is_available && <PayLine job={job} className={styles.pay} />}
        {item.is_available ? (
          <Link to={`/jobs/${job.slug}`} className={styles.title}>
            {job.title}
          </Link>
        ) : (
          <p className={styles.title}>{job.title}</p>
        )}
        <p className={styles.meta}>
          {[job.company.name, item.is_available && jobPlace(job), `Saved ${formatRelativeTime(item.saved_at)}`].filter(Boolean).join(' · ')}
        </p>
      </div>

      <div className={styles.status}>
        {application ? (
          <Link to={`/seeker/applications/${application.id}`} className={styles.badgeLink}>
            <ApplicationStatusBadge status={application.status} label={`Applied · ${application.status_label}`} />
          </Link>
        ) : !item.is_available ? (
          <Badge tone="neutral">No longer available</Badge>
        ) : !job.is_open ? (
          <Badge tone="warning">No longer accepting applications</Badge>
        ) : (
          <span className={styles.when}>{formatDateline(job)}</span>
        )}
      </div>

      <Button ref={buttonRef} variant="ghost" size="sm" onClick={() => onRemove(job)} aria-label={`Remove ${job.title} from saved jobs`}>
        Remove
      </Button>
    </li>
  );
}

export function SavedJobsPage() {
  usePageTitle('Saved jobs');
  const { data, error, reload } = useFetch((signal) => fetchSavedJobs({ signal }), 'saved-jobs');
  const { unsave } = useSavedJobs();
  const toast = useToast();
  const [removed, setRemoved] = useState(() => new Set());
  const removeButtons = useRef(new Map()); // job id → Remove button
  const headingRef = useRef(null);
  const [focusAfterRemove, setFocusAfterRemove] = useState(null); // job id, or 'heading'

  // The focused row disappears on removal: keep keyboard users in the list.
  useEffect(() => {
    if (focusAfterRemove === null) return;
    (focusAfterRemove === 'heading' ? headingRef.current : removeButtons.current.get(focusAfterRemove))?.focus();
  }, [focusAfterRemove]);

  async function remove(job) {
    const visible = (data?.data ?? []).filter((item) => !removed.has(item.job.id));
    const index = visible.findIndex((item) => item.job.id === job.id);
    const next = visible[index + 1] ?? visible[index - 1];

    if (!(await unsave(job.id))) return;
    setRemoved((current) => new Set(current).add(job.id));
    setFocusAfterRemove(next ? next.job.id : 'heading');
    toast.success(`Removed ${job.title} from saved jobs.`);
  }

  if (error) {
    return (
      <Alert tone="danger" title="We couldn’t load your saved jobs">
        {error.message}{' '}
        <button type="button" className={styles.retry} onClick={reload}>
          Try again
        </button>
      </Alert>
    );
  }

  const items = (data?.data ?? []).filter((item) => !removed.has(item.job.id));

  return (
    <section className={styles.page}>
      <header className={styles.pageHeader}>
        <h1 ref={headingRef} tabIndex={-1}>
          Saved jobs
        </h1>
        <p className={styles.muted}>Jobs you bookmarked, newest first. Only you can see this list.</p>
      </header>

      {!data ? (
        <Skeleton height="12rem" radius="12px" />
      ) : items.length === 0 ? (
        <div className={styles.empty}>
          <p>Save jobs you like with the bookmark button, and come back to them here when you’re ready to apply.</p>
          <Button to="/jobs" iconEnd="arrowRight">
            Browse jobs
          </Button>
        </div>
      ) : (
        <ul className={styles.list} role="list">
          {items.map((item) => (
            <SavedRow
              key={item.job.id}
              item={item}
              onRemove={remove}
              buttonRef={(element) => {
                if (element) removeButtons.current.set(item.job.id, element);
                else removeButtons.current.delete(item.job.id);
              }}
            />
          ))}
        </ul>
      )}
    </section>
  );
}
