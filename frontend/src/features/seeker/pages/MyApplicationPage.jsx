import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { fetchMyApplication, withdrawApplication } from '@/api/seeker';
import { Alert, Button, ConfirmDialog, Icon, ProgressSteps, RetryButton, Skeleton, useToast } from '@/components';
import { ApplicationStatusBadge } from '@/components/Badge/ApplicationStatusBadge';
import { Timeline } from '@/components/Timeline/Timeline';
import { useFetch } from '@/hooks/useFetch';
import { usePageTitle } from '@/hooks/usePageTitle';
import styles from '../Seeker.module.scss';

const dateFormat = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });

export function MyApplicationPage() {
  const { applicationId } = useParams();
  const toast = useToast();
  const { data, error, reload } = useFetch((signal) => fetchMyApplication(applicationId, { signal }), applicationId);
  const [override, setOverride] = useState(null);
  const [confirming, setConfirming] = useState(false);
  const [isBusy, setIsBusy] = useState(false);

  const application = override?.id === Number(applicationId) ? override : data?.id === Number(applicationId) ? data : null;
  usePageTitle(application ? `Application: ${application.job.title}` : 'Application');

  async function withdraw() {
    setIsBusy(true);
    try {
      setOverride(await withdrawApplication(application.id));
      toast.success('Application withdrawn.');
      setConfirming(false);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setIsBusy(false);
    }
  }

  if (error) {
    return (
      <div className={styles.page}>
        <Alert tone="danger" title={error.status === 404 || error.status === 403 ? 'Application not found' : 'Something went wrong'}>
          {error.status === 404 || error.status === 403 ? 'This application doesn’t exist or isn’t yours.' : error.message}
        </Alert>
        {error.status !== 404 && error.status !== 403 && <RetryButton onRetry={reload} className={styles.retryButton} />}
        <Link to="/seeker/applications" className={styles.back}>
          ← All applications
        </Link>
      </div>
    );
  }

  if (!application) {
    return (
      <div className={styles.page} aria-busy="true">
        <Skeleton height="2.5rem" width="50%" />
        <Skeleton height="16rem" radius="12px" />
      </div>
    );
  }

  const { job } = application;
  const timeline = application.events.map((event) => ({
    id: event.id,
    title: event.status_label,
    date: event.created_at,
    detail: event.note,
  }));

  return (
    <div className={styles.page}>
      <Link to="/seeker/applications" className={styles.back}>
        ← All applications
      </Link>

      <header className={styles.detailHeader}>
        <div>
          <h1>{job.title}</h1>
          <p className={styles.meta}>
            {job.company_name} · Applied {dateFormat.format(new Date(application.applied_at))}
          </p>
        </div>
        <ApplicationStatusBadge status={application.status} label={application.status_label} />
      </header>

      {/* Rolespire took the listing down (moderation spec §5.3): warn, since these are often fee scams. */}
      {application.job_removed && (
        <Alert tone="danger" title="Rolespire removed this listing.">
          Never pay to apply for a job. If you paid anyone, contact your bank and report it at cybercrime.gov.in.
        </Alert>
      )}

      {/* Where it is on the four steps (nothing once it has ended: the badge says how). */}
      <div className={styles.progress}>
        <ProgressSteps status={application.status} />
      </div>

      <div className={styles.detailGrid}>
        <section className={styles.card} aria-labelledby="progress-title">
          <h2 id="progress-title">Progress</h2>
          <Timeline items={timeline} label="Application history" />
        </section>

        <aside className={styles.card} aria-label="What you sent">
          <h2>What you sent</h2>
          <p className={styles.fileLine}>
            <Icon name="file" size={18} /> {application.resume_original_name}
          </p>
          {application.cover_letter ? (
            <div className={styles.letter}>{application.cover_letter}</div>
          ) : (
            <p className={styles.muted}>No cover letter.</p>
          )}

          <div className={styles.cardActions}>
            {!application.job_removed && (
              <Button to={`/jobs/${job.slug}`} variant="secondary" size="sm">
                View job
              </Button>
            )}
            {application.can_withdraw && (
              <Button variant="ghost" size="sm" onClick={() => setConfirming(true)}>
                Withdraw application
              </Button>
            )}
          </div>
        </aside>
      </div>

      <ConfirmDialog
        open={confirming}
        title="Withdraw this application?"
        confirmLabel="Withdraw"
        tone="danger"
        isBusy={isBusy}
        onConfirm={withdraw}
        onCancel={() => setConfirming(false)}
      >
        {job.company_name} will see that you withdrew. You can’t apply to this job again afterwards.
      </ConfirmDialog>
    </div>
  );
}
