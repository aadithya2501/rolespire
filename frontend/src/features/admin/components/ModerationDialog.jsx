import { useState } from 'react';
import { ConfirmDialog, TextareaField } from '@/components';

const MIN = 10;
const MAX = 500;

/**
 * Confirms an admin decision and asks for its reason (10–500 characters), which
 * goes into the record (and, for removals and suspensions, the email).
 *
 * @param {{ open: boolean, title: string, description: React.ReactNode, confirmLabel: string,
 *   tone?: 'primary'|'danger', reasonHint?: string, onConfirm: (reason: string) => Promise<void>,
 *   onCancel: () => void }} props
 */
export function ModerationDialog({ open, title, description, confirmLabel, tone = 'primary', reasonHint, onConfirm, onCancel }) {
  const [reason, setReason] = useState('');
  const [error, setError] = useState(null);
  const [isBusy, setIsBusy] = useState(false);

  function close() {
    setReason('');
    setError(null);
    onCancel();
  }

  async function confirm() {
    const text = reason.trim();
    if (text.length < MIN) {
      setError(`Give a reason of at least ${MIN} characters.`);
      return;
    }
    setIsBusy(true);
    setError(null);
    try {
      await onConfirm(text);
      setReason('');
    } catch (err) {
      setError(err.fieldError?.('reason') ?? err.message);
    } finally {
      setIsBusy(false);
    }
  }

  return (
    <ConfirmDialog
      open={open}
      title={title}
      confirmLabel={confirmLabel}
      tone={tone}
      isBusy={isBusy}
      onConfirm={confirm}
      onCancel={close}
    >
      <p>{description}</p>
      <TextareaField
        label="Reason"
        hint={reasonHint}
        required
        rows={3}
        maxLength={MAX}
        value={reason}
        onChange={(event) => setReason(event.target.value)}
        error={error ?? undefined}
      />
    </ConfirmDialog>
  );
}
