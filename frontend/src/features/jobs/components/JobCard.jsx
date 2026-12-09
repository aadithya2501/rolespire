import { Link } from 'react-router';
import { formatDateline, formatSalaryRange } from '@/lib/format';
import { jobPlace } from '@/lib/locations';
import { CompanyMark } from './CompanyMark';
import { SaveJobButton } from './SaveJobButton';
import styles from './JobCard.module.scss';

/** Salary text for a public job, or null when hidden or not given. */
export function jobSalary(job) {
  return job.salary ? formatSalaryRange(job.salary) : null;
}

/**
 * One search result. The salary is the figure people scan for, so it is set
 * large; the dateline (posted / closes) is the product's signature detail.
 */
export function JobCard({ job, headingLevel = 3 }) {
  const Heading = `h${headingLevel}`;
  const salary = jobSalary(job);
  const meta = [job.company.name, jobPlace(job), job.work_mode !== 'remote' ? job.work_mode_label : null, job.employment_type_label]
    .filter(Boolean)
    .join(' · ');

  return (
    <article className={styles.card}>
      <CompanyMark company={job.company} />
      <div className={styles.body}>
        <Heading className={styles.title}>
          {/* The whole card is clickable through this link's ::after overlay. */}
          <Link to={`/jobs/${job.slug}`} className={styles.link}>
            {job.title}
          </Link>
        </Heading>
        <p className={styles.meta}>{meta}</p>
        <p className={salary ? styles.salary : styles.noSalary}>{salary ?? 'Salary not disclosed'}</p>
        {job.excerpt && <p className={styles.excerpt}>{job.excerpt}</p>}
        <p className={styles.dateline}>{formatDateline(job)}</p>
      </div>
      {/* Above the card-wide link overlay, so it stays clickable. */}
      <div className={styles.save}>
        <SaveJobButton job={job} />
      </div>
    </article>
  );
}
