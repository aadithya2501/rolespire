import { useEffect, useState } from 'react';
import { CheckboxGroup, RangeSlider, SelectField, Skeleton } from '@/components';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { formatSalaryShort } from '@/lib/format';
import { activeFilterCount, salaryRangeFor } from '@/lib/jobFilters';
import { currencyOptions } from '@/lib/locations';
import styles from './FilterPanel.module.scss';

/**
 * Salary filter: currency plus a yearly range. The slider is local state and
 * only reaches the URL after the user pauses, so dragging doesn't fire a
 * search per pixel. The parent remounts it (via `key`) when the URL changes.
 */
function SalaryFilter({ currency, currencies, min, max, onChange }) {
  const range = salaryRangeFor(currency);
  const [value, setValue] = useState([min ?? 0, Math.min(max ?? range.max, range.max)]);
  const [low, high] = useDebouncedValue(value, 400);

  useEffect(() => {
    const nextMin = low > 0 ? low : undefined;
    const nextMax = high < range.max ? high : undefined;
    if (nextMin !== min || nextMax !== max) onChange({ salary_min: nextMin, salary_max: nextMax });
  }, [low, high, min, max, range.max, onChange]);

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
 * All search refinements. Used in the desktop sidebar and the mobile sheet.
 * @param {{ filters: object, reference: object|null, onChange: (partial: object) => void, onClear: () => void }} props
 */
export function FilterPanel({ filters, reference, onChange, onClear }) {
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

  return (
    <div className={styles.panel}>
      {activeFilterCount(filters) > 0 && (
        <button type="button" className={styles.clear} onClick={onClear}>
          Clear filters
        </button>
      )}

      <CheckboxGroup
        legend="Job type"
        options={reference.employment_types}
        value={filters.employment_type ?? []}
        onChange={(value) => onChange({ employment_type: value })}
      />
      <CheckboxGroup
        legend="Work mode"
        options={reference.work_modes}
        value={filters.work_mode ?? []}
        onChange={(value) => onChange({ work_mode: value })}
      />
      <CheckboxGroup
        legend="Experience"
        options={reference.experience_levels}
        value={filters.experience_level ?? []}
        onChange={(value) => onChange({ experience_level: value })}
      />
      <SalaryFilter
        key={`${currency}|${filters.salary_min ?? ''}|${filters.salary_max ?? ''}`}
        currency={currency}
        currencies={reference.currencies}
        min={filters.salary_min}
        max={filters.salary_max}
        onChange={onChange}
      />
      <CheckboxGroup
        legend="Industry"
        options={reference.industries.map((industry) => ({ value: industry.slug, label: industry.name }))}
        value={filters.industry ?? []}
        onChange={(value) => onChange({ industry: value })}
        visible={6}
      />
    </div>
  );
}
