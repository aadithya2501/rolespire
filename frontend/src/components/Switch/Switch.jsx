import { useId } from 'react';
import styles from './Switch.module.scss';

/**
 * On/off setting: a native checkbox announced as a switch. The label names
 * it; the description (outside the label) is announced as its description,
 * so screen readers don't read it twice.
 */
export function Switch({ label, description, checked, onChange, disabled, id: idProp }) {
  const generatedId = useId();
  const id = idProp ?? generatedId;

  return (
    <div className={styles.row}>
      <div className={styles.text}>
        <label htmlFor={id} className={styles.label}>
          {label}
        </label>
        {description && (
          <span className={styles.description} id={`${id}-description`}>
            {description}
          </span>
        )}
      </div>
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
