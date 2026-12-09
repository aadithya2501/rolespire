import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { fetchAllApplicants } from '@/api/employer';
import { Alert, Pagination, SelectField, Skeleton, Tabs, TextField } from '@/components';
import styles from '@/features/seeker/Seeker.module.scss';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { useFetch } from '@/hooks/useFetch';
import { usePageTitle } from '@/hooks/usePageTitle';
import { useReferenceData } from '@/hooks/useReferenceData';
import { APPLICATION_STATUSES } from '@/components/Badge/ApplicationStatusBadge';
import { ApplicantRow } from './ApplicantsPage';

/** Applicants across all of the company's jobs. Filters live in the URL. */
export function AllApplicantsPage() {
  usePageTitle('Applicants');
  const [params, setParams] = useSearchParams();
  // An unknown stage in a hand-edited or old link means "all", not an error page.
  const status = APPLICATION_STATUSES.includes(params.get('status')) ? params.get('status') : 'all';
  const job = params.get('job') ?? '';
  const page = Number(params.get('page')) || 1;
  const urlQ = params.get('q') ?? '';
  const [search, setSearch] = useState(urlQ);
  const q = useDebouncedValue(search.trim(), 300);
  const { data: reference } = useReferenceData();

  // The URL can change without the box (e.g. the "Applicants" link drops the
  // search): follow it, adjusting state during render rather than in an effect.
  const [lastUrlQ, setLastUrlQ] = useState(urlQ);
  if (urlQ !== lastUrlQ) {
    setLastUrlQ(urlQ);
    if (urlQ !== q) setSearch(urlQ);
  }

  // The URL is what gets fetched; the debounced box only writes to it.
  const filters = { status: status === 'all' ? undefined : status, job: job || undefined, q: urlQ || undefined, page: page > 1 ? page : undefined };
  const { data, error, isLoading, reload } = useFetch((signal) => fetchAllApplicants(filters, { signal }), JSON.stringify(filters));

  // Keep the search box and URL in sync (shareable, survives refresh).
  useEffect(() => {
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (q) next.set('q', q);
        else next.delete('q');
        if ((current.get('q') ?? '') !== q) next.delete('page');
        return next;
      },
      { replace: true },
    );
  }, [q, setParams]);

  function setFilter(name, value) {
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (value && value !== 'all') next.set(name, value);
        else next.delete(name);
        if (name !== 'page') next.delete('page');
        return next;
      },
      { replace: name !== 'page' },
    );
  }

  const counts = data?.meta.counts;
  const tabs = data
    ? [
        { value: 'all', label: 'All', count: counts.all },
        ...data.meta.statuses
          .filter((option) => counts[option.value] > 0 || option.value === status)
          .map((option) => ({ value: option.value, label: option.label, count: counts[option.value] })),
      ]
    : [];
  const statusOptions = reference?.application_statuses ?? data?.meta.statuses.filter((option) => option.value !== 'withdrawn') ?? [];
  const jobOptions = (data?.meta.jobs ?? []).map((item) => ({ value: String(item.id), label: item.title }));
  const filtered = status !== 'all' || job || urlQ;

  return (
    <section className={styles.page}>
      <header className={styles.pageHeader}>
        <h1>Applicants</h1>
        <p className={styles.muted}>Everyone who applied to your jobs, newest first.</p>
      </header>

      <div className={styles.filters}>
        <TextField
          label="Search applicants"
          hideLabel
          type="search"
          placeholder="Search by name or email"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <SelectField
          label="Job"
          hideLabel
          options={jobOptions}
          placeholder="All jobs"
          value={job}
          onChange={(event) => setFilter('job', event.target.value)}
        />
      </div>

      {data && <Tabs items={tabs} value={status} label="Filter by stage" onChange={(value) => setFilter('status', value)} />}

      {error ? (
        // Shown in place of the list, so the filters above stay usable.
        <Alert tone="danger" title="We couldn’t load applicants">
          {error.message} Change the filters above, or{' '}
          <button type="button" className={styles.retry} onClick={reload}>
            try again
          </button>
          .
        </Alert>
      ) : !data ? (
        <Skeleton height="14rem" radius="12px" />
      ) : data.data.length === 0 ? (
        <div className={styles.empty}>
          <p>{filtered ? 'No applicants match these filters.' : 'No applications yet. They will appear here as soon as someone applies.'}</p>
        </div>
      ) : (
        <ul className={styles.list} role="list" aria-busy={isLoading || undefined}>
          {data.data.map((application) => (
            <ApplicantRow
              key={`${application.id}:${application.status}`}
              application={application}
              statusOptions={statusOptions}
              onChanged={reload}
              showJob
            />
          ))}
        </ul>
      )}

      {data?.meta.last_page > 1 && (
        <Pagination page={page} lastPage={data.meta.last_page} onChange={(next) => setFilter('page', String(next))} label="Applicant pages" />
      )}
    </section>
  );
}
