import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { searchJobs } from '@/api/jobs';
import { Button, Icon, Skeleton, TextField } from '@/components';
import { jobSalary } from '@/features/jobs/components/JobCard';
import { useFetch } from '@/hooks/useFetch';
import { usePageTitle } from '@/hooks/usePageTitle';
import { formatRelativeTime } from '@/lib/format';
import { jobPlace } from '@/lib/locations';
import styles from './HomePage.module.scss';

const QUICK_SEARCHES = [
  { label: 'Remote', query: { location: 'Remote' } },
  { label: 'Bengaluru', query: { location: 'Bengaluru' } },
  { label: 'Internships', query: { employment_type: 'internship' } },
  { label: 'Design', query: { q: 'designer' } },
  { label: 'Engineering', query: { q: 'engineer' } },
];

const PREVIEW_COUNT = 4;

const toSearch = (query) => `/jobs?${new URLSearchParams(query).toString()}`;

/**
 * The hero's visual: the newest real listings, rendered like the product
 * itself (salary as the figure, dateline in mono). No stock imagery.
 */
function LatestJobs() {
  const { data, error } = useFetch((signal) => searchJobs({ sort: 'newest' }, { signal }), 'home-latest');
  const jobs = data?.data?.slice(0, PREVIEW_COUNT) ?? [];

  if (error || (data && jobs.length === 0)) {
    return (
      <div className={styles.preview}>
        <p className={styles.previewEmpty}>New jobs appear here as employers publish them.</p>
        <Link to="/register?role=employer">Post the first job</Link>
      </div>
    );
  }

  return (
    <section className={styles.preview} aria-labelledby="latest-title">
      <header className={styles.previewHeader}>
        <h2 id="latest-title">Latest jobs</h2>
        <Link to="/jobs?sort=newest">See all</Link>
      </header>
      <ul role="list" className={styles.previewList} aria-busy={!data || undefined}>
        {!data
          ? Array.from({ length: PREVIEW_COUNT }, (_, index) => (
              <li key={index} className={styles.previewRow}>
                <Skeleton height="3.25rem" />
              </li>
            ))
          : jobs.map((job) => (
              <li key={job.id} className={styles.previewRow}>
                <Link to={`/jobs/${job.slug}`} className={styles.previewLink}>
                  <span className={styles.previewTitle}>{job.title}</span>
                  <span className={styles.previewMeta}>
                    {job.company.name} · {jobPlace(job)}
                  </span>
                </Link>
                <span className={styles.previewSalary}>{jobSalary(job) ?? '—'}</span>
                <span className={styles.previewDate}>{formatRelativeTime(job.published_at)}</span>
              </li>
            ))}
      </ul>
    </section>
  );
}

export function HomePage() {
  usePageTitle();
  const navigate = useNavigate();
  const [keyword, setKeyword] = useState('');
  const [location, setLocation] = useState('');

  function handleSubmit(event) {
    event.preventDefault();
    const query = {};
    if (keyword.trim()) query.q = keyword.trim();
    if (location.trim()) query.location = location.trim();
    navigate(toSearch(query));
  }

  return (
    <>
      <section className={`container ${styles.hero}`}>
        <div className={styles.intro}>
          <h1 className={styles.title}>Jobs across India, by city, pay and how you work</h1>
          <p className={styles.lead}>
            Search open roles from companies hiring in India and abroad, with salaries shown in rupees or the
            currency they pay in.
          </p>

          <form className={styles.search} onSubmit={handleSubmit} role="search">
            <TextField
              label="Job title or keyword"
              hideLabel
              icon="search"
              placeholder="Job title, skill or company"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
            />
            <TextField
              label="Location"
              hideLabel
              icon="mapPin"
              placeholder="City, state or Remote"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
            />
            <Button type="submit" size="lg">
              Search jobs
            </Button>
          </form>

          <ul className={styles.quick} role="list" aria-label="Popular searches">
            {QUICK_SEARCHES.map(({ label, query }) => (
              <li key={label}>
                <Link to={toSearch(query)} className={styles.chip}>
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <LatestJobs />
      </section>

      <section className={`container ${styles.audiences}`} aria-label="Who it is for">
        <article className={styles.card}>
          <span className={styles.cardIcon}>
            <Icon name="user" />
          </span>
          <h2 className={styles.cardTitle}>For job seekers</h2>
          <p>Keep one profile, upload your resume once, and follow every application from sent to offer.</p>
          <Button to="/register?role=seeker" variant="secondary" iconEnd="arrowRight">
            Create your profile
          </Button>
        </article>

        <article className={styles.card}>
          <span className={styles.cardIcon}>
            <Icon name="building" />
          </span>
          <h2 className={styles.cardTitle}>For employers</h2>
          <p>Post roles with the salary in any currency, publish when ready, and review applicants in one place.</p>
          <Button to="/register?role=employer" variant="secondary" iconEnd="arrowRight">
            Start hiring
          </Button>
        </article>
      </section>
    </>
  );
}
