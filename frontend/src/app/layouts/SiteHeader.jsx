import { Suspense, useState } from 'react';
import { Link, NavLink } from 'react-router';
import { InstallAppButton } from '@/app/install/InstallAppButton';
import { lazyComponent } from '@/app/lazyRoute';
import { OptionalBoundary } from '@/app/OptionalBoundary';
import { Button, Icon, Sheet, Skeleton } from '@/components';
import { APP_NAME } from '@/config';
import { useAuth } from '@/features/auth/AuthProvider';
import { dashboardPath } from '@/features/auth/roles';
import { useSignOut } from '@/features/auth/useSignOut';
import { useTheme } from '@/hooks/useTheme';
import styles from './SiteHeader.module.scss';

// Only signed-in people see it here (on public pages): not part of the first load.
const UserMenu = lazyComponent(() => import('@/features/auth/components/UserMenu'), 'UserMenu', { optional: true });

const LINKS = [
  { to: '/jobs', label: 'Find jobs' },
  { to: '/employers', label: 'For employers' },
];

const navClass = ({ isActive }) => [styles.navLink, isActive && styles.active].filter(Boolean).join(' ');

/** The Rolespire logo: peacock mark and wordmark, linking home. Shared with the signed-in shell. */
export function Logo({ className = '' }) {
  return (
    <Link to="/" className={[styles.brand, className].filter(Boolean).join(' ')} aria-label={`${APP_NAME} home`}>
      <span className={styles.mark} aria-hidden="true">
        R
      </span>
      {APP_NAME}
    </Link>
  );
}

/** Sign in + Get started for guests, the account menu when signed in. */
function AccountActions() {
  const { status, user } = useAuth();

  const waiting = <Skeleton width="7rem" height="2.25rem" radius="999px" />;
  if (status === 'loading') return waiting;
  if (status === 'authenticated') {
    return (
      // If the menu can't load, a plain link to the account's own pages (where Sign out is).
      <OptionalBoundary
        fallback={
          <Button to={dashboardPath(user.role)} variant="ghost" size="sm">
            Your account
          </Button>
        }
      >
        <Suspense fallback={waiting}>
          <UserMenu />
        </Suspense>
      </OptionalBoundary>
    );
  }

  return (
    <span className={styles.guestActions}>
      <Button to="/login" variant="ghost" size="sm">
        Sign in
      </Button>
      <Button to="/register" size="sm">
        Get started
      </Button>
    </span>
  );
}

/**
 * Public top bar (spec 6.1). Desktop: logo, links, theme, Sign in + Get started.
 * Phones: logo, search, theme, and a menu sheet with the links (and, signed in,
 * Dashboard, Account, Sign out). Which set shows is decided in CSS, so there
 * is no flash on load.
 */
export function SiteHeader() {
  const { theme, toggleTheme } = useTheme();
  const { status, user } = useAuth();
  const signOut = useSignOut();
  const [menuOpen, setMenuOpen] = useState(false);
  const nextTheme = theme === 'dark' ? 'light' : 'dark';
  const closeMenu = () => setMenuOpen(false);

  return (
    <header className={styles.header}>
      {/* As wide as the widest page under it (search), so the logo lines up with the content. */}
      <div className={`container container-wide ${styles.inner}`}>
        <Logo />

        <nav aria-label="Primary" className={styles.nav}>
          {LINKS.map((link) => (
            <NavLink key={link.to} to={link.to} className={navClass}>
              {link.label}
            </NavLink>
          ))}
        </nav>

        <div className={styles.actions}>
          <Link to="/jobs" className={`${styles.iconButton} ${styles.phoneOnly}`} aria-label="Search jobs">
            <Icon name="search" />
          </Link>
          <button
            type="button"
            className={styles.iconButton}
            onClick={toggleTheme}
            aria-label={`Switch to ${nextTheme} theme`}
          >
            <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
          </button>
          {/* Desktop only: on phones the account links live in the menu (the bar must fit 320px). */}
          <span className={styles.account}>
            <AccountActions />
          </span>
          <button
            type="button"
            className={`${styles.iconButton} ${styles.phoneOnly}`}
            aria-label="Menu"
            aria-haspopup="dialog"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen(true)}
          >
            <Icon name="menu" />
          </button>
        </div>
      </div>

      <Sheet open={menuOpen} title="Menu" onClose={closeMenu}>
        <ul className={styles.menuList}>
          {LINKS.map((link) => (
            <li key={link.to}>
              <NavLink to={link.to} className={styles.menuLink} onClick={closeMenu}>
                {link.label}
                <Icon name="arrowRight" size={18} />
              </NavLink>
            </li>
          ))}
          {/* After the places to go. */}
          <InstallAppButton className={styles.menuLink} listItem />
        </ul>
        {status === 'authenticated' && (
          <ul className={styles.menuList}>
            <li>
              <Link to={dashboardPath(user.role)} className={styles.menuLink} onClick={closeMenu}>
                Dashboard
                <Icon name="arrowRight" size={18} />
              </Link>
            </li>
            <li>
              <Link to="/account" className={styles.menuLink} onClick={closeMenu}>
                Account
                <Icon name="arrowRight" size={18} />
              </Link>
            </li>
            <li>
              <button
                type="button"
                className={styles.menuLink}
                onClick={() => {
                  closeMenu();
                  signOut();
                }}
              >
                Sign out
                <Icon name="logOut" size={18} />
              </button>
            </li>
          </ul>
        )}
        {status === 'guest' && (
          <div className={styles.menuActions}>
            <Button to="/login" variant="secondary" block onClick={closeMenu}>
              Sign in
            </Button>
            <Button to="/register" block onClick={closeMenu}>
              Get started
            </Button>
          </div>
        )}
      </Sheet>
    </header>
  );
}
