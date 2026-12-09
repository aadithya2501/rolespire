import { useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router';
import { Icon } from '../Icon/Icon';
import styles from './DropdownMenu.module.scss';

/**
 * Accessible menu button (WAI-ARIA menu pattern).
 * - Opens on click; focus moves to the first item.
 * - Arrow keys move between items; Escape closes and returns focus.
 * - Closes on outside click or after choosing an item.
 *
 * @param {{
 *   label: string,                  accessible name of the trigger
 *   trigger: React.ReactNode,       visible trigger content
 *   items: { label: string, icon?: string, to?: string, href?: string, onSelect?: () => void, tone?: 'danger' }[],
 *   header?: React.ReactNode,       optional non-interactive content above the items
 *   triggerClassName?: string,
 * }} props
 */
export function DropdownMenu({ label, trigger, items, header, triggerClassName = '' }) {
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
    setIsOpen(false);
    item.onSelect?.();
  }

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
        onClick={() => setIsOpen((open) => !open)}
      >
        {trigger}
      </button>

      {isOpen && (
        <div id={menuId} ref={menuRef} className={styles.menu} role="menu" aria-label={label} onKeyDown={onMenuKeyDown}>
          {header && <div className={styles.header}>{header}</div>}
          {items.map((item) => {
            const className = [styles.item, item.tone === 'danger' && styles.danger].filter(Boolean).join(' ');
            const content = (
              <>
                {item.icon && <Icon name={item.icon} size={16} />}
                {item.label}
              </>
            );

            // href: a plain link outside the app, e.g. a file download.
            if (item.href) {
              return (
                <a key={item.label} href={item.href} role="menuitem" className={className} onClick={() => select(item)}>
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
      )}
    </div>
  );
}
