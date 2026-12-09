import { useId } from 'react';
import styles from './Switch.module.scss';

/**
 * On/off setting: a native checkbox announced as a switch, with a label and
 * an optional description underneath.
 */
export function Switch({ label, description, checked, onChange, disabled, id: idProp }) {
  const generatedId = useId();
  const id = idProp ?? generatedId;

  return (
    <div className={styles.row}>
      <label htmlFor={id} className={styles.text}>
        <span className={styles.label}>{label}</span>
        {description && (
          <span className={styles.description} id={`${id}-description`}>
            {description}
          </span>
        )}
      </label>
      <input
        id={id}
        type="checkbox"
        role="switch"
        className={styles.input}
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        disabled={disabled}
        aria-describedby={description ? `${id}-description` : undefined}
      />
    </div>
  );
}
