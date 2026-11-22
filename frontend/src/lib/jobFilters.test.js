import { describe, expect, it } from 'vitest';
import { activeFilterCount, clearRefinements, filtersFromParams, paramsFromFilters, toApiQuery } from './jobFilters';

describe('job filters and the URL', () => {
  it('reads text, numbers and repeated keys from the URL', () => {
    const params = new URLSearchParams('q=react&work_mode=remote&work_mode=hybrid&work_mode=remote&salary_min=600000&page=2&bogus=1');

    expect(filtersFromParams(params)).toEqual({
      q: 'react',
      work_mode: ['remote', 'hybrid'],
      salary_min: 600000,
      page: 2,
    });
  });

  it('ignores empty, zero and invalid numbers', () => {
    expect(filtersFromParams(new URLSearchParams('q=%20&salary_min=abc&salary_max=0&page=-1'))).toEqual({});
  });

  it('round-trips and drops empty values and page 1', () => {
    const filters = { q: 'react', employment_type: ['full_time'], industry: [], page: 1, location: '', salary_max: 900000 };
    expect(paramsFromFilters(filters).toString()).toBe('q=react&employment_type=full_time&salary_max=900000');
    expect(filtersFromParams(paramsFromFilters(filters))).toEqual({ q: 'react', employment_type: ['full_time'], salary_max: 900000 });
  });

  it('sends a currency only with a salary filter', () => {
    expect(toApiQuery({ currency: 'USD' })).toEqual({});
    expect(toApiQuery({ salary_min: 1 })).toEqual({ salary_min: 1, currency: 'INR' });
    expect(toApiQuery({ salary_min: 1, currency: 'AED' })).toEqual({ salary_min: 1, currency: 'AED' });
    // Salary sort ranks one currency first, so it needs the currency too.
    expect(toApiQuery({ sort: 'salary' })).toEqual({ sort: 'salary', currency: 'INR' });
    expect(toApiQuery({ sort: 'salary', currency: 'USD' })).toEqual({ sort: 'salary', currency: 'USD' });
  });

  it('counts refinements and clears them while keeping the search', () => {
    const filters = { q: 'react', location: 'Pune', work_mode: ['remote', 'hybrid'], salary_min: 5, country: 'IN', sort: 'newest' };
    expect(activeFilterCount(filters)).toBe(4);
    expect(clearRefinements(filters)).toEqual({ q: 'react', location: 'Pune', sort: 'newest' });
  });
});
