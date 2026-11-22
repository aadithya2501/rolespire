import { useId } from 'react';
import { FieldShell } from './FieldShell';
import styles from './Field.module.scss';

/** Multi-line text input with optional character counter. */
export function TextareaField({
  label,
  hint,
  error,
  required,
  hideLabel,
  className,
  id: idProp,
  value = '',
  maxLength,
  rows = 4,
  ...textareaProps
}) {
  const generatedId = useId();
  const id = idProp ?? generatedId;

  return (
    <FieldShell id={id} label={label} hint={hint} error={error} required={required} hideLabel={hideLabel} className={className}>
      {(describedBy) => (
        <div className={styles.control}>
          <textarea
            id={id}
            className={`${styles.input} ${styles.textarea}`}
            aria-invalid={error ? true : undefined}
            aria-describedby={describedBy}
            required={required}
            value={value ?? ''}
            maxLength={maxLength}
            rows={rows}
            {...textareaProps}
          />
          {maxLength && (
            <span className={styles.counter} aria-hidden="true">
              {(value ?? '').length} / {maxLength}
            </span>
          )}
        </div>
      )}
    </FieldShell>
  );
}
