import { Link, Outlet } from 'react-router';
import { APP_NAME } from '@/config';
import styles from './AuthLayout.module.scss';

/**
 * Split-screen shell for sign-in flows: form on the left, editorial panel
 * (pure CSS, no images) on the right from the `lg` breakpoint.
 */
export function AuthLayout() {
  return (
    <div className={styles.layout}>
      <a href="#auth-main" className="skip-link">
        Skip to content
      </a>

      <div className={styles.formSide}>
        <Link to="/" className={styles.brand}>
          <span className={styles.mark} aria-hidden="true">
            H
          </span>
          {APP_NAME}
        </Link>

        <main id="auth-main" className={styles.main}>
          <Outlet />
        </main>

        <p className={styles.legal}>© {new Date().getFullYear()} {APP_NAME}</p>
      </div>

      <aside className={styles.panel} aria-hidden="true">
        <div className={styles.panelContent}>
          <p className={styles.statement}>Jobs across India, by city, pay and how you work</p>
          <ul className={styles.stats} role="list">
            <li>
              <strong>Any currency</strong>
              <span>Salaries in rupees or what the job pays in</span>
            </li>
            <li>
              <strong>One profile</strong>
              <span>Upload your resume once</span>
            </li>
            <li>
              <strong>Clear status</strong>
              <span>From applied to offer</span>
            </li>
          </ul>
        </div>
      </aside>
    </div>
  );
}
