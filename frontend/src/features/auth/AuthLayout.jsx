import { useEffect } from 'react';
import { preloadSignedInShell } from '@/app/layouts/ShellSwitch';
import { Outlet } from 'react-router';
import { Logo } from '@/app/layouts/SiteHeader';
import { PayLine } from '@/components';
import { APP_NAME } from '@/config';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import styles from './AuthLayout.module.scss';

/** A job as the cards show it, for the side panel (decorative, not a link). */
const EXAMPLE = {
  title: 'Senior React Developer',
  meta: 'Kaveri Labs · Bengaluru · Hybrid',
  salary: { min: 1800000, max: 2800000, currency: 'INR', period: 'year' },
};

/**
 * Sign-in flows (spec 6.2, sample 03): the form on the left and, from 1024px,
 * a peacock panel with the product's promise and an example card. Phones get
 * the form alone.
 */
export function AuthLayout() {
  const isDesktop = useMediaQuery('(min-width: 64rem)');

  // Signing in or up leads into the signed-in layout: have it ready.
  useEffect(() => preloadSignedInShell(), []);

  return (
    <div className={styles.layout}>
      <a href="#auth-main" className="skip-link">
        Skip to content
      </a>

      <div className={styles.formSide}>
        <Logo className={styles.brand} />

        <main id="auth-main" className={styles.main}>
          <Outlet />
        </main>

        <p className={styles.legal}>© {new Date().getFullYear()} {APP_NAME}</p>
      </div>

      {isDesktop && (
        <aside className={styles.panel} aria-hidden="true">
          <div className={styles.panelContent}>
            <p className={styles.statement}>The salary is on the card, not hidden in an interview.</p>
            <div className={styles.card}>
              <PayLine job={EXAMPLE} />
              <p className={styles.cardTitle}>{EXAMPLE.title}</p>
              <p className={styles.cardMeta}>{EXAMPLE.meta}</p>
              <span className={styles.badge}>Pay shown by employer</span>
            </div>
          </div>
        </aside>
      )}
    </div>
  );
}
