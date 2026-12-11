import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router';
import { Icon } from '../Icon/Icon';
import styles from './DropdownMenu.module.scss';

const GAP = 8;
const MENU_MIN_WIDTH = 13 * 16; // .menu min-width: 13rem

/**
 * Accessible menu button (WAI-ARIA menu pattern).
 * - Opens on click; focus moves to the first item.
 * - Arrow keys move between items; Escape closes and returns focus.
 * - Closes on outside click or after choosing an item (focus goes back to the button).
 *
 * @param {{
 *   label: string,                  accessible name of the trigger
 *   trigger: React.ReactNode,       visible trigger content
 *   items: { label: string, icon?: string|React.ReactNode, to?: string, href?: string, external?: boolean,
 *            onSelect?: () => void, tone?: 'danger' }[],   external: an href on another site, opened in a new tab
 *   header?: React.ReactNode,       optional non-interactive content above the items
 *   triggerClassName?: string,
 *   floating?: boolean,             draw the menu on top of the page at fixed coordinates, so a
 *                                   scrolling container (the applicant board) can't cut it off
 * }} props
 */
export function DropdownMenu({ label, trigger, items, header, triggerClassName = '', floating = false }) {
  const [isOpen, setIsOpen] = useState(false);
  const [position, setPosition] = useState(null);
  const menuId = useId();
  const rootRef = useRef(null);
  const buttonRef = useRef(null);
  const menuRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return undefined;

    menuRef.current?.querySelector('[role="menuitem"]')?.focus();

    function onPointerDown(event) {
      // A floating menu lives outside the root; clicks in it are still inside.
      if (!rootRef.current?.contains(event.target) && !menuRef.current?.contains(event.target)) setIsOpen(false);
    }
    function onKeyDown(event) {
      if (event.key === 'Escape') {
        setIsOpen(false);
        buttonRef.current?.focus();
      }
    }
    // A floating menu is placed once: close it rather than leave it behind.
    function onMove(event) {
      if (!menuRef.current?.contains(event.target)) setIsOpen(false);
    }

    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    if (floating) {
      window.addEventListener('scroll', onMove, true);
      window.addEventListener('resize', onMove);
    }
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('scroll', onMove, true);
      window.removeEventListener('resize', onMove);
    };
  }, [isOpen, floating]);

  /** Fixed coordinates: under the button, or above it when there's no room below; on screen. */
  function place() {
    const rect = buttonRef.current.getBoundingClientRect();
    const estimated = items.length * 44 + 2 * GAP + (header ? 56 : 0);
    const below = window.innerHeight - rect.bottom - GAP;
    const vertical =
      below >= estimated || below >= rect.top
        ? { top: rect.bottom + GAP, maxHeight: Math.max(below - GAP, 120) }
        : { bottom: window.innerHeight - rect.top + GAP, maxHeight: Math.max(rect.top - 2 * GAP, 120) };
    const horizontal = rect.right >= MENU_MIN_WIDTH + GAP ? { right: window.innerWidth - rect.right } : { left: GAP };
    return { position: 'fixed', ...vertical, ...horizontal };
  }

  function toggle() {
    if (floating && !isOpen) setPosition(place());
    setIsOpen((open) => !open);
  }

  function onMenuKeyDown(event) {
    const keys = ['ArrowDown', 'ArrowUp', 'Home', 'End'];
    if (!keys.includes(event.key)) return;
    event.preventDefault();

    const elements = [...menuRef.current.querySelectorAll('[role="menuitem"]')];
    const index = elements.indexOf(document.activeElement);
    const last = elements.length - 1;
    const next = {
      ArrowDown: index === last ? 0 : index + 1,
      ArrowUp: index <= 0 ? last : index - 1,
      Home: 0,
      End: last,
    }[event.key];
    elements[next]?.focus();
  }

  function select(item) {
    // Back to the button first, so anything that opens next (a dialog)
    // returns focus there when it closes.
    buttonRef.current?.focus();
    setIsOpen(false);
    item.onSelect?.();
  }

  const menu = isOpen && (
    <div
      id={menuId}
      ref={menuRef}
      className={[styles.menu, floating && styles.floating].filter(Boolean).join(' ')}
      style={floating && position ? position : undefined}
      role="menu"
      aria-label={label}
      onKeyDown={onMenuKeyDown}
    >
      {header && <div className={styles.header}>{header}</div>}
      {items.map((item) => {
        const className = [styles.item, item.tone === 'danger' && styles.danger].filter(Boolean).join(' ');
        const content = (
          <>
            {typeof item.icon === 'string' ? <Icon name={item.icon} size={16} /> : item.icon}
            {item.label}
          </>
        );

        // href: a plain link outside the app, e.g. a file download; external ones open in a new tab.
        if (item.href) {
          const newTab = item.external ? { target: '_blank', rel: 'noopener noreferrer' } : {};
          return (
            <a key={item.label} href={item.href} role="menuitem" className={className} onClick={() => select(item)} {...newTab}>
              {content}
            </a>
          );
        }

        return item.to ? (
          <Link key={item.label} to={item.to} role="menuitem" className={className} onClick={() => select(item)}>
            {content}
          </Link>
        ) : (
          <button key={item.label} type="button" role="menuitem" className={className} onClick={() => select(item)}>
            {content}
          </button>
        );
      })}
    </div>
  );

  return (
    <div className={styles.root} ref={rootRef}>
      <button
        ref={buttonRef}
        type="button"
        className={triggerClassName || styles.trigger}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-controls={isOpen ? menuId : undefined}
        aria-label={label}
        onClick={toggle}
      >
        {trigger}
      </button>

      {menu && (floating ? createPortal(menu, document.body) : menu)}
    </div>
  );
}
