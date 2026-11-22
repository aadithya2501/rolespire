import { useId } from 'react';
import { Icon } from '../Icon/Icon';
import styles from './Field.module.scss';

/**
 * Labelled text input with optional hint, error, leading icon and trailing
 * slot (e.g. a show-password button). Wires up `aria-describedby` /
 * `aria-invalid` automatically; `describedBy` adds extra description ids.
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
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [errorId ?? hintId, extraDescribedBy].filter(Boolean).join(' ') || undefined;

  return (
    <div className={[styles.field, error && styles.hasError, className].filter(Boolean).join(' ')}>
      {/* The required marker is drawn with CSS so it never becomes part of the
          accessible name; `required` on the input already announces it. */}
      <label
        htmlFor={id}
        className={hideLabel ? 'visually-hidden' : styles.label}
        data-required={required ? '' : undefined}
      >
        {label}
      </label>

      <div className={styles.control}>
        {icon && <Icon name={icon} size={18} className={styles.icon} />}
        <input
          id={id}
          className={[styles.input, icon && styles.withIcon, trailing && styles.withTrailing].filter(Boolean).join(' ')}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          required={required}
          {...inputProps}
        />
        {trailing && <div className={styles.trailing}>{trailing}</div>}
      </div>

      {hint && !error && (
        <p id={hintId} className={styles.hint}>
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className={styles.error} role="alert">
          <Icon name="alert" size={14} />
          {error}
        </p>
      )}
    </div>
  );
}
