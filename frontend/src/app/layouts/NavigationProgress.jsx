import { useEffect, useState } from 'react';
import { useNavigation } from 'react-router';
import styles from './Essentials.module.scss';

/** Below this, a page change is quick enough to need no indicator. */
const DELAY = 150;

/**
 * A thin peacock bar at the top while a page loads (for example a section's
 * code the first time it opens). Waits briefly so quick changes don't flash.
 */
export function NavigationProgress() {
  const busy = useNavigation().state !== 'idle';
  const [shown, setShown] = useState(false);

  useEffect(() => {
    if (!busy) return undefined;
    const timer = setTimeout(() => setShown(true), DELAY);
    return () => {
      clearTimeout(timer);
      setShown(false);
    };
  }, [busy]);

  if (!busy || !shown) return null;
  return <div className={styles.progress} role="progressbar" aria-label="Loading page" />;
}
