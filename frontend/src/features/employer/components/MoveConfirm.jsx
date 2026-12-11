import { useState } from 'react';
import { ConfirmDialog, TextareaField } from '@/components';

const NOTE_MAX = 500;

/**
 * "Move Asha Verma to Interview?" — every move is confirmed (spec 6.4): it
 * adds to the applicant's timeline and emails them. An optional message goes
 * with it. Cancel or Escape leaves the card where it was.
 *
 * @param {{ move: { name: string, toLabel: string } | null, onConfirm: (note: string) => void, onCancel: () => void }} props
 */
export function MoveConfirm({ move, onConfirm, onCancel }) {
  const [note, setNote] = useState('');

  function close(done) {
    setNote('');
    done();
  }

  return (
    <ConfirmDialog
      open={move !== null}
      title={move ? `Move ${move.name} to ${move.toLabel}?` : ''}
      confirmLabel="Move"
      onConfirm={() => close(() => onConfirm(note.trim()))}
      onCancel={() => close(onCancel)}
    >
      <TextareaField
        label="Message to the applicant (optional)"
        hint="Shown on their timeline and in their email, e.g. an interview date."
        value={note}
        maxLength={NOTE_MAX}
        rows={3}
        onChange={(event) => setNote(event.target.value)}
      />
    </ConfirmDialog>
  );
}
