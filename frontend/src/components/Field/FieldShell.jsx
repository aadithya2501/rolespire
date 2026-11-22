import { Icon } from '../Icon/Icon';
import styles from './Field.module.scss';

/**
 * Shared label / hint / error frame for form controls. The control itself is
 * rendered by the caller via `children(describedBy)`, so every field type
 * gets identical, accessible wiring.
 */
export function FieldShell({ id, label, hint, error, required, hideLabel = false, className = '', children }) {
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = errorId ?? hintId;

  return (
    <div className={[styles.field, error && styles.hasError, className].filter(Boolean).join(' ')}>
      <label
        htmlFor={id}
        className={hideLabel ? 'visually-hidden' : styles.label}
        data-required={required ? '' : undefined}
      >
        {label}
      </label>

      {children(describedBy)}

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
