import { useEffect } from 'react';
import { ApplyPanel } from './ApplyPanel';
import { SaveJobButton } from './SaveJobButton';
import { ShareButton } from './ShareButton';
import styles from './JobActionsBar.module.scss';

/** Room the bar takes at the bottom of the screen (its height plus the iPhone home bar). */
const BAR_SPACE = 'calc(4.75rem + env(safe-area-inset-bottom))';

/**
 * The phone job page's Save · Share · Apply bar, fixed at the bottom where the tabs
 * would be (spec 6.1, sample 02). While it is shown, focused elements scroll
 * clear of it (WCAG 2.4.11) and toasts sit above it.
 *
 * @param {{ job: object, viewerApplication: object|null }} props
 */
export function JobActionsBar({ job, viewerApplication }) {
  useEffect(() => {
    const root = document.documentElement;
    root.style.scrollPaddingBottom = BAR_SPACE;
    root.style.setProperty('--bottom-bar', BAR_SPACE);
    return () => {
      root.style.scrollPaddingBottom = '';
      root.style.removeProperty('--bottom-bar');
    };
  }, []);

  return (
    <div role="region" aria-label="Job actions" className={styles.bar}>
      {/* Always rendered: the save button is absent for employers and while the session loads. */}
      <div className={styles.save}>
        <SaveJobButton job={job} />
      </div>
      <div className={styles.share}>
        <ShareButton job={job} />
      </div>
      <div className={styles.main}>
        <ApplyPanel key={job.id} job={job} viewerApplication={viewerApplication} compact />
      </div>
    </div>
  );
}
