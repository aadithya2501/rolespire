import { Link } from 'react-router';
import { PayLine } from '@/components';
import { jobPlace } from '@/lib/locations';
import { SaveJobButton } from './SaveJobButton';
import styles from './JobCard.module.scss';

const DAY = 86_400_000;

/** Published in the last 24 hours. */
export function isNewToday(job, now = Date.now()) {
  if (!job.published_at) return false;
  const age = now - new Date(job.published_at).getTime();
  return age >= 0 && age < DAY;
}

/**
 * One job, pay first (spec 6.1a): the pay line, the title, company · place ·
 * work mode, up to two tags, and the save button in the corner. The whole
 * card is one link. With `onSelect` (the desktop split view) a plain click
 * selects the job instead of leaving the list; modified clicks still open it.
 *
 * @param {{ job: object, headingLevel?: number, selected?: boolean, onSelect?: (job: object) => void,
 *   extraTag?: string }} props  extraTag: one more tag, e.g. "Matches React" on the seeker home
 */
export function JobCard({ job, headingLevel = 3, selected = false, onSelect, extraTag }) {
  const Heading = `h${headingLevel}`;
  // jobPlace already says "Remote" for remote jobs.
  const meta = [job.company.name, jobPlace(job), job.work_mode !== 'remote' ? job.work_mode_label : null]
    .filter(Boolean)
    .join(' · ');

  function handleClick(event) {
    if (!onSelect || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    onSelect(job);
  }

  return (
    <article className={[styles.card, selected && styles.selected].filter(Boolean).join(' ')}>
      <PayLine job={job} className={styles.pay} />
      <Heading className={styles.title}>
        {/* The whole card is clickable through this link's ::after overlay. */}
        <Link
          to={`/jobs/${job.slug}`}
          className={styles.link}
          onClick={handleClick}
          aria-current={selected ? 'true' : undefined}
        >
          {job.title}
        </Link>
      </Heading>
      <p className={styles.meta}>{meta}</p>
      <ul className={styles.tags} role="list">
        {isNewToday(job) && <li className={styles.new}>New today</li>}
        {job.employment_type_label && <li>{job.employment_type_label}</li>}
        {extraTag && <li>{extraTag}</li>}
      </ul>
      {/* Above the card-wide link overlay, so it stays clickable. */}
      <div className={styles.save}>
        <SaveJobButton job={job} />
      </div>
    </article>
  );
}
