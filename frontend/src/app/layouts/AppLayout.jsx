import { Outlet } from 'react-router';
import { VerifyEmailBanner } from '@/features/auth/components/VerifyEmailBanner';
import { SavedJobsProvider } from '@/features/jobs/SavedJobsProvider';
import { SiteFooter } from './SiteFooter';
import { SiteHeader } from './SiteHeader';
import styles from './AppLayout.module.scss';

/** Public shell: header, page content, footer. */
export function AppLayout() {
  return (
    <SavedJobsProvider>
      <div className={styles.shell}>
        <a href="#main" className="skip-link">
          Skip to content
        </a>
        <SiteHeader />
        <VerifyEmailBanner />
        <main id="main" className={styles.main}>
          <Outlet />
        </main>
        <SiteFooter />
      </div>
    </SavedJobsProvider>
  );
}
