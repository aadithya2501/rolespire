import { useState } from 'react';
import { Checkbox } from '../Checkbox/Checkbox';
import styles from './CheckboxGroup.module.scss';

/**
 * A labelled group of checkboxes for multi-select filters. Long lists show
 * the first `visible` options and a "Show all" toggle; checked options always
 * stay visible.
 *
 * @param {{ legend: string, options: { value: string, label: string }[], value: string[],
 *           onChange: (value: string[]) => void, visible?: number }} props
 */
export function CheckboxGroup({ legend, options, value, onChange, visible = Infinity }) {
  const [expanded, setExpanded] = useState(false);
  const shown = expanded ? options : options.filter((option, index) => index < visible || value.includes(option.value));
  const hiddenCount = options.length - shown.length;

  function toggle(optionValue, checked) {
    onChange(checked ? [...value, optionValue] : value.filter((item) => item !== optionValue));
  }

  return (
    <fieldset className={styles.group}>
      <legend className={styles.legend}>{legend}</legend>
      <div className={styles.options}>
        {shown.map((option) => (
          <Checkbox
            key={option.value}
            label={option.label}
            checked={value.includes(option.value)}
            onChange={(event) => toggle(option.value, event.target.checked)}
          />
        ))}
      </div>
      {(hiddenCount > 0 || expanded) && options.length > visible && (
        <button type="button" className={styles.more} onClick={() => setExpanded((open) => !open)}>
          {expanded ? 'Show fewer' : `Show all ${options.length}`}
        </button>
      )}
    </fieldset>
  );
}
