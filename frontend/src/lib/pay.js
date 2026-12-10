import { formatSalaryRange } from './format';

const PERIOD_WORDS = { year: 'a year', month: 'a month', hour: 'an hour' };

/** Salary text for a public job ("₹18–28 LPA", "AED 14,000 – AED 18,000 /mo"), or null when hidden. */
export function jobSalary(job) {
  return job.salary ? formatSalaryRange(job.salary) : null;
}

/**
 * Pay split for the pay-first layout: the figure, and the period in words.
 * Indian yearly pay follows the approved samples: cards say "₹18–28 L" +
 * "a year"; the job page says "₹18–28 LPA" (lakhs per annum), with no unit.
 * @param {object|null} salary
 * @param {{ compact?: boolean }} [options] compact: the card form (default)
 * @returns {{ figure: string, unit: string|null } | null} null when pay is hidden
 */
export function payParts(salary, { compact = true } = {}) {
  if (!salary) return null;
  const figure = formatSalaryRange(salary, { withPeriod: false });
  if (!figure) return null;

  if (salary.currency === 'INR' && (salary.period ?? 'year') === 'year') {
    return compact ? { figure: figure.replace(/ LPA$/, ' L'), unit: PERIOD_WORDS.year } : { figure, unit: null };
  }
  return { figure, unit: PERIOD_WORDS[salary.period] ?? null };
}
