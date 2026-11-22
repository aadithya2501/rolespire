import { useId } from 'react';
import styles from './RangeSlider.module.scss';

/**
 * Two-handle range slider made of two native range inputs stacked on one
 * track, so keyboard, touch and screen-reader support come from the browser.
 * The handles can't cross.
 *
 * @param {{ label: string, min: number, max: number, step: number, value: [number, number],
 *           onChange: (value: [number, number]) => void, formatValue: (n: number) => string }} props
 */
export function RangeSlider({ label, min, max, step, value, onChange, formatValue = String }) {
  const id = useId();
  const [low, high] = value;
  const toPercent = (n) => ((n - min) / (max - min)) * 100;

  return (
    <fieldset className={styles.field}>
      <legend className={styles.label}>{label}</legend>
      <p className={styles.values} aria-hidden="true">
        <span>{formatValue(low)}</span>
        <span>{formatValue(high)}</span>
      </p>

      <div
        className={styles.track}
        style={{ '--from': `${toPercent(low)}%`, '--to': `${toPercent(high)}%` }}
      >
        <input
          id={`${id}-min`}
          type="range"
          className={styles.thumb}
          min={min}
          max={max}
          step={step}
          value={low}
          aria-label={`Minimum ${label.toLowerCase()}`}
          aria-valuetext={formatValue(low)}
          onChange={(event) => onChange([Math.min(Number(event.target.value), high - step), high])}
        />
        <input
          id={`${id}-max`}
          type="range"
          className={styles.thumb}
          min={min}
          max={max}
          step={step}
          value={high}
          aria-label={`Maximum ${label.toLowerCase()}`}
          aria-valuetext={formatValue(high)}
          onChange={(event) => onChange([low, Math.max(Number(event.target.value), low + step)])}
        />
      </div>
    </fieldset>
  );
}
