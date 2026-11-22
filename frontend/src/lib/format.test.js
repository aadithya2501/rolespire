import { describe, expect, it } from 'vitest';
import { formatMoney, formatRelativeTime, formatSalaryRange, toLakhs } from './format';

describe('formatMoney', () => {
  it('uses Indian digit grouping for INR', () => {
    expect(formatMoney(1250000)).toBe('₹12,50,000');
  });

  it('uses standard grouping for other currencies', () => {
    expect(formatMoney(120000, 'USD')).toBe('$120,000');
    expect(formatMoney(65000, 'EUR')).toBe('€65,000');
  });
});

describe('toLakhs', () => {
  it('drops trailing decimals for whole lakhs', () => {
    expect(toLakhs(600000)).toBe('6');
    expect(toLakhs(1250000)).toBe('12.5');
    expect(toLakhs(475000)).toBe('4.8');
  });
});

describe('formatSalaryRange', () => {
  it('formats yearly INR ranges in LPA', () => {
    expect(formatSalaryRange({ min: 600000, max: 1200000 })).toBe('₹6–12 LPA');
    expect(formatSalaryRange({ min: 800000 })).toBe('From ₹8 LPA');
    expect(formatSalaryRange({ max: 500000 })).toBe('Up to ₹5 LPA');
    expect(formatSalaryRange({ min: 900000, max: 900000 })).toBe('₹9 LPA');
  });

  it('formats other currencies with a period suffix', () => {
    expect(formatSalaryRange({ min: 80000, max: 120000, currency: 'USD' })).toBe('$80,000 – $120,000 /yr');
    expect(formatSalaryRange({ min: 50000, currency: 'INR', period: 'month' })).toBe('From ₹50,000 /mo');
  });

  it('returns null when salary is not provided', () => {
    expect(formatSalaryRange({})).toBeNull();
  });
});

describe('formatRelativeTime', () => {
  const now = new Date('2026-11-22T12:00:00Z');

  it('describes past dates in natural language', () => {
    expect(formatRelativeTime('2026-11-21T12:00:00Z', now)).toBe('yesterday');
    expect(formatRelativeTime('2026-11-19T12:00:00Z', now)).toBe('3 days ago');
    expect(formatRelativeTime('2026-11-22T11:59:30Z', now)).toBe('just now');
  });
});
