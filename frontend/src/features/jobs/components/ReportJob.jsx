import { Suspense, useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { lazyComponent } from '@/app/lazyRoute';
import { OptionalBoundary } from '@/app/OptionalBoundary';
import { Icon } from '@/components';
import { useAuth } from '@/features/auth/AuthProvider';
import styles from './ReportJob.module.scss';

// The dialog loads when someone opens it; if it can't, the link stays and nothing breaks.
const ReportJobDialog = lazyComponent(() => import('./ReportJobDialog'), 'ReportJobDialog', { optional: true });

/**
 * "Report this job" at the end of a job's details (moderation spec §5.1): a quiet
 * link, out of Apply's way. Visitors sign in first; after reporting it reads
 * "Reported". Not shown to the job's own employer, or on a job that has closed.
 *
 * @param {{ job: { slug: string, is_open: boolean }, viewerReported?: boolean, viewerIsOwner?: boolean }} props
 */
export function ReportJob({ job, viewerReported = false, viewerIsOwner = false }) {
  const { status, user } = useAuth();
  const location = useLocation();
  const [reported, setReported] = useState(viewerReported);
  const [open, setOpen] = useState(false);
  const [justReported, setJustReported] = useState(false);
  const doneRef = useRef(null);

  // The link that had focus is gone once reported: put focus on what replaced it.
  useEffect(() => {
    if (justReported) doneRef.current?.focus();
  }, [justReported]);

  if (status === 'loading' || viewerIsOwner || !job.is_open) return null;

  let control;
  if (reported) {
    control = (
      <span ref={doneRef} tabIndex={-1} className={styles.done}>
        Reported
      </span>
    );
  } else if (!user) {
    control = (
      <Link to={`/login?next=${encodeURIComponent(location.pathname + location.search)}`} className={styles.link}>
        Report this job
      </Link>
    );
  } else {
    control = (
      <button type="button" className={styles.link} aria-haspopup="dialog" onClick={() => setOpen(true)}>
        Report this job
      </button>
    );
  }

  return (
    <div className={styles.row}>
      <Icon name="flag" size={16} />
      {control}
      {open && (
        <OptionalBoundary>
          <Suspense fallback={null}>
            <ReportJobDialog
              job={job}
              onClose={() => setOpen(false)}
              onReported={() => {
                setReported(true);
                setJustReported(true);
                setOpen(false);
              }}
            />
          </Suspense>
        </OptionalBoundary>
      )}
    </div>
  );
}
