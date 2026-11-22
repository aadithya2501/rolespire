import { useId } from 'react';
import { Icon } from '../Icon/Icon';
import { FieldShell } from './FieldShell';
import styles from './Field.module.scss';

/**
 * Labelled text input with optional hint, error, leading icon and trailing
 * slot (e.g. a show-password button). Label, hint and error wiring comes from
 * FieldShell; `describedBy` adds extra description ids.
 */
export function TextField({
  label,
  hint,
  error,
  icon,
  trailing,
  describedBy: extraDescribedBy,
  hideLabel = false,
  id: idProp,
  className = '',
  required,
  ...inputProps
}) {
  const generatedId = useId();
  const id = idProp ?? generatedId;

  return (
    <FieldShell id={id} label={label} hint={hint} error={error} required={required} hideLabel={hideLabel} className={className}>
      {(describedBy) => (
        <div className={styles.control}>
          {icon && <Icon name={icon} size={18} className={styles.icon} />}
          <input
            id={id}
            className={[styles.input, icon && styles.withIcon, trailing && styles.withTrailing].filter(Boolean).join(' ')}
            aria-invalid={error ? true : undefined}
            aria-describedby={[describedBy, extraDescribedBy].filter(Boolean).join(' ') || undefined}
            required={required}
            {...inputProps}
          />
          {trailing && <div className={styles.trailing}>{trailing}</div>}
        </div>
      )}
    </FieldShell>
  );
}
