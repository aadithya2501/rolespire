/**
 * Display formatting built on the platform's Intl APIs (no libraries).
 * India-first: INR uses Indian digit grouping (₹12,50,000) and "LPA"
 * (lakhs per annum) shorthand; other currencies use standard grouping.
 */
import { DEFAULT_CURRENCY } from '@/config';

const LAKH = 100_000;
const PERIOD_SUFFIX = { year: '/yr', month: '/mo', hour: '/hr' };

const formatterCache = new Map();

function localeFor(currency) {
  return currency === 'INR' ? 'en-IN' : 'en-US';
}

function currencyFormatter(currency, compact) {
  const key = `${currency}:${compact}`;
  if (!formatterCache.has(key)) {
    formatterCache.set(
      key,
      new Intl.NumberFormat(localeFor(currency), {
        style: 'currency',
        currency,
        maximumFractionDigits: compact ? 1 : 0,
        notation: compact ? 'compact' : 'standard',
      }),
    );
  }
  return formatterCache.get(key);
}

/** Formats a whole-unit amount, e.g. formatMoney(1250000) → "₹12,50,000". */
export function formatMoney(amount, currency = DEFAULT_CURRENCY, { compact = false } = {}) {
  return currencyFormatter(currency, compact).format(amount);
}

/** Converts an annual INR amount to lakhs, e.g. 1250000 → "12.5". */
export function toLakhs(amount) {
  const lakhs = amount / LAKH;
  return Number.isInteger(lakhs) ? String(lakhs) : String(Number(lakhs.toFixed(1)));
}

/**
 * Human-friendly salary range.
 *   INR yearly → "₹6–12 LPA", "From ₹8 LPA"
 *   Others     → "$80,000 – $120,000 /yr"
 * @param {{ withPeriod?: boolean }} [options] withPeriod: false drops the "/yr" suffix (for layouts that say the period in words)
 * @returns {string|null} null when no salary information is provided
 */
export function formatSalaryRange({ min = null, max = null, currency = DEFAULT_CURRENCY, period = 'year' } = {}, { withPeriod = true } = {}) {
  if (min === null && max === null) return null;

  if (currency === 'INR' && period === 'year') {
    if (min !== null && max !== null) {
      return min === max ? `₹${toLakhs(min)} LPA` : `₹${toLakhs(min)}–${toLakhs(max)} LPA`;
    }
    return min !== null ? `From ₹${toLakhs(min)} LPA` : `Up to ₹${toLakhs(max)} LPA`;
  }

  const suffix = withPeriod ? ` ${PERIOD_SUFFIX[period] ?? ''}` : '';
  const fmt = (n) => formatMoney(n, currency);

  if (min !== null && max !== null) {
    return (min === max ? `${fmt(min)}${suffix}` : `${fmt(min)} – ${fmt(max)}${suffix}`).trimEnd();
  }
  return (min !== null ? `From ${fmt(min)}${suffix}` : `Up to ${fmt(max)}${suffix}`).trimEnd();
}

/** Compact salary for slider labels: "₹12 LPA", "$85K". */
export function formatSalaryShort(amount, currency = DEFAULT_CURRENCY) {
  if (currency === 'INR') return `₹${toLakhs(amount)} LPA`;
  return formatMoney(amount, currency, { compact: true });
}

/**
 * The job dateline: "Posted 3 days ago · Closes in 4 weeks".
 * @param {{ published_at?: string|null, expires_at?: string|null, is_open?: boolean }} job
 */
export function formatDateline(job, now = new Date()) {
  const parts = [];
  if (job.published_at) parts.push(`Posted ${formatRelativeTime(job.published_at, now)}`);
  if (job.is_open === false) parts.push('Closed');
  else if (job.expires_at) parts.push(`Closes ${formatRelativeTime(job.expires_at, now)}`);
  return parts.join(' · ');
}

const RELATIVE_UNITS = [
  ['year', 60 * 60 * 24 * 365],
  ['month', 60 * 60 * 24 * 30],
  ['week', 60 * 60 * 24 * 7],
  ['day', 60 * 60 * 24],
  ['hour', 60 * 60],
  ['minute', 60],
];

const relativeFormatter = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });

/** "2 days ago", "yesterday", "just now". */
export function formatRelativeTime(date, now = new Date()) {
  const seconds = Math.round((new Date(date).getTime() - now.getTime()) / 1000);

  for (const [unit, size] of RELATIVE_UNITS) {
    if (Math.abs(seconds) >= size) {
      return relativeFormatter.format(Math.round(seconds / size), unit);
    }
  }
  return 'just now';
}
