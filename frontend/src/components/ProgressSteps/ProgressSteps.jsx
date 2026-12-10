import styles from './ProgressSteps.module.scss';

const STEPS = ['Applied', 'Review', 'Interview', 'Offer'];

/** Which of the four steps a status is at; -1 for end states (hired, not selected, withdrawn). */
export function stageIndex(status) {
  return { submitted: 0, reviewing: 1, shortlisted: 1, interview: 2, offered: 3 }[status] ?? -1;
}

/**
 * An application's progress as four segments: Applied → Review → Interview → Offer.
 * End states draw nothing; callers show the status badge instead.
 * @param {{ status: string, showLabels?: boolean }} props
 */
export function ProgressSteps({ status, showLabels = true }) {
  const current = stageIndex(status);
  if (current < 0) return null;

  return (
    <ol className={[styles.steps, !showLabels && styles.compact].filter(Boolean).join(' ')} aria-label="Application progress">
      {STEPS.map((label, index) => (
        <li
          key={label}
          className={styles.step}
          data-done={index < current || undefined}
          data-reached={index <= current || undefined}
          aria-current={index === current ? 'step' : undefined}
        >
          <span className={styles.label}>{label}</span>
        </li>
      ))}
    </ol>
  );
}
