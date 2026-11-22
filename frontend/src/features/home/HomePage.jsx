import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { Button, Icon, TextField } from '@/components';
import styles from './HomePage.module.scss';
import { usePageTitle } from '@/hooks/usePageTitle';

const QUICK_SEARCHES = [
  { label: 'Remote', query: { work_mode: 'remote' } },
  { label: 'Bengaluru', query: { location: 'Bengaluru' } },
  { label: 'Internships', query: { employment_type: 'internship' } },
  { label: 'Design', query: { q: 'designer' } },
  { label: 'Engineering', query: { q: 'engineer' } },
];

const toSearch = (query) => `/jobs?${new URLSearchParams(query).toString()}`;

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
      <section className={styles.hero}>
        <div className="container">
          <p className={styles.eyebrow}>
            <Icon name="sparkle" size={14} /> India-first, open to the world
          </p>
          <h1 className={styles.title}>
            Find work that <em>fits</em> your life.
          </h1>
          <p className={styles.lead}>
            Search thousands of roles by location, salary and the way you want to work. No noise, just
            jobs worth your time.
          </p>

          <form className={styles.search} onSubmit={handleSubmit} role="search">
            <TextField
              label="Job title or keyword"
              hideLabel
              icon="search"
              placeholder="Job title, skill or company"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              className={styles.searchField}
            />
            <TextField
              label="Location"
              hideLabel
              icon="mapPin"
              placeholder="City, state or “Remote”"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className={styles.searchField}
            />
            <Button type="submit" size="lg" iconEnd="arrowRight" className={styles.searchButton}>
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
      </section>

      <section className={`container ${styles.audiences}`} aria-label="Who it is for">
        <article className={styles.card}>
          <span className={styles.cardIcon}>
            <Icon name="user" />
          </span>
          <h2 className={styles.cardTitle}>For job seekers</h2>
          <p>Keep one polished profile, upload your resume once, and follow every application from sent to offer.</p>
          <Button to="/register?role=seeker" variant="secondary" iconEnd="arrowRight">
            Create your profile
          </Button>
        </article>

        <article className={styles.card}>
          <span className={styles.cardIcon}>
            <Icon name="building" />
          </span>
          <h2 className={styles.cardTitle}>For employers</h2>
          <p>Post roles in minutes, in any currency, and review applicants in one calm, organised pipeline.</p>
          <Button to="/register?role=employer" variant="secondary" iconEnd="arrowRight">
            Start hiring
          </Button>
        </article>
      </section>
    </>
  );
}
