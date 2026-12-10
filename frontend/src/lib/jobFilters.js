/**
 * Job search filters <-> URL query string.
 *
 * The URL is the single source of truth for a search, so results can be
 * shared, bookmarked and restored with the back button. Multi-select filters
 * repeat their key (`work_mode=remote&work_mode=hybrid`).
 */
import { DEFAULT_CURRENCY } from '@/config';

export const ARRAY_FILTERS = ['employment_type', 'work_mode', 'experience_level', 'industry'];
const TEXT_FILTERS = ['q', 'location', 'country', 'currency', 'sort'];
const NUMBER_FILTERS = ['salary_min', 'salary_max', 'page'];
// Toggles: '1' in the URL, true in the filters, absent when off.
const BOOLEAN_FILTERS = ['pay_shown'];

/** Salary slider bounds per currency (yearly amounts, whole units). */
export const SALARY_RANGES = {
  INR: { max: 5_000_000, step: 100_000 },
  default: { max: 300_000, step: 5_000 },
};

export function salaryRangeFor(currency) {
  return SALARY_RANGES[currency] ?? SALARY_RANGES.default;
}

/** @param {URLSearchParams} params */
export function filtersFromParams(params) {
  const filters = {};

  for (const key of TEXT_FILTERS) {
    const value = params.get(key)?.trim();
    if (value) filters[key] = value;
  }
  for (const key of NUMBER_FILTERS) {
    const value = Number(params.get(key));
    if (Number.isFinite(value) && value > 0) filters[key] = Math.floor(value);
  }
  for (const key of ARRAY_FILTERS) {
    const values = [...new Set(params.getAll(key).filter(Boolean))];
    if (values.length) filters[key] = values;
  }
  for (const key of BOOLEAN_FILTERS) {
    if (params.get(key) === '1') filters[key] = true;
  }

  return filters;
}

/** Inverse of filtersFromParams: empty values and page 1 are omitted. */
export function paramsFromFilters(filters) {
  const params = new URLSearchParams();

  for (const [key, value] of Object.entries(filters)) {
    if (Array.isArray(value)) value.forEach((item) => params.append(key, item));
    else if (value === true) params.set(key, '1');
    else if (value === false) continue;
    else if (value !== undefined && value !== null && value !== '' && !(key === 'page' && value <= 1)) {
      params.set(key, String(value));
    }
  }

  return params;
}

/**
 * Query for GET /jobs. The currency only matters with a salary filter or the
 * salary sort (which ranks that currency first).
 */
export function toApiQuery(filters) {
  const query = { ...filters };
  if (query.salary_min || query.salary_max || query.sort === 'salary') query.currency ??= DEFAULT_CURRENCY;
  else delete query.currency;
  if (query.pay_shown) query.pay_shown = 1; // Laravel's boolean rule takes 1, not 'true'
  return query;
}

/** Number of active refinements (shown on the mobile "Filters" button). */
export function activeFilterCount(filters) {
  const arrays = ARRAY_FILTERS.reduce((count, key) => count + (filters[key]?.length ?? 0), 0);
  return arrays + (filters.salary_min || filters.salary_max ? 1 : 0) + (filters.country ? 1 : 0) + (filters.pay_shown ? 1 : 0);
}

/** Filters without refinements, keeping the typed search. */
export function clearRefinements(filters) {
  const kept = {};
  if (filters.q) kept.q = filters.q;
  if (filters.location) kept.location = filters.location;
  if (filters.sort) kept.sort = filters.sort;
  return kept;
}
