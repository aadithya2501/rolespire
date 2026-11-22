import { Link, NavLink } from 'react-router';
import { Button, Icon, Skeleton } from '@/components';
import { APP_NAME } from '@/config';
import { useAuth } from '@/features/auth/AuthProvider';
import { UserMenu } from '@/features/auth/components/UserMenu';
import { useTheme } from '@/hooks/useTheme';
import styles from './SiteHeader.module.scss';

const navClass = ({ isActive }) => [styles.navLink, isActive && styles.active].filter(Boolean).join(' ');

function AccountActions() {
  const { status } = useAuth();

  if (status === 'loading') return <Skeleton width="7rem" height="2.25rem" radius="999px" />;
  if (status === 'authenticated') return <UserMenu />;

  return (
    <>
      <Button to="/login" variant="ghost" size="sm" className={styles.signIn}>
        Sign in
      </Button>
      <Button to="/register" size="sm">
        Get started
      </Button>
    </>
  );
}

export function SiteHeader() {
  const { theme, toggleTheme } = useTheme();
  const nextTheme = theme === 'dark' ? 'light' : 'dark';

  return (
    <header className={styles.header}>
      <div className={`container ${styles.inner}`}>
        <Link to="/" className={styles.brand} aria-label={`${APP_NAME} home`}>
          <span className={styles.mark} aria-hidden="true">
            H
          </span>
          {APP_NAME}
        </Link>

        <nav aria-label="Primary" className={styles.nav}>
          <NavLink to="/jobs" className={navClass}>
            Find jobs
          </NavLink>
          <NavLink to="/employers" className={navClass}>
            For employers
          </NavLink>
        </nav>

        <div className={styles.actions}>
          <button
            type="button"
            className={styles.themeToggle}
            onClick={toggleTheme}
            aria-label={`Switch to ${nextTheme} theme`}
          >
            <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={18} />
          </button>
          <AccountActions />
        </div>
      </div>
    </header>
  );
}
