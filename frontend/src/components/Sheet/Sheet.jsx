import { useId } from 'react';
import { Icon } from '../Icon/Icon';
import { useModalDialog } from '../useModalDialog';
import styles from './Sheet.module.scss';

/**
 * Panel that slides up from the bottom on small screens (filters on mobile).
 * Built on <dialog>, which traps focus and closes on Escape.
 */
export function Sheet({ open, title, onClose, footer, children }) {
  const ref = useModalDialog(open);
  const titleId = useId();

  return (
    <dialog
      ref={ref}
      className={styles.sheet}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => event.target === ref.current && onClose()}
    >
      {open && (
        <div className={styles.inner}>
          <header className={styles.header}>
            <h2 id={titleId}>{title}</h2>
            <button type="button" className={styles.close} aria-label="Close" onClick={onClose}>
              <Icon name="x" size={18} />
            </button>
          </header>
          <div className={styles.body}>{children}</div>
          {footer && <footer className={styles.footer}>{footer}</footer>}
        </div>
      )}
    </dialog>
  );
}
