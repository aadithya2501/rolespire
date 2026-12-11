import { useEffect, useRef, useState } from 'react';
import { CheckboxGroup, RangeSlider, SelectField, Skeleton, RetryButton } from '@/components';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { formatSalaryShort } from '@/lib/format';
import { activeFilterCount, salaryRangeFor } from '@/lib/jobFilters';
import { currencyOptions } from '@/lib/locations';
import styles from './FilterPanel.module.scss';

/** URL limits → slider position (limits beyond the slider's range are clamped). */
function toSlider(min, max, range) {
  return [Math.min(min ?? 0, range.max - range.step), Math.min(max ?? range.max, range.max)];
}

/**
 * Slider position → URL limits. An end at the slider's edge means "no limit",
 * unless the URL already held a limit beyond that edge (e.g. a shared link
 * with ₹80 LPA), which is kept rather than silently widened.
 */
function toLimits([low, high], range, min, max) {
  const lowEdge = range.max - range.step;
  return {
    salary_min: low <= 0 ? undefined : low === lowEdge && min > lowEdge ? min : low,
    salary_max: high < range.max ? high : max > range.max ? max : undefined,
  };
}

/**
 * Salary filter: currency plus a yearly range. The slider is local state and
 * only reaches the URL after the user pauses, so dragging doesn't fire a
 * search per pixel. It is never remounted while in use (that would drop
 * keyboard focus or an active drag); it follows the URL when it changes
 * elsewhere, such as "Clear filters" or the back button.
 */
function SalaryFilter({ currency, currencies, min, max, onChange }) {
  const range = salaryRangeFor(currency);
  const [value, setValue] = useState(() => toSlider(min, max, range));
  const committed = useDebouncedValue(value, 400);

  // Adjust state while rendering when the URL changed from outside (React's
  // recommended alternative to an effect). Our own commits match `committed`.
  const [seen, setSeen] = useState({ min, max });
  if (seen.min !== min || seen.max !== max) {
    setSeen({ min, max });
    const ours = toLimits(committed, range, min, max);
    if (ours.salary_min !== min || ours.salary_max !== max) setValue(toSlider(min, max, range));
  }

  // Closing the sheet unmounts the slider: keep a change still inside the pause.
  const latest = useRef(null);
  useEffect(() => {
    latest.current = { value, range, min, max, onChange };
  });
  useEffect(
    () => () => {
      const { value: last, range: lastRange, min: lastMin, max: lastMax, onChange: apply } = latest.current;
      const next = toLimits(last, lastRange, lastMin, lastMax);
      if (next.salary_min !== lastMin || next.salary_max !== lastMax) apply(next);
    },
    [],
  );

  // Runs only when the debounced slider value changes, never because the URL
  // changed (that would push the old position back over a cleared filter).
  useEffect(() => {
    const next = toLimits(committed, range, min, max);
    if (next.salary_min !== min || next.salary_max !== max) onChange(next);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- see comment above
  }, [committed]);

  const format = (amount) => (amount >= range.max ? `${formatSalaryShort(amount, currency)}+` : formatSalaryShort(amount, currency));

  return (
    <div className={styles.salary}>
      <RangeSlider
        label="Salary per year"
        min={0}
        max={range.max}
        step={range.step}
        value={value}
        onChange={setValue}
        formatValue={format}
      />
      <SelectField
        label="Currency"
        value={currency}
        options={currencyOptions(currencies)}
        onChange={(event) => onChange({ currency: event.target.value, salary_min: undefined, salary_max: undefined })}
      />
    </div>
  );
}

/**
 * Search refinements, shown in a sheet: all of them ("More filters"), or one
 * group when `only` names it (a filter chip).
 * @param {{ filters: object, reference: object|null, referenceError?: Error|null, onRetry?: () => void,
 *   onChange: (partial: object) => void, onClear: () => void,
 *   only?: 'employment_type'|'work_mode'|'experience_level'|'salary'|'industry' }} props
 */
export function FilterPanel({ filters, reference, referenceError = null, onRetry, onChange, onClear, only }) {
  if (!reference && referenceError) {
    return (
      <div className={styles.panel}>
        <p className={styles.loadError}>
          We couldn’t load the filters. <RetryButton onRetry={onRetry} />
        </p>
      </div>
    );
  }

  if (!reference) {
    return (
      <div className={styles.panel} aria-busy="true">
        {[0, 1, 2].map((key) => (
          <Skeleton key={key} height="7rem" />
        ))}
      </div>
    );
  }

  const currency = filters.currency ?? reference.defaults.currency;
  const show = (group) => !only || only === group;

  return (
    <div className={[styles.panel, only && styles.single].filter(Boolean).join(' ')}>
      {!only && activeFilterCount(filters) > 0 && (
        <button type="button" className={styles.clear} onClick={onClear}>
          Clear filters
        </button>
      )}

      {show('work_mode') && (
        <CheckboxGroup
          legend="Work mode"
          options={reference.work_modes}
          value={filters.work_mode ?? []}
          onChange={(value) => onChange({ work_mode: value })}
        />
      )}
      {show('employment_type') && (
        <CheckboxGroup
          legend="Job type"
          options={reference.employment_types}
          value={filters.employment_type ?? []}
          onChange={(value) => onChange({ employment_type: value })}
        />
      )}
      {show('salary') && (
        <SalaryFilter
          key={currency}
          currency={currency}
          currencies={reference.currencies}
          min={filters.salary_min}
          max={filters.salary_max}
          onChange={onChange}
        />
      )}
      {show('experience_level') && (
        <CheckboxGroup
          legend="Experience"
          options={reference.experience_levels}
          value={filters.experience_level ?? []}
          onChange={(value) => onChange({ experience_level: value })}
        />
      )}
      {show('industry') && (
        <CheckboxGroup
          legend="Industry"
          options={reference.industries.map((industry) => ({ value: industry.slug, label: industry.name }))}
          value={filters.industry ?? []}
          onChange={(value) => onChange({ industry: value })}
          visible={only ? undefined : 6}
        />
      )}
    </div>
  );
}
