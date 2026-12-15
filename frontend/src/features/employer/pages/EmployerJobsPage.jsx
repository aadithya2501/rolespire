import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { changeJobStatus, deleteJob, fetchEmployerJobs } from '@/api/employer';
import {
  Alert,
  Badge,
  Button,
  ConfirmDialog,
  DropdownMenu,
  Icon,
  SelectField,
  Skeleton,
  Tabs,
  TextField,
  useToast,
  RetryButton,
} from '@/components';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { useFetch } from '@/hooks/useFetch';
import { formatRelativeTime, formatSalaryRange } from '@/lib/format';
import { formatLocation } from '@/lib/locations';
import { JobStatusBadge } from '../components/JobStatusBadge';
import { ShareButton } from '@/features/jobs/components/ShareButton';
import { useReferenceData } from '@/hooks/useReferenceData';
import { EXPIRY_OPTIONS } from '../jobOptions';
import { useEmployer } from '../EmployerContext';
import styles from './EmployerJobsPage.module.scss';
import { usePageTitle } from '@/hooks/usePageTitle';

const TABS = [
  { value: 'all', label: 'All' },
  { value: 'published', label: 'Published' },
  { value: 'draft', label: 'Drafts' },
  { value: 'closed', label: 'Closed' },
  { value: 'archived', label: 'Archived' },
];

const EMPTY_MESSAGES = {
  all: 'No jobs yet. Post your first one to start receiving applications.',
  published: 'Nothing is live right now.',
  draft: 'No drafts. Unfinished listings you save will appear here.',
  closed: 'No closed jobs.',
  archived: 'Nothing archived.',
};

/** Row actions available for a job, derived from the transitions the API allows. */
function actionsFor(job, open) {
  const can = (status) => job.allowed_transitions.includes(status);
  // Held or removed by Rolespire: no editing; the API allows only what is left (archive, once removed).
  const items = job.moderation ? [] : [{ label: 'Edit', icon: 'edit', to: `/employer/jobs/${job.id}/edit` }];

  if (can('published')) {
    items.push({ label: job.status === 'closed' ? 'Reopen' : 'Publish', icon: 'send', onSelect: () => open('publish', job) });
  }
  if (can('closed')) items.push({ label: 'Close', icon: 'pause', onSelect: () => open('close', job) });
  if (job.status === 'archived' && can('draft')) {
    items.push({ label: 'Restore to drafts', icon: 'restore', onSelect: () => open('restore', job) });
  }
  if (can('archived')) items.push({ label: 'Archive', icon: 'archive', onSelect: () => open('archive', job) });
  if (job.can_delete) items.push({ label: 'Delete', icon: 'trash', tone: 'danger', onSelect: () => open('delete', job) });

  return items;
}

function expiryText(job) {
  // A held or removed listing isn't live, so its closing date means nothing to the employer.
  if (job.status !== 'published' || !job.expires_at || job.moderation) return null;
  return `Closes ${formatRelativeTime(job.expires_at)}`;
}

/** The public job, as sharing needs it (spec 6.7): pay only if the employer shows it. */
function publicShape(job, companyName, workModeLabels) {
  const showsPay = job.salary_visible && (job.salary_min !== null || job.salary_max !== null);
  return {
    slug: job.slug,
    title: job.title,
    company: { name: companyName },
    salary: showsPay ? { min: job.salary_min, max: job.salary_max, currency: job.salary_currency, period: job.salary_period } : null,
    location_city: job.location_city,
    work_mode_label: workModeLabels[job.work_mode] ?? null,
  };
}

function JobRow({ job, onAction, employmentLabels, workModeLabels, companyName, supportEmail }) {
  const salary = formatSalaryRange({
    min: job.salary_min,
    max: job.salary_max,
    currency: job.salary_currency,
    period: job.salary_period,
  });
  const location = job.work_mode === 'remote' ? 'Remote' : formatLocation({ city: job.location_city, country: job.location_country });
  const meta = [employmentLabels[job.employment_type], location, salary].filter(Boolean);
  const actions = actionsFor(job, onAction);

  return (
    <li className={styles.row}>
      <div className={styles.main}>
        <Link to={`/employer/jobs/${job.id}/edit`} className={styles.jobTitle}>
          {job.title}
        </Link>
        {meta.length > 0 && <p className={styles.meta}>{meta.join(' · ')}</p>}
      </div>

      <div className={styles.status}>
        {job.moderation ? (
          <Badge tone={job.moderation === 'removed' ? 'danger' : 'warning'}>{job.moderation_label}</Badge>
        ) : (
          <JobStatusBadge status={job.status} label={job.status_label} />
        )}
        <span className={styles.when}>{expiryText(job) ?? `Updated ${formatRelativeTime(job.updated_at)}`}</span>
      </div>

      {job.moderation === 'removed' ? (
        // A removed listing's applicants are closed to its employer.
        <span className={styles.applicants}>
          <Icon name="user" size={16} />
          {job.applications_count}
          <span className="visually-hidden"> applicants (closed)</span>
        </span>
      ) : (
        <Link to={`/employer/jobs/${job.id}/applicants`} className={styles.applicants} title="View applicants">
          <Icon name="user" size={16} />
          {job.applications_count}
          <span className="visually-hidden"> applicants for {job.title}</span>
        </Link>
      )}

      {job.moderation === 'removed' && (
        <p className={styles.notice}>
          Rolespire removed this listing: “{job.moderation_reason}” It can’t be republished.
          {supportEmail && <> Questions? Write to {supportEmail}.</>}
        </p>
      )}

      <div className={styles.rowActions}>
        {/* Published jobs have a public page to share; the others don't yet (or no longer). */}
        {job.status === 'published' && !job.moderation && <ShareButton job={publicShape(job, companyName, workModeLabels)} />}
        {actions.length > 0 && (
          <DropdownMenu label={`Actions for ${job.title}`} trigger={<Icon name="more" size={20} />} items={actions} />
        )}
      </div>
    </li>
  );
}

const DIALOGS = {
  publish: (job) => ({
    title: job.status === 'closed' ? `Reopen “${job.title}”?` : `Publish “${job.title}”?`,
    confirmLabel: job.status === 'closed' ? 'Reopen job' : 'Publish job',
    body: 'Job seekers will be able to find and apply to this job.',
  }),
  close: (job) => ({
    title: `Close “${job.title}”?`,
    confirmLabel: 'Close job',
    body: 'It will stop accepting applications. You can reopen it later.',
  }),
  archive: (job) => ({
    title: `Archive “${job.title}”?`,
    confirmLabel: 'Archive',
    body: 'Archived jobs are hidden from your lists and from job seekers. You can restore them as drafts.',
  }),
  restore: (job) => ({
    title: `Restore “${job.title}”?`,
    confirmLabel: 'Restore to drafts',
    body: 'It will move back to your drafts so you can edit and publish it again.',
  }),
  delete: (job) => ({
    title: `Delete “${job.title}”?`,
    confirmLabel: 'Delete draft',
    tone: 'danger',
    body: 'This draft was never published and will be removed permanently.',
  }),
};

export function EmployerJobsPage() {
  usePageTitle('Jobs');
  const { company, isLoading: companyLoading } = useEmployer();
  const toast = useToast();
  const { data: reference } = useReferenceData();
  const employmentLabels = Object.fromEntries(
    (reference?.employment_types ?? []).map((option) => [option.value, option.label]),
  );
  const workModeLabels = Object.fromEntries((reference?.work_modes ?? []).map((option) => [option.value, option.label]));
  const [params, setParams] = useSearchParams();
  const status = TABS.some((tab) => tab.value === params.get('status')) ? params.get('status') : 'all';
  const page = Number(params.get('page')) || 1;
  const [search, setSearch] = useState(params.get('q') ?? '');
  const debouncedSearch = useDebouncedValue(search.trim(), 300);

  const [dialog, setDialog] = useState(null); // { type, job }
  const [expiryDays, setExpiryDays] = useState('30');
  const [isBusy, setIsBusy] = useState(false);

  // Keep the search box and URL in sync (shareable, survives refresh).
  useEffect(() => {
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (debouncedSearch) next.set('q', debouncedSearch);
        else next.delete('q');
        if ((current.get('q') ?? '') !== debouncedSearch) next.delete('page');
        return next;
      },
      { replace: true },
    );
  }, [debouncedSearch, setParams]);

  const requestKey = `${status}|${params.get('q') ?? ''}|${page}`;
  const { data, error, isLoading, reload } = useFetch(
    // Nothing to ask for until the company is known (it used to send a wasted first request).
    (signal) => (company ? fetchEmployerJobs({ status, q: params.get('q') || undefined, page }, { signal }) : Promise.resolve(null)),
    company ? requestKey : 'no-company',
  );

  function setStatus(value) {
    setParams((current) => {
      const next = new URLSearchParams(current);
      if (value === 'all') next.delete('status');
      else next.set('status', value);
      next.delete('page');
      return next;
    });
  }

  function goToPage(value) {
    setParams((current) => {
      const next = new URLSearchParams(current);
      next.set('page', String(value));
      return next;
    });
  }

  async function confirm() {
    const { type, job } = dialog;
    setIsBusy(true);
    try {
      if (type === 'delete') {
        await deleteJob(job.id);
        toast.success('Draft deleted.');
      } else {
        const target = { publish: 'published', close: 'closed', archive: 'archived', restore: 'draft' }[type];
        await changeJobStatus(job.id, target, type === 'publish' ? Number(expiryDays) : undefined);
        toast.success(
          {
            publish: 'Job published.',
            close: 'Job closed.',
            archive: 'Job archived.',
            restore: 'Job restored to drafts.',
          }[type],
        );
      }
      setDialog(null);
      reload();
    } catch (err) {
      const missing = err.errors?.missing;
      toast.error(missing ? 'Complete the listing before publishing. Open it to see what’s missing.' : err.message);
      setDialog(null);
    } finally {
      setIsBusy(false);
    }
  }

  if (companyLoading) return <Skeleton height="20rem" radius="12px" />;

  if (!company) {
    return (
      <div className={styles.page}>
        <h1>Jobs</h1>
        <Alert tone="info" title="Set up your company first">
          Job listings show your company details, so add them before posting.{' '}
          <Link to="/employer/company">Set up company</Link>
        </Alert>
      </div>
    );
  }

  const counts = data?.meta?.counts ?? {};
  const jobs = data?.data ?? [];
  const lastPage = data?.meta?.last_page ?? 1;
  const dialogContent = dialog ? DIALOGS[dialog.type](dialog.job) : null;

  return (
    <div className={styles.page}>
      {/* "Post a job" lives in the employer bar above, on every employer page. */}
      <h1 className={styles.title}>Jobs</h1>

      <div className={styles.toolbar}>
        <Tabs
          label="Filter jobs by status"
          value={status}
          onChange={setStatus}
          items={TABS.map((tab) => ({ ...tab, count: counts[tab.value] }))}
        />
        <TextField
          label="Search jobs"
          hideLabel
          icon="search"
          type="search"
          placeholder="Search by title"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          className={styles.search}
        />
      </div>

      {error && (
        <Alert tone="danger">
          {error.message} <RetryButton onRetry={reload} />
        </Alert>
      )}

      {isLoading && !data ? (
        <div className={styles.loading}>
          {[0, 1, 2].map((key) => (
            <Skeleton key={key} height="4.5rem" radius="12px" />
          ))}
        </div>
      ) : jobs.length === 0 ? (
        <div className={styles.empty}>
          <Icon name="briefcase" size={28} />
          <p>{params.get('q') ? `No jobs match “${params.get('q')}”.` : EMPTY_MESSAGES[status]}</p>
          {status === 'all' && !params.get('q') && (
            <Button to="/employer/jobs/new" iconStart="plus">
              Post a job
            </Button>
          )}
        </div>
      ) : (
        <ul className={styles.list} role="list" aria-busy={isLoading || undefined}>
          {jobs.map((job) => (
            <JobRow
              key={job.id}
              job={job}
              employmentLabels={employmentLabels}
              workModeLabels={workModeLabels}
              companyName={company.name}
              supportEmail={reference?.support_email}
              onAction={(type, target) => setDialog({ type, job: target })}
            />
          ))}
        </ul>
      )}

      {lastPage > 1 && (
        <nav className={styles.pagination} aria-label="Pagination">
          <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => goToPage(page - 1)}>
            Previous
          </Button>
          <span>
            Page {page} of {lastPage}
          </span>
          <Button variant="secondary" size="sm" disabled={page >= lastPage} onClick={() => goToPage(page + 1)}>
            Next
          </Button>
        </nav>
      )}

      <ConfirmDialog
        open={Boolean(dialog)}
        title={dialogContent?.title ?? ''}
        confirmLabel={dialogContent?.confirmLabel ?? 'Confirm'}
        tone={dialogContent?.tone}
        isBusy={isBusy}
        onConfirm={confirm}
        onCancel={() => setDialog(null)}
      >
        <p>{dialogContent?.body}</p>
        {dialog?.type === 'publish' && (
          <SelectField
            label="Keep the listing open for"
            value={expiryDays}
            onChange={(event) => setExpiryDays(event.target.value)}
            options={EXPIRY_OPTIONS}
          />
        )}
      </ConfirmDialog>
    </div>
  );
}
