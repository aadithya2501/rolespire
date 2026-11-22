import { Button } from '@/components';
import styles from './Placeholder.module.scss';

/** Temporary page for routes scheduled in a later roadmap phase. */
export function ComingSoon({ title, phase, children }) {
  return (
    <section className={`container ${styles.wrap}`}>
      <p className={styles.kicker}>Coming in Phase {phase}</p>
      <h1>{title}</h1>
      {children}
      <Button to="/" variant="secondary">
        Back to home
      </Button>
    </section>
  );
}
