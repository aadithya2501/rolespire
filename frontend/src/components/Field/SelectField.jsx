import { useId } from 'react';
import { Icon } from '../Icon/Icon';
import { FieldShell } from './FieldShell';
import styles from './Field.module.scss';

/**
 * Native <select> (best keyboard, mobile and screen-reader support) with the
 * shared field styling.
 *
 * @param {{ options: { value: string|number, label: string }[], placeholder?: string }} props
 */
export function SelectField({
  label,
  hint,
  error,
  options,
  placeholder,
  required,
  hideLabel,
  className,
  id: idProp,
  value,
  ...selectProps
}) {
  const generatedId = useId();
  const id = idProp ?? generatedId;

  return (
    <FieldShell id={id} label={label} hint={hint} error={error} required={required} hideLabel={hideLabel} className={className}>
      {(describedBy) => (
        <div className={styles.control}>
          <select
            id={id}
            className={`${styles.input} ${styles.select}`}
            aria-invalid={error ? true : undefined}
            aria-describedby={describedBy}
            required={required}
            value={value ?? ''}
            {...selectProps}
          >
            {placeholder !== undefined && <option value="">{placeholder}</option>}
            {options.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <Icon name="chevronDown" size={16} className={styles.selectIcon} />
        </div>
      )}
    </FieldShell>
  );
}
