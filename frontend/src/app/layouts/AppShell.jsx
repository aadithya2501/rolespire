import { useState } from 'react';
import { matchPath, NavLink, useLocation, useMatches } from 'react-router';
import { Button, Icon, Sheet } from '@/components';
import { useAuth } from '@/features/auth/AuthProvider';
import { initials } from '@/features/auth/components/UserMenu';
import { VerifyEmailBanner } from '@/features/auth/components/VerifyEmailBanner';
import { useSignOut } from '@/features/auth/useSignOut';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { useTheme } from '@/hooks/useTheme';
import { InstallAppButton } from '@/app/install/InstallAppButton';
import { navFor } from './navigation';
import { Logo } from './SiteHeader';
import styles from './AppShell.module.scss';

const DESKTOP = '(min-width: 64rem)';

const railClass = ({ isActive }) => [styles.railItem, isActive && styles.current].filter(Boolean).join(' ');
const tabClass = ({ isActive }) => [styles.tab, isActive && styles.current].filter(Boolean).join(' ');

function ThemeToggle({ className }) {
  const { theme, toggleTheme } = useTheme();
  const next = theme === 'dark' ? 'light' : 'dark';
  return (
    <button type="button" className={className} onClick={toggleTheme} aria-label={`Switch to ${next} theme`}>
      <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
    </button>
  );
}

/**
 * The signed-in shell for both roles (spec 6.1): a 232px rail on desktop
 * (≥ 1024px); a top bar and four bottom tabs below that. Only one "Main"
 * navigation is rendered at a time. Routes can hide the tabs with
 * `handle: { hideTabs: true }` (the phone job page shows its Apply bar there).
 *
 * @param {{ children: React.ReactNode, subtitle?: string, showAction?: boolean }} props
 *   subtitle: under the name in the rail (company name for employers);
 *   showAction: false hides "Post a job" (no company yet).
 */
export function AppShell({ children, subtitle, showAction = true }) {
  const { user } = useAuth();
  const leave = useSignOut();
  const { pathname } = useLocation();
  const isDesktop = useMediaQuery(DESKTOP);
  const hideTabs = useMatches().some((match) => match.handle?.hideTabs);
  const [moreOpen, setMoreOpen] = useState(false);

  const nav = navFor(user.role);
  const action = showAction ? nav.action : undefined;
  const inMore = nav.more.some((item) => matchPath({ path: item.to, end: false }, pathname));

  function signOut() {
    setMoreOpen(false);
    return leave();
  }

  const content = (
    <main id="main" className={styles.main}>
      <VerifyEmailBanner />
      {children}
    </main>
  );

  if (isDesktop) {
    return (
      <div className={styles.desktop}>
        <a href="#main" className="skip-link">
          Skip to content
        </a>
        <aside className={styles.rail}>
          <Logo className={styles.logo} />
          <nav aria-label="Main" className={styles.railNav}>
            {nav.rail.map((item) => (
              <NavLink key={item.to} to={item.to} end={item.end} className={railClass}>
                <Icon name={item.icon} />
                {item.label}
              </NavLink>
            ))}
          </nav>
          {action && (
            <Button to={action.to} iconStart="plus" block className={styles.action}>
              {action.label}
            </Button>
          )}
          <div className={styles.account}>
            <div className={styles.who}>
              <span className={styles.avatar} aria-hidden="true">
                {initials(user.name)}
              </span>
              <span className={styles.whoText}>
                <strong>{user.name}</strong>
                <span>{subtitle ?? user.role_label}</span>
              </span>
            </div>
            <div className={styles.accountRow}>
              <NavLink to="/account" className={styles.accountLink}>
                Account
              </NavLink>
              <button type="button" className={styles.accountLink} onClick={signOut}>
                Sign out
              </button>
              <ThemeToggle className={styles.iconButton} />
            </div>
            <InstallAppButton className={styles.accountLink} icon />
          </div>
        </aside>
        {content}
      </div>
    );
  }

  return (
    <div className={[styles.phone, !hideTabs && styles.withTabs].filter(Boolean).join(' ')}>
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <header className={styles.topBar}>
        <Logo />
        <div className={styles.topActions}>
          <ThemeToggle className={styles.iconButton} />
          {action && (
            <Button to={action.to} size="sm" iconStart="plus">
              {action.label}
            </Button>
          )}
        </div>
      </header>

      {content}

      {!hideTabs && (
        <nav aria-label="Main" className={styles.tabs}>
          {nav.tabs.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.end} className={tabClass}>
              <Icon name={item.icon} />
              <span>{item.label}</span>
            </NavLink>
          ))}
          <button
            type="button"
            className={[styles.tab, inMore && styles.current].filter(Boolean).join(' ')}
            aria-haspopup="dialog"
            aria-expanded={moreOpen}
            onClick={() => setMoreOpen(true)}
          >
            <Icon name={nav.moreTab.icon} />
            <span>{nav.moreTab.label}</span>
          </button>
        </nav>
      )}

      <Sheet open={moreOpen} title={user.name} onClose={() => setMoreOpen(false)}>
        <ul className={styles.moreList}>
          {nav.more.map((item) => (
            <li key={item.to}>
              <NavLink to={item.to} className={styles.moreLink} onClick={() => setMoreOpen(false)}>
                <Icon name={item.icon} />
                {item.label}
              </NavLink>
            </li>
          ))}
          <InstallAppButton className={styles.moreLink} icon listItem />
          <li>
            <button type="button" className={styles.moreLink} onClick={signOut}>
              <Icon name="logOut" />
              Sign out
            </button>
          </li>
        </ul>
      </Sheet>
    </div>
  );
}
