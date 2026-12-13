import { Suspense, useState } from 'react';
import { lazyComponent } from '@/app/lazyRoute';
import { Button, Icon, Sheet, Skeleton } from '@/components';
import { formatSalaryShort } from '@/lib/format';
import { activeFilterCount } from '@/lib/jobFilters';
import styles from './FilterChips.module.scss';

// The filter controls show only in the sheet, so they load on demand (first-load budget),
// fetched as soon as a pointer or keyboard focus reaches the chips.
const FilterPanel = lazyComponent(() => import('./FilterPanel'), 'FilterPanel');

/** One chip per filter group, in the order people narrow a search (sample 01). */
const GROUPS = [
  { key: 'work_mode', title: 'Work mode', options: (reference) => reference.work_modes },
  { key: 'employment_type', title: 'Job type', options: (reference) => reference.employment_types },
  { key: 'salary', title: 'Pay' },
  { key: 'experience_level', title: 'Experience', options: (reference) => reference.experience_levels },
  {
    key: 'industry',
    title: 'Industry',
    options: (reference) => reference.industries.map((industry) => ({ value: industry.slug, label: industry.name })),
  },
];

const isActive = (group, filters) =>
  group.key === 'salary' ? Boolean(filters.salary_min || filters.salary_max) : (filters[group.key]?.length ?? 0) > 0;

/** A chip names its choice: "Hybrid", "₹15 LPA+", "Job type · 2", or just the group. */
function chipLabel(group, filters, reference) {
  if (group.key === 'salary') {
    const currency = filters.currency ?? reference?.defaults?.currency;
    const short = (amount) => formatSalaryShort(amount, currency);
    const { salary_min: min, salary_max: max } = filters;
    if (min && max) return `${short(min)} – ${short(max)}`;
    if (min) return `${short(min)}+`;
    if (max) return `Up to ${short(max)}`;
    return group.title;
  }
  const values = filters[group.key] ?? [];
  if (values.length === 0 || !reference) return group.title;
  if (values.length === 1) return group.options(reference).find((option) => option.value === values[0])?.label ?? group.title;
  return `${group.title} · ${values.length}`;
}

/**
 * The filter row (spec 6.1a): "Pay shown only" first as a toggle, then one
 * chip per group (each opens that group in a sheet) and "More filters" (all
 * of them). Changes apply as they are made; "Show N jobs" closes the sheet.
 *
 * @param {{ filters: object, reference: object|null, referenceError?: Error|null, onRetryReference?: () => void,
 *   countLabel: string|null, onChange: (partial: object) => void, onClear: () => void }} props
 */
export function FilterChips({ filters, reference, referenceError, onRetryReference, countLabel, onChange, onClear }) {
  const [open, setOpen] = useState(null); // a group key, 'all', or null
  const group = GROUPS.find((item) => item.key === open);
  const refinements = activeFilterCount(filters);
  const close = () => setOpen(null);

  const clearGroup = () =>
    onChange(group.key === 'salary' ? { salary_min: undefined, salary_max: undefined } : { [group.key]: undefined });

  return (
    <>
      <ul className={styles.chips} role="list" aria-label="Filters" onPointerOver={FilterPanel.preload} onFocus={FilterPanel.preload}>
        <li>
          <button
            type="button"
            className={[styles.chip, filters.pay_shown && styles.on].filter(Boolean).join(' ')}
            aria-pressed={Boolean(filters.pay_shown)}
            onClick={() => onChange({ pay_shown: filters.pay_shown ? undefined : true })}
          >
            {filters.pay_shown && <Icon name="check" size={16} />}
            Pay shown only
          </button>
        </li>
        {GROUPS.map((item) => {
          const label = chipLabel(item, filters, reference);
          return (
          <li key={item.key}>
            <button
              type="button"
              // Name the group too: "Work mode: Hybrid", not just "Hybrid".
              aria-label={label === item.title ? undefined : `${item.title}: ${label}`}
              className={[styles.chip, isActive(item, filters) && styles.on].filter(Boolean).join(' ')}
              aria-haspopup="dialog"
              onClick={() => setOpen(item.key)}
            >
              {label}
              <Icon name="chevronDown" size={16} />
            </button>
          </li>
          );
        })}
        <li>
          <button type="button" className={styles.chip} aria-haspopup="dialog" onClick={() => setOpen('all')}>
            <Icon name="filter" size={16} />
            More filters{refinements > 0 ? ` (${refinements})` : ''}
          </button>
        </li>
      </ul>

      <Sheet
        open={open !== null}
        title={group ? group.title : 'Filters'}
        onClose={close}
        footer={
          <div className={styles.footer}>
            {group && isActive(group, filters) && (
              <Button variant="secondary" onClick={clearGroup}>
                Clear
              </Button>
            )}
            <Button onClick={close} className={styles.show}>
              {countLabel ? `Show ${countLabel}` : 'Show jobs'}
            </Button>
          </div>
        }
      >
        <Suspense fallback={<Skeleton height="12rem" radius="12px" />}>
          <FilterPanel
            filters={filters}
            reference={reference}
            referenceError={referenceError}
            onRetry={onRetryReference}
            onChange={onChange}
            onClear={onClear}
            only={group?.key}
          />
        </Suspense>
      </Sheet>
    </>
  );
}
