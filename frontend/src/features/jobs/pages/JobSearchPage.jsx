import { useCallback, useEffect, useMemo, useRef } from 'react';
import { Navigate, useSearchParams } from 'react-router';
import { searchJobs } from '@/api/jobs';
import { Alert, Button, Icon, Pagination, SelectField, Skeleton } from '@/components';
import { useFetch } from '@/hooks/useFetch';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { usePageTitle } from '@/hooks/usePageTitle';
import { useReferenceData } from '@/hooks/useReferenceData';
import { activeFilterCount, clearRefinements, filtersFromParams, paramsFromFilters, toApiQuery } from '@/lib/jobFilters';
import { FilterChips } from '../components/FilterChips';
import { JobCard } from '../components/JobCard';
import { JobPreviewPane } from '../components/JobPreviewPane';
import { SearchBox } from '../components/SearchBox';
import styles from './JobSearchPage.module.scss';

const plural = new Intl.PluralRules('en');
const countLabel = (total) => `${total.toLocaleString('en-IN')} ${plural.select(total) === 'one' ? 'job' : 'jobs'}`;

/** Card title links, in list order (for the arrow keys). */
const cardLinks = (list) => [...list.querySelectorAll('article :is(h2, h3) > a')];

/**
 * Job search (spec 6.2, sample 01). The URL holds the whole search, so it can
 * be shared and Back works. On desktop the chosen job opens beside the list
 * (`?job=<slug>`, not a filter: any filter change closes it); on phones a
 * card opens the job page.
 */
export function JobSearchPage() {
  const [params, setParams] = useSearchParams();
  const filters = useMemo(() => filtersFromParams(params), [params]);
  const { data: reference, error: referenceError, reload: reloadReference } = useReferenceData();
  const splitView = useMediaQuery('(min-width: 64rem)');
  const openSlug = params.get('job');
  const selectedSlug = splitView ? openSlug : null;
  const hasJob = params.has('job');
  const listRef = useRef(null);
  const paneRef = useRef(null);
  const returnFocusTo = useRef(null); // the job whose card gets focus back when the pane closes

  usePageTitle(filters.q ? `${filters.q} jobs` : 'Find jobs');

  // The open job isn't part of the search: changing it mustn't search again.
  const searchKey = paramsFromFilters(filters).toString();
  const { data, error, isLoading, reload } = useFetch(
    (signal) => searchJobs(toApiQuery(filters), { signal }),
    searchKey,
  );

  /**
   * Applies a change; any refinement goes back to page 1 and closes the open
   * job. While a job is open the change is a new history entry, so Back
   * brings the job back.
   */
  const update = useCallback(
    (partial, { push = false } = {}) => {
      setParams((current) => paramsFromFilters({ ...filtersFromParams(current), page: undefined, ...partial }), {
        replace: !push && !hasJob,
      });
    },
    [setParams, hasJob],
  );

  const selectJob = useCallback(
    (job, { replace = false } = {}) => {
      // Choosing the open job again (Enter on its card) moves into the pane.
      if (job.slug === selectedSlug) {
        paneRef.current?.querySelector('h2')?.focus();
        return;
      }
      setParams(
        (current) => {
          const next = new URLSearchParams(current);
          next.set('job', job.slug);
          return next;
        },
        { replace },
      );
    },
    [setParams, selectedSlug],
  );

  const closeJob = useCallback(() => {
    returnFocusTo.current = selectedSlug;
    setParams((current) => {
        const next = new URLSearchParams(current);
        next.delete('job');
        return next;
    });
  }, [setParams, selectedSlug]);

  // Closing the pane removes what had focus; give it back to the job's card.
  useEffect(() => {
    if (selectedSlug || !returnFocusTo.current) return;
    const slug = returnFocusTo.current;
    returnFocusTo.current = null;
    listRef.current?.querySelector(`a[href="/jobs/${CSS.escape(slug)}"]`)?.focus();
  }, [selectedSlug]);

  // Escape closes the open job (unless a dialog is open: Escape is theirs).
  useEffect(() => {
    if (!selectedSlug) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape' && !event.defaultPrevented && !document.querySelector('dialog[open]')) closeJob();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [selectedSlug, closeJob]);

  // Replaces the whole query (update() merges, which would keep the filters).
  const clear = () => setParams(paramsFromFilters(clearRefinements(filters)));
  const total = data?.meta?.total ?? 0;
  const jobs = data?.data ?? [];
  const refinements = activeFilterCount(filters);
  const sort = filters.sort ?? (filters.q ? 'relevance' : 'newest');
  const sortOptions = [
    ...(filters.q ? [{ value: 'relevance', label: 'Best match' }] : []),
    { value: 'newest', label: 'Newest' },
    { value: 'salary', label: 'Highest pay' },
  ];

  /** ArrowDown / ArrowUp move between cards and, on desktop, open each one. */
  function handleListKeyDown(event) {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    const links = cardLinks(event.currentTarget);
    const index = links.indexOf(document.activeElement);
    const next = links[index + (event.key === 'ArrowDown' ? 1 : -1)];
    if (index === -1 || !next) return;
    event.preventDefault();
    next.focus();
    if (splitView) selectJob(jobs[links.indexOf(next)], { replace: true });
  }

  // A shared link to a job beside the list, opened on a phone: show that job.
  if (!splitView && openSlug) return <Navigate to={`/jobs/${encodeURIComponent(openSlug)}`} replace />;

  let results;
  if (!data && !error) {
    results = (
      <div className={styles.list}>
        {[0, 1, 2, 3].map((key) => (
          <Skeleton key={key} height="8.5rem" radius="var(--radius-md)" />
        ))}
      </div>
    );
  } else if (jobs.length === 0 && !error) {
    results = (
      <div className={styles.empty}>
        <Icon name="search" size={24} />
        <p>No jobs match this search.</p>
        {refinements > 0 && (
          <Button variant="secondary" onClick={clear}>
            Clear filters
          </Button>
        )}
      </div>
    );
  } else {
    results = (
      <ul ref={listRef} className={styles.list} role="list" aria-busy={isLoading || undefined} onKeyDown={handleListKeyDown}>
        {jobs.map((job) => (
          <li key={job.id}>
            <JobCard
              job={job}
              headingLevel={3}
              selected={job.slug === selectedSlug}
              onSelect={splitView ? (chosen) => selectJob(chosen) : undefined}
            />
          </li>
        ))}
      </ul>
    );
  }

  return (
    <div className={`container container-wide ${styles.page}`}>
      <header className={styles.header}>
        <h1>Find jobs</h1>
        <SearchBox
          key={`${filters.q ?? ''}|${filters.location ?? ''}`}
          initialQuery={filters.q ?? ''}
          initialLocation={filters.location ?? ''}
          onSearch={(search) => update({ q: search.q, location: search.location }, { push: true })}
        />
      </header>

      <div className={styles.toolbar}>
        <FilterChips
          filters={filters}
          reference={reference}
          referenceError={referenceError}
          onRetryReference={reloadReference}
          countLabel={data ? countLabel(total) : null}
          onChange={update}
          onClear={clear}
        />
        <div className={styles.summary}>
          <p id="results-count" className={styles.count} aria-live="polite">
            {data ? countLabel(total) : 'Searching…'}
          </p>
          <SelectField
            label="Sort by"
            value={sort}
            options={sortOptions}
            onChange={(event) => update({ sort: event.target.value })}
            className={styles.sort}
          />
        </div>
      </div>

      <div className={splitView ? styles.split : undefined}>
        <section className={styles.results} aria-labelledby="results-count">
          <h2 className="visually-hidden">Results</h2>
          {error && (
            <Alert tone="danger" title="Search failed">
              {error.message}{' '}
              <button type="button" className={styles.retry} onClick={reload}>
                Try again
              </button>
            </Alert>
          )}
          {results}
          <Pagination
            page={data?.meta?.current_page ?? 1}
            lastPage={data?.meta?.last_page ?? 1}
            onChange={(page) => {
              update({ page }, { push: true });
              window.scrollTo?.({ top: 0 });
            }}
            label="Search results pages"
          />
        </section>

        {splitView && <JobPreviewPane ref={paneRef} slug={selectedSlug} onClose={closeJob} />}
      </div>
    </div>
  );
}
