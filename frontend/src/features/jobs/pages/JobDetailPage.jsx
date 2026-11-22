import { useMemo } from 'react';
import { Link, useParams } from 'react-router';
import { fetchJob } from '@/api/jobs';
import { Alert, Button, Icon, Skeleton } from '@/components';
import { useFetch } from '@/hooks/useFetch';
import { usePageTitle } from '@/hooks/usePageTitle';
import { formatDateline } from '@/lib/format';
import { jobPlace } from '@/lib/locations';
import { sanitizeHtml } from '@/lib/sanitizeHtml';
import { CompanyMark } from '../components/CompanyMark';
import { JobCard, jobSalary } from '../components/JobCard';
import styles from './JobDetailPage.module.scss';

const SALARY_PERIODS = { year: 'per year', month: 'per month', hour: 'per hour' };

function FactSheet({ job }) {
  const salary = jobSalary(job);
  const facts = [
    ['Job type', job.employment_type_label],
    ['Work mode', job.work_mode_label],
    ['Experience', job.experience_level_label],
    ['Location', jobPlace(job)],
    ['Industry', job.industry?.name],
  ].filter(([, value]) => value);

  return (
    <aside className={styles.facts} aria-label="Job summary">
      <div className={styles.salaryBlock}>
        <p className={styles.factLabel}>Salary</p>
        {salary ? (
          <>
            <p className={styles.salary}>{salary}</p>
            {/* "LPA" already says per year; other formats carry a short suffix. */}
            {job.salary.currency !== 'INR' && <p className={styles.salaryNote}>{SALARY_PERIODS[job.salary.period]}</p>}
          </>
        ) : (
          <p className={styles.noSalary}>Not disclosed</p>
        )}
      </div>

      <dl className={styles.factList}>
        {facts.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>

      {job.is_open ? (
        <div className={styles.apply}>
          {/* Applications (resume upload, tracking) arrive in the next phase. */}
          <Button block disabled>
            Apply
          </Button>
          <p className={styles.applyNote}>Online applications open soon</p>
        </div>
      ) : (
        <Alert tone="warning">This job is no longer accepting applications.</Alert>
      )}
    </aside>
  );
}

export function JobDetailPage() {
  const { slug } = useParams();
  const { data, error } = useFetch((signal) => fetchJob(slug, { signal }), slug);
  // useFetch keeps the previous result while the next slug loads; showing it
  // under the new URL would display the wrong job, so treat it as loading.
  const isCurrent = data?.data?.slug === slug;
  const job = isCurrent ? data.data : null;
  const related = isCurrent ? (data.more_from_company ?? []) : [];

  usePageTitle(job ? `${job.title} at ${job.company.name}` : error?.status === 404 ? 'Job not found' : 'Job');

  // The server already sanitised this; cleaning it again here means a bug in
  // one place can't turn into script injection on its own.
  const rawDescription = job?.description ?? '';
  const description = useMemo(() => (rawDescription ? sanitizeHtml(rawDescription) : ''), [rawDescription]);

  if (error) {
    return (
      <div className={`container ${styles.message}`}>
        <h1>{error.status === 404 ? 'Job not found' : 'Something went wrong'}</h1>
        <p>{error.status === 404 ? 'This job does not exist or is no longer listed.' : error.message}</p>
        <Button to="/jobs" iconEnd="arrowRight">
          Browse jobs
        </Button>
      </div>
    );
  }

  if (!job) {
    return (
      <div className={`container ${styles.page}`} aria-busy="true">
        <Skeleton height="2.5rem" width="60%" />
        <div className={styles.layout}>
          <Skeleton height="24rem" radius="12px" />
          <Skeleton height="18rem" radius="12px" />
        </div>
      </div>
    );
  }

  return (
    <div className={`container ${styles.page}`}>
      <Link to="/jobs" className={styles.back}>
        <Icon name="arrowRight" size={16} /> All jobs
      </Link>

      <div className={styles.layout}>
        <article className={styles.main}>
          <header className={styles.header}>
            <CompanyMark company={job.company} size="lg" />
            <div>
              <h1>{job.title}</h1>
              <p className={styles.company}>
                <Link to={`/companies/${job.company.slug}`}>{job.company.name}</Link> · {jobPlace(job)}
              </p>
              <p className={styles.dateline}>{formatDateline(job)}</p>
            </div>
          </header>

          {description ? (
            <div className={styles.prose} dangerouslySetInnerHTML={{ __html: description }} />
          ) : (
            <p className={styles.muted}>No description provided.</p>
          )}

          {job.skills?.length > 0 && (
            <section aria-labelledby="skills-title" className={styles.skills}>
              <h2 id="skills-title">Skills</h2>
              <ul role="list">
                {job.skills.map((skill) => (
                  <li key={skill}>{skill}</li>
                ))}
              </ul>
            </section>
          )}
        </article>

        <FactSheet job={job} />
      </div>

      {related.length > 0 && (
        <section aria-labelledby="related-title" className={styles.related}>
          <h2 id="related-title">More from {job.company.name}</h2>
          <ul role="list">
            {related.map((item) => (
              <li key={item.id}>
                <JobCard job={item} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
