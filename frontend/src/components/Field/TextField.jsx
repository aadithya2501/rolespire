import { useId } from 'react';
import { Icon } from '../Icon/Icon';
import styles from './Field.module.scss';

/**
 * Labelled text input with optional hint, error and leading icon.
 * Wires up `aria-describedby` / `aria-invalid` automatically.
 */
export function TextField({
  label,
  hint,
  error,
  icon,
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
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined;

  return (
    <div className={[styles.field, error && styles.hasError, className].filter(Boolean).join(' ')}>
      <label htmlFor={id} className={hideLabel ? 'visually-hidden' : styles.label}>
        {label}
        {required && <span className={styles.required} aria-hidden="true"> *</span>}
      </label>

      <div className={styles.control}>
        {icon && <Icon name={icon} size={18} className={styles.icon} />}
        <input
          id={id}
          className={[styles.input, icon && styles.withIcon].filter(Boolean).join(' ')}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          required={required}
          {...inputProps}
        />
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
