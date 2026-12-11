import { Link, useNavigate } from 'react-router';
import { searchJobs } from '@/api/jobs';
import { Button, Icon, Skeleton, RetryButton } from '@/components';
import { JobCard } from '@/features/jobs/components/JobCard';
import { SearchBox } from '@/features/jobs/components/SearchBox';
import { useFetch } from '@/hooks/useFetch';
import { usePageTitle } from '@/hooks/usePageTitle';
import styles from './HomePage.module.scss';

const POPULAR = [
  { label: 'Remote', query: { location: 'Remote' } },
  { label: 'Bengaluru', query: { location: 'Bengaluru' } },
  { label: 'Internships', query: { employment_type: 'internship' } },
  { label: 'Pay shown only', query: { pay_shown: '1' } },
];

const CITIES = ['Bengaluru', 'Mumbai', 'Pune', 'Remote'];

const LATEST_COUNT = 3;

const toSearch = (query) => `/jobs?${new URLSearchParams(query).toString()}`;

const jobCount = (total) => `${total.toLocaleString('en-IN')} ${total === 1 ? 'job' : 'jobs'}`;

/** One city with its live total (read with a one-job page). No total if the request fails. */
function CityLink({ city }) {
  const { data } = useFetch((signal) => searchJobs({ location: city, per_page: 1 }, { signal }), `home-city-${city}`);
  const total = data?.meta?.total;

  return (
    <li>
      <Link to={toSearch({ location: city })} className={styles.city}>
        <span className={styles.cityName}>{city}</span>
        {typeof total === 'number' && <span className={styles.cityCount}>{jobCount(total)}</span>}
      </Link>
    </li>
  );
}

/** The newest listings, as the same cards the search shows. */
function LatestJobs() {
  const { data, error, reload } = useFetch((signal) => searchJobs({ sort: 'newest', per_page: LATEST_COUNT }, { signal }), 'home-latest');
  const jobs = data?.data?.slice(0, LATEST_COUNT) ?? [];

  return (
    <section className={styles.section} aria-labelledby="latest-title">
      <header className={styles.sectionHeader}>
        <h2 id="latest-title">Latest jobs</h2>
        <Link to="/jobs?sort=newest" className={styles.more}>
          See all <Icon name="arrowRight" size={16} />
        </Link>
      </header>
      {error ? (
        <p className={styles.empty}>
          We couldn’t load the latest jobs. <RetryButton onRetry={reload} />
        </p>
      ) : data && jobs.length === 0 ? (
        <p className={styles.empty}>
          New jobs appear here as employers publish them. <Link to="/register?role=employer">Post the first job</Link>
        </p>
      ) : (
        <ul className={styles.jobs} role="list" aria-busy={!data || undefined}>
          {!data
            ? Array.from({ length: LATEST_COUNT }, (_, index) => (
                <li key={index}>
                  <Skeleton height="8.5rem" radius="var(--radius-md)" />
                </li>
              ))
            : jobs.map((job) => (
                <li key={job.id}>
                  <JobCard job={job} />
                </li>
              ))}
        </ul>
      )}
    </section>
  );
}

export function HomePage() {
  usePageTitle();
  const navigate = useNavigate();

  return (
    <>
      <section className={`container ${styles.hero}`}>
        <h1 className={styles.title}>
          Every job, <em>with the pay up front.</em>
        </h1>
        <p className={styles.lead}>
          Search jobs across India and beyond. See the salary before you click, and apply in a minute.
        </p>

        <SearchBox size="lg" className={styles.search} onSearch={(search) => navigate(toSearch(search))} />

        <div className={styles.popular}>
          <span id="popular-label">Popular:</span>
          <ul role="list" aria-label="Popular searches" className={styles.chips}>
            {POPULAR.map(({ label, query }) => (
              <li key={label}>
                <Link to={toSearch(query)} className={styles.chip}>
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <div className="container">
        <section className={styles.section} aria-labelledby="cities-title">
          <header className={styles.sectionHeader}>
            <h2 id="cities-title">Browse by city</h2>
            <Link to="/jobs" className={styles.more}>
              All jobs <Icon name="arrowRight" size={16} />
            </Link>
          </header>
          <ul className={styles.cities} role="list">
            {CITIES.map((city) => (
              <CityLink key={city} city={city} />
            ))}
          </ul>
        </section>

        <LatestJobs />

        <section className={styles.audiences} aria-label="Who it is for">
          <article className={styles.audience}>
            <span className={styles.audienceIcon}>
              <Icon name="user" />
            </span>
            <h2>For job seekers</h2>
            <p>Keep one profile, upload your resume once, and follow every application from sent to offer.</p>
            <Button to="/register?role=seeker" variant="secondary" iconEnd="arrowRight">
              Create your profile
            </Button>
          </article>
          <article className={styles.audience}>
            <span className={styles.audienceIcon}>
              <Icon name="building" />
            </span>
            <h2>For employers</h2>
            <p>Post roles with the pay in any currency, publish when ready, and review applicants in one place.</p>
            <Button to="/register?role=employer" variant="secondary" iconEnd="arrowRight">
              Start hiring
            </Button>
          </article>
        </section>
      </div>
    </>
  );
}
