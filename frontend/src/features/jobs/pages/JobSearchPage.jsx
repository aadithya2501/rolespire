import { useCallback, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import { searchJobs } from '@/api/jobs';
import { Alert, Button, Icon, Pagination, SelectField, Sheet, Skeleton, TextField } from '@/components';
import { useFetch } from '@/hooks/useFetch';
import { usePageTitle } from '@/hooks/usePageTitle';
import { useReferenceData } from '@/hooks/useReferenceData';
import { activeFilterCount, clearRefinements, filtersFromParams, paramsFromFilters, toApiQuery } from '@/lib/jobFilters';
import { FilterPanel } from '../components/FilterPanel';
import { JobCard } from '../components/JobCard';
import styles from './JobSearchPage.module.scss';

const plural = new Intl.PluralRules('en');
const countLabel = (total) => `${total.toLocaleString('en-IN')} ${plural.select(total) === 'one' ? 'job' : 'jobs'}`;

/** Keyword + location form. Remounted (via `key`) when the URL changes. */
function SearchForm({ initialQuery, initialLocation, onSearch }) {
  const [query, setQuery] = useState(initialQuery);
  const [location, setLocation] = useState(initialLocation);

  return (
    <form
      className={styles.searchForm}
      role="search"
      onSubmit={(event) => {
        event.preventDefault();
        onSearch({ q: query.trim() || undefined, location: location.trim() || undefined });
      }}
    >
      <TextField
        label="Job title, skill or company"
        hideLabel
        icon="search"
        placeholder="Job title, skill or company"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />
      <TextField
        label="Location"
        hideLabel
        icon="mapPin"
        placeholder="City, state or Remote"
        value={location}
        onChange={(event) => setLocation(event.target.value)}
      />
      <Button type="submit">Search</Button>
    </form>
  );
}

export function JobSearchPage() {
  const [params, setParams] = useSearchParams();
  const filters = useMemo(() => filtersFromParams(params), [params]);
  const { data: reference } = useReferenceData();
  const [isSheetOpen, setIsSheetOpen] = useState(false);

  usePageTitle(filters.q ? `${filters.q} jobs` : 'Find jobs');

  const { data, error, isLoading, reload } = useFetch(
    (signal) => searchJobs(toApiQuery(filters), { signal }),
    params.toString(),
  );

  /** Applies a change; any refinement goes back to page 1. */
  const update = useCallback(
    (partial, { push = false } = {}) => {
      setParams((current) => paramsFromFilters({ ...filtersFromParams(current), page: undefined, ...partial }), {
        replace: !push,
      });
    },
    [setParams],
  );

  // Replaces the whole query (update() merges, which would keep the filters).
  const clear = () => setParams(paramsFromFilters(clearRefinements(filters)));
  const total = data?.meta?.total ?? 0;
  const jobs = data?.data ?? [];
  const refinements = activeFilterCount(filters);
  const sort = filters.sort ?? (filters.q ? 'relevance' : 'newest');
  const sortOptions = [
    ...(filters.q ? [{ value: 'relevance', label: 'Best match' }] : []),
    { value: 'newest', label: 'Newest' },
    { value: 'salary', label: 'Highest salary' },
  ];

  const panel = <FilterPanel filters={filters} reference={reference} onChange={update} onClear={clear} />;

  return (
    <div className={`container ${styles.page}`}>
      <header className={styles.header}>
        <h1>Find jobs</h1>
        <SearchForm
          key={`${filters.q ?? ''}|${filters.location ?? ''}`}
          initialQuery={filters.q ?? ''}
          initialLocation={filters.location ?? ''}
          onSearch={(search) => update(search, { push: true })}
        />
      </header>

      <div className={styles.layout}>
        <aside className={styles.sidebar} aria-label="Filters">
          {panel}
        </aside>

        <section className={styles.results} aria-labelledby="results-count">
          <div className={styles.toolbar}>
            <p id="results-count" className={styles.count} aria-live="polite">
              {data ? countLabel(total) : 'Searching…'}
            </p>
            <Button
              variant="secondary"
              size="sm"
              iconStart="grid"
              className={styles.filtersButton}
              onClick={() => setIsSheetOpen(true)}
            >
              Filters{refinements > 0 ? ` (${refinements})` : ''}
            </Button>
            <SelectField
              label="Sort by"
              value={sort}
              options={sortOptions}
              onChange={(event) => update({ sort: event.target.value })}
              className={styles.sort}
            />
          </div>

          {error && (
            <Alert tone="danger" title="Search failed">
              {error.message}{' '}
              <button type="button" className={styles.retry} onClick={reload}>
                Try again
              </button>
            </Alert>
          )}

          {!data && !error ? (
            <div className={styles.list}>
              {[0, 1, 2, 3].map((key) => (
                <Skeleton key={key} height="9rem" radius="12px" />
              ))}
            </div>
          ) : jobs.length === 0 && !error ? (
            <div className={styles.empty}>
              <Icon name="search" size={24} />
              <p>No jobs match this search.</p>
              {refinements > 0 && (
                <Button variant="secondary" onClick={clear}>
                  Clear filters
                </Button>
              )}
            </div>
          ) : (
            <ul className={styles.list} role="list" aria-busy={isLoading || undefined}>
              {jobs.map((job) => (
                <li key={job.id}>
                  <JobCard job={job} headingLevel={2} />
                </li>
              ))}
            </ul>
          )}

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
      </div>

      <Sheet
        open={isSheetOpen}
        title="Filters"
        onClose={() => setIsSheetOpen(false)}
        footer={
          <Button block onClick={() => setIsSheetOpen(false)}>
            {data ? `Show ${countLabel(total)}` : 'Show jobs'}
          </Button>
        }
      >
        {panel}
      </Sheet>
    </div>
  );
}
