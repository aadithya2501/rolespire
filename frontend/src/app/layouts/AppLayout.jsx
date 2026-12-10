import { Outlet } from 'react-router';
import { VerifyEmailBanner } from '@/features/auth/components/VerifyEmailBanner';
import { SiteFooter } from './SiteFooter';
import { SiteHeader } from './SiteHeader';
import styles from './AppLayout.module.scss';

/** Public shell: header, page content, footer. */
export function AppLayout() {
  return (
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
  );
}
