import { Suspense, useMemo } from 'react';
import { Link } from 'react-router';
import { lazyComponent } from '@/app/lazyRoute';
import { OptionalBoundary } from '@/app/OptionalBoundary';
import { Badge, PayLine } from '@/components';
import { formatDateline } from '@/lib/format';
import { jobPlace } from '@/lib/locations';
import { sanitizeHtml } from '@/lib/sanitizeHtml';
import { ApplyPanel } from './ApplyPanel';
import { CompanyMark } from './CompanyMark';
import { SaveJobButton } from './SaveJobButton';
import { ShareButton } from './ShareButton';
import styles from './JobDetails.module.scss';

// The report link sits at the very end of the details: it loads just after the page
// appears, outside the first-load budget. Optional: if it can't load, the page stays.
const ReportJob = lazyComponent(() => import('./ReportJob'), 'ReportJob', { optional: true });

/**
 * One job, pay first (spec 6.2, samples 01/02): company, title, the pay with
 * "Pay shown by employer", Apply + Save, key facts, the description and skills.
 * The job page (variant "page") uses an h1; the search pane ("pane") an h2.
 *
 * On phones the job page leaves the actions out (`showActions` false) and
 * shows them in a bar at the bottom instead.
 *
 * @param {{ job: object, viewerApplication?: object|null, viewerReported?: boolean, viewerIsOwner?: boolean,
 *   variant?: 'page'|'pane', showActions?: boolean }} props
 */
export function JobDetails({
  job,
  viewerApplication = null,
  viewerReported = false,
  viewerIsOwner = false,
  variant = 'page',
  showActions = true,
}) {
  const Title = variant === 'page' ? 'h1' : 'h2';
  const Section = variant === 'page' ? 'h2' : 'h3';

  // The server already sanitised this; cleaning it again here means a bug in
  // one place can't turn into script injection on its own.
  const rawDescription = job.description ?? '';
  const description = useMemo(() => (rawDescription ? sanitizeHtml(rawDescription) : ''), [rawDescription]);

  const facts = [
    ['Work mode', job.work_mode_label],
    ['Experience', job.experience_level_label],
    ['Job type', job.employment_type_label],
    ['Location', jobPlace(job)],
    ['Industry', job.industry?.name],
  ].filter(([, value]) => value);

  return (
    <article className={[styles.details, styles[variant]].join(' ')}>
      <header className={styles.head}>
        <div className={styles.company}>
          <CompanyMark company={job.company} />
          <div>
            <Link to={`/companies/${job.company.slug}`} className={styles.companyName}>
              {job.company.name}
            </Link>
            <p className={styles.dateline}>{formatDateline(job)}</p>
          </div>
        </div>
        {/* In the pane, focus can be moved here (choosing the open job again). */}
        <Title className={styles.title} tabIndex={variant === 'pane' ? -1 : undefined}>
          {job.title}
        </Title>
        <div className={styles.payline}>
          <PayLine job={job} size="lg" />
          {job.salary && <Badge tone="signature">Pay shown by employer</Badge>}
        </div>
      </header>

      {showActions && (
        <div className={styles.actions}>
          <ApplyPanel key={job.id} job={job} viewerApplication={viewerApplication} />
          <SaveJobButton job={job} variant="full" />
          <ShareButton job={job} variant="full" />
        </div>
      )}

      <dl className={styles.facts}>
        {facts.map(([label, value]) => (
          <div key={label} className={styles.fact}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>

      {description ? (
        <div className={styles.prose} dangerouslySetInnerHTML={{ __html: description }} />
      ) : (
        <p className={styles.muted}>No description provided.</p>
      )}

      {job.skills?.length > 0 && (
        <section aria-labelledby={`skills-${job.id}`} className={styles.skills}>
          <Section id={`skills-${job.id}`}>Skills</Section>
          <ul role="list">
            {job.skills.map((skill) => (
              <li key={skill}>{skill}</li>
            ))}
          </ul>
        </section>
      )}

      <OptionalBoundary>
        <Suspense fallback={null}>
          <ReportJob key={job.id} job={job} viewerReported={viewerReported} viewerIsOwner={viewerIsOwner} />
        </Suspense>
      </OptionalBoundary>
    </article>
  );
}
