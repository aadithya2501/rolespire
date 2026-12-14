import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router';
import { fetchJobReview, moderateAccount, moderateJob } from '@/api/admin';
import { Alert, Badge, Button, Icon, PayLine, RetryButton, Skeleton, useToast } from '@/components';
import { useFetch } from '@/hooks/useFetch';
import { usePageTitle } from '@/hooks/usePageTitle';
import { formatRelativeTime } from '@/lib/format';
import { sanitizeHtml } from '@/lib/sanitizeHtml';
import { ModerationBadge } from '../components/ModerationBadge';
import { ModerationDialog } from '../components/ModerationDialog';
import { History } from '../components/History';
import styles from '../Admin.module.scss';

const plural = (count, one, many) => `${count} ${count === 1 ? one : many}`;

/** What each decision says before it is confirmed (moderation spec §5.2). */
function decisionCopy(decision, job, employer) {
  const applicants = plural(job.applications_count ?? 0, 'applicant', 'applicants');
  switch (decision) {
    case 'dismiss':
      return {
        title: 'Dismiss these reports?',
        description:
          job.moderation === 'held'
            ? 'The reports are closed and the listing goes live again.'
            : 'The reports are closed. The listing stays live.',
        confirmLabel: 'Dismiss reports',
      };
    case 'remove':
      return {
        title: 'Remove this listing?',
        description: `It disappears for job seekers and can’t be republished.${job.applications_count ? ` Its ${applicants} see a warning.` : ''} The employer is emailed this reason.`,
        confirmLabel: 'Remove listing',
        tone: 'danger',
      };
    case 'restore':
      return {
        title: 'Restore this listing?',
        description: 'Job seekers can see it again if its employer still has it published. Any open reports are closed.',
        confirmLabel: 'Restore listing',
      };
    case 'suspend':
      return {
        title: `Suspend ${employer.name}?`,
        description: 'They are signed out and can’t sign in, every listing of their company is hidden, and they are emailed this reason.',
        confirmLabel: 'Suspend',
        tone: 'danger',
      };
    case 'unsuspend':
      return {
        title: `Restore ${employer.name}?`,
        description: 'They can sign in again and their listings come back as they were (removed ones stay removed).',
        confirmLabel: 'Restore account',
      };
    default:
      return null;
  }
}

/** One reported job: the listing, who posted it, the reports and the history, with the decisions. */
export function JobReviewPage() {
  const { jobId } = useParams();
  const toast = useToast();
  const { data, error, reload } = useFetch((signal) => fetchJobReview(jobId, { signal }), jobId);
  const [review, setReview] = useState(null);
  const [decision, setDecision] = useState(null);
  const [decided, setDecided] = useState(0);
  const headingRef = useRef(null);
  const current = review?.job.id === Number(jobId) ? review : data;
  const job = current?.job;
  const employer = current?.employer;

  usePageTitle(job ? `Review: ${job.title}` : 'Review');

  // The server sanitised it; cleaning it again here means one bug can't become script injection.
  const rawDescription = job?.description ?? '';
  const description = useMemo(() => (rawDescription ? sanitizeHtml(rawDescription) : ''), [rawDescription]);

  // A decision can remove the button that opened it (Remove listing after a removal):
  // then focus goes to the page heading rather than the top of the page.
  useEffect(() => {
    if (decided && (!document.activeElement || document.activeElement === document.body)) headingRef.current?.focus();
  }, [decided]);

  if (error) {
    return (
      <Alert tone="danger" title={error.status === 404 ? 'Job not found' : 'We couldn’t load this job'}>
        {error.message} {error.status !== 404 && <RetryButton onRetry={reload} />}
      </Alert>
    );
  }
  if (!job) {
    return (
      <div aria-busy="true" className={styles.stack}>
        <Skeleton height="2.5rem" width="60%" />
        <Skeleton height="16rem" />
      </div>
    );
  }

  const openReports = current.reports.filter((report) => report.status === 'open');
  const copy = decision ? decisionCopy(decision, job, employer) : null;

  async function decide(reason) {
    if (decision === 'suspend' || decision === 'unsuspend') {
      await moderateAccount(employer.id, decision === 'suspend' ? 'suspend' : 'restore', reason);
      // Suspending also settles this job's reports, so show the job as the server now has it.
      setReview(await fetchJobReview(job.id));
      toast.success(decision === 'suspend' ? `${employer.name} is suspended.` : `${employer.name} is restored.`);
      setDecision(null);
      setDecided((count) => count + 1);
      return;
    }
    const updated = await moderateJob(job.id, decision, reason);
    setReview(updated);
    toast.success({ dismiss: 'Reports dismissed.', remove: 'Listing removed.', restore: 'Listing restored.' }[decision]);
    setDecision(null);
    setDecided((count) => count + 1);
  }

  return (
    <div className={styles.page}>
      <Link to="/admin" className={styles.back}>
        <Icon name="arrowRight" size={16} /> Reports
      </Link>
      <header>
        <h1 ref={headingRef} tabIndex={-1}>
          {job.title}
        </h1>
        <p className={styles.sub}>
          {[job.company?.name, job.work_mode_label].filter(Boolean).join(' · ')}{' '}
          <ModerationBadge moderation={job.moderation} long />{' '}
          {job.status !== 'published' && <Badge>{job.status_label}</Badge>}
        </p>
      </header>

      {job.moderation === 'removed' && job.moderation_reason && (
        <Alert tone="danger" title="Why it was removed">
          “{job.moderation_reason}”
        </Alert>
      )}

      <div className={styles.review}>
        <div className={styles.stack}>
          <section className={styles.card} aria-labelledby="listing-title">
            <h2 id="listing-title">The listing</h2>
            <PayLine job={job} size="lg" />
            {description ? (
              <div className={styles.prose} dangerouslySetInnerHTML={{ __html: description }} />
            ) : (
              <p className={styles.muted}>No description.</p>
            )}
          </section>

          <section className={styles.card} aria-labelledby="reports-title">
            <h2 id="reports-title">{plural(openReports.length, 'open report', 'open reports')}</h2>
            {current.reports.length === 0 ? (
              <p className={styles.muted}>No reports.</p>
            ) : (
              <ul role="list" className={styles.reports}>
                {current.reports.map((report) => (
                  <li key={report.id}>
                    <strong>{report.label}</strong>
                    {report.note && <span>“{report.note}”</span>}
                    <span className={styles.muted}>
                      {report.note ? '' : 'No note · '}
                      {formatRelativeTime(report.created_at)}
                      {report.status !== 'open' && ` · ${report.status === 'dismissed' ? 'Dismissed' : 'Acted on'}`}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className={styles.card} aria-labelledby="history-title">
            <h2 id="history-title">History</h2>
            <History entries={current.history} />
          </section>
        </div>

        <div className={styles.stack}>
          {employer && (
            <section className={styles.card} aria-labelledby="employer-title">
              <h2 id="employer-title">Posted by</h2>
              <p className={styles.rowTitle}>{employer.name}</p>
              <p className={styles.muted}>
                {employer.company.name} · joined {formatRelativeTime(employer.joined_at)} ·{' '}
                {employer.email_confirmed ? 'email confirmed' : 'email not confirmed'}
              </p>
              <p className={styles.muted}>{employer.email}</p>
              {employer.suspended && <Badge tone="danger">Suspended</Badge>}
              {employer.other_listings.length > 0 && (
                <p className={styles.muted}>
                  {plural(employer.other_listings.length, 'other listing', 'other listings')}:{' '}
                  {employer.other_listings
                    .map((other) => `${other.title} (${other.moderation ? other.moderation : other.status})`)
                    .join(', ')}
                </p>
              )}
            </section>
          )}

          <section className={`${styles.card} ${styles.actions}`} aria-label="Decisions">
            {job.moderation !== 'removed' && (openReports.length > 0 || job.moderation === 'held') && (
              <Button variant="secondary" block onClick={() => setDecision('dismiss')}>
                Dismiss reports
              </Button>
            )}
            {job.moderation !== 'removed' && (
              <Button variant="danger" block onClick={() => setDecision('remove')}>
                Remove listing
              </Button>
            )}
            {job.moderation && (
              <Button variant="secondary" block onClick={() => setDecision('restore')}>
                Restore listing
              </Button>
            )}
            {employer &&
              (employer.suspended ? (
                <Button variant="secondary" block onClick={() => setDecision('unsuspend')}>
                  Restore employer
                </Button>
              ) : (
                <Button variant="secondary" block className={styles.dangerOutline} onClick={() => setDecision('suspend')}>
                  Suspend employer
                </Button>
              ))}
            {job.moderation === 'held' && <p className={styles.muted}>Dismissing puts a held job back up.</p>}
          </section>
        </div>
      </div>

      <ModerationDialog
        key={decision ?? 'none'}
        open={Boolean(copy)}
        title={copy?.title ?? ''}
        description={copy?.description}
        confirmLabel={copy?.confirmLabel ?? ''}
        tone={copy?.tone}
        onConfirm={decide}
        onCancel={() => setDecision(null)}
      />
    </div>
  );
}
