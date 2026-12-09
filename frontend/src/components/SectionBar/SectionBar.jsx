import { Link, NavLink, useLocation } from 'react-router';
import styles from './SectionBar.module.scss';

/**
 * The bar under the site header in signed-in areas (employer, job seeker):
 * area name, section links and an optional main action.
 *
 * A link's `also` lists other path prefixes that belong to its section
 * (e.g. an application's detail page belongs to "Applications").
 *
 * @param {{ kicker: string, title: string, label: string,
 *           links: { to: string, label: string, end?: boolean, also?: string[] }[], action?: React.ReactNode }} props
 */
export function SectionBar({ kicker, title, label, links, action }) {
  const { pathname } = useLocation();

  return (
    <div className={styles.bar}>
      <div className={`container ${styles.inner}`}>
        <div className={styles.identity}>
          <p className={styles.kicker}>{kicker}</p>
          <p className={styles.title}>{title}</p>
        </div>

        <nav aria-label={label} className={styles.nav}>
          {links.map((link) =>
            // NavLink only knows its own path, so a page inside the section is
            // marked here (styled and announced as the current page).
            link.also?.some((prefix) => pathname.startsWith(prefix)) ? (
              <Link key={link.to} to={link.to} aria-current="page" className={`${styles.link} ${styles.active}`}>
                {link.label}
              </Link>
            ) : (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.end}
                className={({ isActive }) => [styles.link, isActive && styles.active].filter(Boolean).join(' ')}
              >
                {link.label}
              </NavLink>
            ),
          )}
        </nav>

        {action && <div className={styles.action}>{action}</div>}
      </div>
    </div>
  );
}
