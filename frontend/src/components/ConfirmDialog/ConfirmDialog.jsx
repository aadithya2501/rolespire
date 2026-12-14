import { useId } from 'react';
import { Button } from '../Button/Button';
import { useModalDialog } from '../useModalDialog';
import styles from './ConfirmDialog.module.scss';

/**
 * Modal confirmation built on the native <dialog> element, which provides
 * focus trapping, Escape-to-close and an inert background for free; focus goes
 * back to what opened it when it closes.
 *
 * @param {{ open: boolean, title: string, children?: React.ReactNode, confirmLabel: string,
 *           tone?: 'primary'|'danger', isBusy?: boolean, onConfirm: () => void, onCancel: () => void }} props
 */
export function ConfirmDialog({
  open,
  title,
  children,
  confirmLabel,
  cancelLabel = 'Cancel',
  tone = 'primary',
  isBusy = false,
  onConfirm,
  onCancel,
}) {
  const dialogRef = useModalDialog(open);
  const titleId = useId();

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault(); // keep React in control of `open`
        if (!isBusy) onCancel();
      }}
      onClick={(event) => {
        // Clicking the backdrop (the dialog element itself) cancels.
        if (event.target === dialogRef.current && !isBusy) onCancel();
      }}
    >
      {open && (
        <div className={styles.body}>
          <h2 id={titleId} className={styles.title}>
            {title}
          </h2>
          {children && <div className={styles.content}>{children}</div>}
          <div className={styles.actions}>
            <Button variant="secondary" onClick={onCancel} disabled={isBusy}>
              {cancelLabel}
            </Button>
            <Button variant={tone === 'danger' ? 'danger' : 'primary'} onClick={onConfirm} isLoading={isBusy}>
              {confirmLabel}
            </Button>
          </div>
        </div>
      )}
    </dialog>
  );
}
