import { useId } from 'react';
import { Icon } from '../Icon/Icon';
import styles from './Checkbox.module.scss';

/** Native checkbox with a custom-drawn box (keeps full keyboard/AT support). */
export function Checkbox({ label, id: idProp, className = '', ...inputProps }) {
  const generatedId = useId();
  const id = idProp ?? generatedId;

  return (
    <label htmlFor={id} className={[styles.checkbox, className].filter(Boolean).join(' ')}>
      <input id={id} type="checkbox" className={styles.input} {...inputProps} />
      <span className={styles.box} aria-hidden="true">
        <Icon name="check" size={14} strokeWidth={2.5} />
      </span>
      <span>{label}</span>
    </label>
  );
}
