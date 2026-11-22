import { Button } from '@/components';
import styles from './Placeholder.module.scss';
import { usePageTitle } from '@/hooks/usePageTitle';

export function NotFoundPage() {
  usePageTitle('Page not found');
  return (
    <section className={`container ${styles.wrap}`}>
      <p className={styles.kicker}>404</p>
      <h1>This page took a different job.</h1>
      <p className={styles.muted}>The page you are looking for does not exist or has moved.</p>
      <Button to="/jobs" iconEnd="arrowRight">
        Browse jobs
      </Button>
    </section>
  );
}
