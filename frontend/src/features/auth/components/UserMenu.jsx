import { DropdownMenu, Icon } from '@/components';
import { useAuth } from '../AuthProvider';
import { dashboardPath } from '../roles';
import { useSignOut } from '../useSignOut';
import styles from './UserMenu.module.scss';

export function initials(name = '') {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? parts.at(-1)[0] : '')).toUpperCase() || '?';
}

/** Avatar button with the account menu (Dashboard, Sign out). */
export function UserMenu() {
  const { user } = useAuth();
  const handleSignOut = useSignOut();

  return (
    <DropdownMenu
      label={`Account menu for ${user.name}`}
      triggerClassName={styles.trigger}
      trigger={
        <>
          <span className={styles.avatar} aria-hidden="true">
            {initials(user.name)}
          </span>
          <Icon name="chevronDown" size={16} className={styles.chevron} />
        </>
      }
      header={
        <>
          <p className={styles.name}>{user.name}</p>
          <p className={styles.meta}>{user.role_label}</p>
        </>
      }
      items={[
        { label: 'Dashboard', icon: 'grid', to: dashboardPath(user.role) },
        { label: 'Account', icon: 'user', to: '/account' },
        { label: 'Sign out', icon: 'logOut', onSelect: handleSignOut },
      ]}
    />
  );
}
