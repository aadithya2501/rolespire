import { Link, useParams } from 'react-router';
import { fetchPublicCompany } from '@/api/jobs';
import { Button, Skeleton, RetryButton } from '@/components';
import { useFetch } from '@/hooks/useFetch';
import { usePageTitle } from '@/hooks/usePageTitle';
import { formatLocation } from '@/lib/locations';
import { CompanyMark } from '../components/CompanyMark';
import { JobCard } from '../components/JobCard';
import styles from './CompanyPublicPage.module.scss';

/** /companies/:slug — a company's public profile and its open jobs. */
export function CompanyPublicPage() {
  const { slug } = useParams();
  const { data, error, reload } = useFetch((signal) => fetchPublicCompany(slug, { signal }), slug);
  const company = data?.data;
  const jobs = data?.jobs ?? [];

  usePageTitle(company ? `Jobs at ${company.name}` : error?.status === 404 ? 'Company not found' : 'Company');

  if (error) {
    return (
      <div className={`container ${styles.message}`}>
        <h1>{error.status === 404 ? 'Company not found' : 'Something went wrong'}</h1>
        <p>{error.status === 404 ? 'This company does not exist or is no longer listed.' : error.message}</p>
        <div className={styles.actions}>
          {error.status !== 404 && <RetryButton onRetry={reload} />}
          <Button to="/jobs" iconEnd="arrowRight">
            Browse jobs
          </Button>
        </div>
      </div>
    );
  }

  if (!company) {
    return (
      <div className={`container ${styles.page}`} aria-busy="true">
        <Skeleton height="6rem" radius="12px" />
        <Skeleton height="16rem" radius="12px" />
      </div>
    );
  }

  const facts = [
    company.industry?.name,
    company.size_label,
    formatLocation({
      city: company.headquarters_city,
      state: company.headquarters_state,
      country: company.headquarters_country,
    }),
  ].filter(Boolean);

  return (
    <div className={`container ${styles.page}`}>
      <header className={styles.header}>
        <CompanyMark company={company} size="lg" />
        <div>
          <h1>{company.name}</h1>
          <p className={styles.facts}>{facts.join(' · ')}</p>
          {company.website && (
            <a href={company.website} className={styles.website} target="_blank" rel="noopener noreferrer nofollow">
              {company.website.replace(/^https?:\/\//, '')}
            </a>
          )}
        </div>
      </header>

      {company.description && <p className={styles.description}>{company.description}</p>}

      <section aria-labelledby="open-roles" className={styles.jobs}>
        <h2 id="open-roles">
          Open roles <span className={styles.count}>{jobs.length}</span>
        </h2>
        {jobs.length === 0 ? (
          <p className={styles.muted}>
            No open roles right now. <Link to="/jobs">Browse all jobs</Link>
          </p>
        ) : (
          <ul role="list">
            {jobs.map((job) => (
              <li key={job.id}>
                <JobCard job={job} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
