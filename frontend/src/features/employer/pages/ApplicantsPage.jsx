import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { applicantResumeUrl, changeApplicantStatus, fetchApplicants } from '@/api/employer';
import { Alert, Button, Icon, Pagination, SelectField, Skeleton, Tabs, useToast, RetryButton } from '@/components';
import { ApplicationStatusBadge } from '@/components/Badge/ApplicationStatusBadge';
import { useDownload } from '@/hooks/useDownload';
import { useFetch } from '@/hooks/useFetch';
import { usePageTitle } from '@/hooks/usePageTitle';
import { useReferenceData } from '@/hooks/useReferenceData';
import { formatRelativeTime } from '@/lib/format';
import styles from '@/features/seeker/Seeker.module.scss';
import { ApplicantBoard, ViewToggle } from '../components/ApplicantBoard';

const VIEW_KEY = 'rolespire.applicants.view';

/** The remembered view (Board unless List was chosen); storage may be off. */
function readView() {
  try {
    return localStorage.getItem(VIEW_KEY) === 'list' ? 'list' : 'board';
  } catch {
    return 'board';
  }
}

function saveView(view) {
  try {
    localStorage.setItem(VIEW_KEY, view);
  } catch {
    // Private browsing or storage turned off: the choice lasts this visit only.
  }
}

/** One applicant with an inline stage change. `showJob` adds the job title (lists across jobs). */
export function ApplicantRow({ application, statusOptions, onChanged, showJob = false }) {
  const toast = useToast();
  const { download, isDownloading } = useDownload();
  const [isBusy, setIsBusy] = useState(false);
  // Choosing a stage only drafts it. Committing on every change would record a
  // timeline entry (and later an email) for each stage a keyboard user arrows past.
  const [draft, setDraft] = useState(application.status);
  const draftLabel = statusOptions.find((option) => option.value === draft)?.label ?? draft;

  async function change(status) {
    setIsBusy(true);
    try {
      const updated = await changeApplicantStatus(application.id, status);
      toast.success(`${application.applicant.name}: ${updated.status_label}`);
      onChanged();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setIsBusy(false);
    }
  }

  return (
    <li className={styles.row}>
      <div className={styles.main}>
        <Link to={`/employer/applicants/${application.id}`} className={styles.title}>
          {application.applicant.name}
        </Link>
        <p className={styles.meta}>
          {showJob && application.job ? `${application.job.title} · ` : ''}
          {application.applicant.email && `${application.applicant.email} · `}
          Applied {formatRelativeTime(application.applied_at)}
          {application.has_cover_letter && ' · Cover letter'}
        </p>
      </div>

      {application.resume_original_name ? (
        <button
          type="button"
          className={styles.resumeLink}
          title={application.resume_original_name}
          aria-label={`Download resume of ${application.applicant.name}`}
          disabled={isDownloading}
          onClick={() => download(applicantResumeUrl(application.id), application.resume_original_name)}
        >
          <Icon name="download" size={16} /> Resume
        </button>
      ) : (
        // A deleted applicant's resume copy is gone; keep the column.
        <span className={styles.resumeLink} aria-hidden="true" />
      )}

      <div className={styles.status}>
        {application.can_change_status ? (
          <div className={styles.stageRow}>
            <SelectField
              label={`Stage for ${application.applicant.name}`}
              hideLabel
              options={statusOptions}
              value={draft}
              disabled={isBusy}
              onChange={(event) => setDraft(event.target.value)}
            />
            {draft !== application.status && (
              <Button size="sm" isLoading={isBusy} onClick={() => change(draft)} aria-label={`Move ${application.applicant.name} to ${draftLabel}`}>
                Move
              </Button>
            )}
          </div>
        ) : (
          <ApplicationStatusBadge status={application.status} label={application.status_label} />
        )}
      </div>
    </li>
  );
}

export function ApplicantsPage() {
  const { jobId } = useParams();
  const [params, setParams] = useSearchParams();
  const status = params.get('status') ?? 'all';
  const page = Number(params.get('page')) || 1;
  const { data: reference } = useReferenceData();
  const [view, setView] = useState(readView);
  // The board loads the whole job at once (up to 100); the list pages through it.
  const { data, error, isLoading, reload } = useFetch(
    (signal) =>
      view === 'board'
        ? fetchApplicants(jobId, { perPage: 100 }, { signal })
        : fetchApplicants(jobId, { status: status === 'all' ? undefined : status, page: page > 1 ? page : undefined }, { signal }),
    view === 'board' ? `${jobId}:board` : `${jobId}:${status}:${page}`,
  );

  function chooseView(next) {
    saveView(next);
    setView(next);
  }
  const job = data?.meta.job;
  usePageTitle(job ? `Applicants: ${job.title}` : 'Applicants');

  if (error) {
    return (
      <Alert tone="danger" title={error.status === 404 || error.status === 403 ? 'Job not found' : 'We couldn’t load applicants'}>
        {error.message} {error.status !== 404 && error.status !== 403 && <RetryButton onRetry={reload} />}
      </Alert>
    );
  }

  if (!data) {
    return (
      <div className={styles.page} aria-busy="true">
        <Skeleton height="2.5rem" width="50%" />
        <Skeleton height="12rem" radius="12px" />
      </div>
    );
  }

  const counts = data.meta.counts;
  // Tabs: everything, then each stage that has someone in it (or is selected).
  const tabs = [
    { value: 'all', label: 'All', count: counts.all },
    ...data.meta.statuses
      .filter((option) => counts[option.value] > 0 || option.value === status)
      .map((option) => ({ value: option.value, label: option.label, count: counts[option.value] })),
  ];
  const statusOptions = reference?.application_statuses ?? data.meta.statuses.filter((option) => option.value !== 'withdrawn');

  return (
    <section className={styles.page}>
      <Link to="/employer/jobs" className={styles.back}>
        ← Jobs
      </Link>

      <header className={styles.pageHeader}>
        <h1>{job.title}</h1>
        <p className={styles.muted}>
          {counts.all === 1 ? '1 applicant' : `${counts.all} applicants`} ·{' '}
          <Link to={`/employer/jobs/${job.id}/edit`}>Edit job</Link>
        </p>
        {counts.all > 0 && <ViewToggle value={view} onChange={chooseView} />}
        {view === 'list' && counts.all > 0 && (
          <Tabs
            items={tabs}
            value={status}
            label="Filter by stage"
            onChange={(value) => setParams(value === 'all' ? {} : { status: value }, { replace: true })}
          />
        )}
      </header>

      {view === 'board' && counts.all > 0 ? (
        // Mounted once the whole job has loaded, so it starts from the full list.
        isLoading ? (
          <Skeleton height="18rem" radius="var(--radius-md)" />
        ) : (
          <ApplicantBoard
            key={jobId}
            applications={data.data}
            statuses={data.meta.statuses}
            total={data.meta.total ?? data.data.length}
            counts={data.meta.counts}
          />
        )
      ) : data.data.length === 0 ? (
        <div className={styles.empty}>
          <p>{counts.all === 0 ? 'No applications yet. They will appear here as soon as someone applies.' : 'No one at this stage.'}</p>
        </div>
      ) : (
        <ul className={styles.list} role="list" aria-busy={isLoading || undefined}>
          {data.data.map((application) => (
            <ApplicantRow key={`${application.id}:${application.status}`} application={application} statusOptions={statusOptions} onChanged={reload} />
          ))}
        </ul>
      )}

      {view === 'list' && data.meta.last_page > 1 && (
        <Pagination
          page={page}
          lastPage={data.meta.last_page}
          label="Applicant pages"
          onChange={(next) => setParams(status === 'all' ? { page: String(next) } : { status, page: String(next) })}
        />
      )}
    </section>
  );
}
