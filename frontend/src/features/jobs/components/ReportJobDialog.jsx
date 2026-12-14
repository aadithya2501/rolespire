import { useId, useState } from 'react';
import { reportJob } from '@/api/jobs';
import { Alert, Button, Sheet, TextareaField, useToast } from '@/components';
import styles from './ReportJob.module.scss';

export const REPORT_REASONS = [
  ['asks_money', 'Asks for money or fees'],
  ['fake_company', 'Fake or impersonated company'],
  ['misleading', 'Misleading pay or details'],
  ['discriminatory', 'Discriminatory'],
  ['spam', 'Spam or duplicate'],
  ['other', 'Something else'],
];

const NOTE_MAX = 500;

/**
 * The report form: a reason and an optional note ("Something else" needs one).
 * A bottom sheet on phones, a centred dialog from tablets up.
 *
 * @param {{ job: { slug: string }, onClose: () => void, onReported: () => void }} props
 */
export function ReportJobDialog({ job, onClose, onReported }) {
  const formId = useId();
  const reasonErrorId = useId();
  const toast = useToast();
  const [reason, setReason] = useState(null);
  const [note, setNote] = useState('');
  const [error, setError] = useState(null);
  const [isBusy, setIsBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    if (!reason) {
      setError({ field: 'reason', message: 'Choose what’s wrong with this job.' });
      return;
    }
    if (reason === 'other' && !note.trim()) {
      setError({ field: 'note', message: 'Tell us what’s wrong with this job.' });
      return;
    }

    setIsBusy(true);
    setError(null);
    try {
      await reportJob(job.slug, { reason, note: note.trim() });
      toast.success('Thanks. We’ll review this job.');
      onReported();
    } catch (err) {
      // Already reported (another tab): it is reported, which is what they wanted.
      if (err.status === 409) {
        onReported();
        return;
      }
      const field = ['reason', 'note'].find((name) => err.fieldError?.(name));
      setError({ field, message: field ? err.fieldError(field) : err.message });
      setIsBusy(false);
    }
  }

  return (
    <Sheet
      open
      title="Report this job"
      onClose={() => !isBusy && onClose()}
      footer={
        <Button type="submit" form={formId} isLoading={isBusy}>
          Send report
        </Button>
      }
    >
      <form id={formId} className={styles.form} onSubmit={submit} noValidate>
        <p className={styles.lede}>What’s wrong with it? The employer won’t see who reported it.</p>
        {error && !error.field && <Alert tone="danger">{error.message}</Alert>}

        <fieldset
          role="radiogroup"
          className={styles.choices}
          aria-invalid={error?.field === 'reason' ? true : undefined}
          aria-describedby={error?.field === 'reason' ? reasonErrorId : undefined}
        >
          <legend className="visually-hidden">Reason</legend>
          {REPORT_REASONS.map(([value, label]) => (
            <label key={value} className={styles.choice}>
              <input
                type="radio"
                name="reason"
                value={value}
                checked={reason === value}
                onChange={() => {
                  setReason(value);
                  if (error?.field === 'reason') setError(null);
                }}
              />
              <span>{label}</span>
            </label>
          ))}
          {error?.field === 'reason' && (
            <p id={reasonErrorId} className={styles.error} role="alert">
              {error.message}
            </p>
          )}
        </fieldset>

        <TextareaField
          label={reason === 'other' ? 'What’s wrong?' : 'More details (optional)'}
          required={reason === 'other'}
          value={note}
          onChange={(event) => setNote(event.target.value)}
          maxLength={NOTE_MAX}
          rows={3}
          error={error?.field === 'note' ? error.message : undefined}
        />
      </form>
    </Sheet>
  );
}
