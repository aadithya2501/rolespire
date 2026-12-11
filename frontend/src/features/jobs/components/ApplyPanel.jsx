import { Suspense, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { lazyComponent } from '@/app/lazyRoute';
import { Alert, Button, Sheet } from '@/components';
import { ApplicationStatusBadge } from '@/components/Badge/ApplicationStatusBadge';
import { useAuth } from '@/features/auth/AuthProvider';
import { ROLES } from '@/features/auth/roles';
import styles from './ApplyPanel.module.scss';

const ApplyForm = lazyComponent(() => import('./ApplyForm'), 'ApplyForm');
const dateFormat = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

/**
 * Apply area on the job page. What it shows depends on who is looking:
 * visitors are asked to sign in, employers see nothing to do, job seekers
 * apply (or see where their application stands). `compact` is the phone's
 * bottom bar: the one action, without the notes.
 *
 * @param {{ job: object, viewerApplication: object|null, compact?: boolean }} props
 */
export function ApplyPanel({ job, viewerApplication, compact = false }) {
  const { status, user } = useAuth();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [applied, setApplied] = useState(null);
  const application = applied ?? viewerApplication;

  if (!job.is_open && !application) {
    if (compact) return <p className={styles.barNote}>This job is no longer accepting applications.</p>;
    return <Alert tone="warning">This job is no longer accepting applications.</Alert>;
  }

  if (application) {
    if (compact) {
      // Where it stands, and the way to it, in one tap.
      return (
        <div className={styles.barApplied}>
          <ApplicationStatusBadge status={application.status} label={application.status_label} />
          <Button to={`/seeker/applications/${application.id}`} variant="secondary" size="sm">
            View your application
          </Button>
        </div>
      );
    }
    return (
      <div className={styles.panel}>
        <div className={styles.appliedRow}>
          <ApplicationStatusBadge status={application.status} label={application.status_label} />
          <span className={styles.muted}>Applied {dateFormat.format(new Date(application.applied_at))}</span>
        </div>
        <Button to={`/seeker/applications/${application.id}`} variant="secondary" block>
          View your application
        </Button>
      </div>
    );
  }

  if (status !== 'authenticated') {
    // Back to exactly here after signing in: the search and the open job included.
    const next = encodeURIComponent(location.pathname + location.search);
    if (compact) {
      return (
        <Button to={`/login?next=${next}`} block isLoading={status === 'loading'}>
          Sign in to apply
        </Button>
      );
    }
    return (
      <div className={styles.panel}>
        <Button to={`/login?next=${next}`} block isLoading={status === 'loading'}>
          Sign in to apply
        </Button>
        <p className={styles.note}>
          New here? <Link to={`/register?next=${next}`}>Create a free account</Link>
        </p>
      </div>
    );
  }

  if (user.role !== ROLES.SEEKER) {
    return <p className={compact ? styles.barNote : styles.note}>Applications are open to job seeker accounts.</p>;
  }

  if (!user.email_verified) {
    // Short in the phone bar (beside Save and Share); the banner above says where the link went.
    if (compact) return <p className={styles.barNote}>Confirm your email to apply.</p>;
    return (
      <p className={styles.note}>
        Confirm your email to apply. We sent a link to {user.email}; the banner at the top of the page can send it
        again.
      </p>
    );
  }

  return (
    <div className={styles.panel}>
      <Button block onClick={() => setOpen(true)} onPointerEnter={ApplyForm.preload} onFocus={ApplyForm.preload}>
        Apply in 1 minute
      </Button>
      {!compact && <p className={styles.note}>Your saved resume is ready to send.</p>}

      <Sheet open={open} title={`Apply to ${job.company.name}`} onClose={() => setOpen(false)}>
        {open && (
          <>
            <p className={styles.sheetJob}>{job.title}</p>
            <Suspense fallback={<p className={styles.muted}>Loading your resumes…</p>}>
              <ApplyForm
                job={job}
                onCancel={() => setOpen(false)}
                onApplied={(result) => {
                  setApplied({
                    id: result.id,
                    status: result.status,
                    status_label: result.status_label,
                    applied_at: result.applied_at,
                  });
                  setOpen(false);
                }}
              />
            </Suspense>
          </>
        )}
      </Sheet>
    </div>
  );
}
