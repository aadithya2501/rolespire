import { useEffect, useId, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { Icon } from '@/components';
import { useAuth } from '../AuthProvider';
import { dashboardPath } from '../roles';
import styles from './UserMenu.module.scss';

function initials(name = '') {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? parts.at(-1)[0] : '')).toUpperCase() || '?';
}

/**
 * Avatar button with a dropdown (Dashboard, Sign out).
 * Closes on Escape, outside click and selection; focus moves into the menu
 * when it opens and back to the button when closed with Escape.
 */
export function UserMenu() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = useState(false);
  const menuId = useId();
  const rootRef = useRef(null);
  const buttonRef = useRef(null);
  const menuRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return undefined;

    menuRef.current?.querySelector('[role="menuitem"]')?.focus();

    function onPointerDown(event) {
      if (!rootRef.current?.contains(event.target)) setIsOpen(false);
    }
    function onKeyDown(event) {
      if (event.key === 'Escape') {
        setIsOpen(false);
        buttonRef.current?.focus();
      }
    }

    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen]);

  function onMenuKeyDown(event) {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    const items = [...menuRef.current.querySelectorAll('[role="menuitem"]')];
    const index = items.indexOf(document.activeElement);
    const next = event.key === 'ArrowDown' ? (index + 1) % items.length : (index - 1 + items.length) % items.length;
    items[next].focus();
  }

  async function handleSignOut() {
    setIsOpen(false);
    // Leave any protected page first; otherwise the route guard would react to
    // the signed-out state by redirecting to /login?next=… instead.
    navigate('/', { replace: true });
    await logout();
  }

  return (
    <div className={styles.root} ref={rootRef}>
      <button
        ref={buttonRef}
        type="button"
        className={styles.trigger}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-controls={menuId}
        aria-label={`Account menu for ${user.name}`}
        onClick={() => setIsOpen((open) => !open)}
      >
        <span className={styles.avatar} aria-hidden="true">
          {initials(user.name)}
        </span>
        <Icon name="chevronDown" size={16} className={styles.chevron} />
      </button>

      {isOpen && (
        <div id={menuId} ref={menuRef} className={styles.menu} role="menu" onKeyDown={onMenuKeyDown}>
          <div className={styles.identity}>
            <p className={styles.name}>{user.name}</p>
            <p className={styles.meta}>{user.role_label}</p>
          </div>
          <Link
            to={dashboardPath(user.role)}
            role="menuitem"
            className={styles.item}
            onClick={() => setIsOpen(false)}
          >
            <Icon name="grid" size={16} /> Dashboard
          </Link>
          <button type="button" role="menuitem" className={styles.item} onClick={handleSignOut}>
            <Icon name="logOut" size={16} /> Sign out
          </button>
        </div>
      )}
    </div>
  );
}
