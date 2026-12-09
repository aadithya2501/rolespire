/** Shared API fixtures for frontend tests. */

export const REFERENCE_DATA = {
  industries: [
    { id: 1, name: 'Information Technology & Software', slug: 'it' },
    { id: 2, name: 'Healthcare & Hospitals', slug: 'healthcare' },
  ],
  currencies: ['INR', 'USD', 'AED'],
  countries: ['AE', 'IN', 'US'],
  india_states: ['Karnataka', 'Maharashtra', 'Tamil Nadu'],
  defaults: { country: 'IN', currency: 'INR' },
  listing_expiry: { default: 30, min: 7, max: 90 },
  max_skills_per_job: 15,
  employment_types: [
    // Distinct wording, so tests can tell API labels from hard-coded ones.
    { value: 'full_time', label: 'Full-time role' },
    { value: 'internship', label: 'Internship' },
  ],
  work_modes: [
    { value: 'onsite', label: 'On-site' },
    { value: 'hybrid', label: 'Hybrid' },
    { value: 'remote', label: 'Remote' },
  ],
  experience_levels: [
    { value: 'entry', label: 'Entry level (0–2 yrs)' },
    { value: 'senior', label: 'Senior (5–10 yrs)' },
  ],
  salary_periods: [
    { value: 'year', label: 'Per year' },
    { value: 'month', label: 'Per month' },
  ],
  application_statuses: [
    { value: 'submitted', label: 'Applied' },
    { value: 'reviewing', label: 'Under review' },
    { value: 'interview', label: 'Interview' },
    { value: 'rejected', label: 'Not selected' },
  ],
  company_sizes: [
    { value: '1-10', label: '1-10 employees' },
    { value: '51-200', label: '51-200 employees' },
  ],
};

export const COMPANY = {
  id: 9,
  name: 'Kaveri Labs',
  slug: 'kaveri-labs',
  industry_id: 1,
  industry: { id: 1, name: 'Information Technology & Software', slug: 'it' },
  size_range: '51-200',
  website: 'https://kaveri-labs.example',
  logo_url: null,
  description: 'Payments software.',
  headquarters_city: 'Bengaluru',
  headquarters_state: 'Karnataka',
  headquarters_country: 'IN',
};

const LONG_TEXT = 'Build delightful, accessible interfaces for small businesses across India. '.repeat(2);

export function makeJob(overrides = {}) {
  return {
    id: 41,
    title: 'Senior React Developer',
    slug: 'senior-react-developer-abc123',
    status: 'draft',
    status_label: 'Draft',
    allowed_transitions: ['published', 'archived'],
    can_delete: true,
    industry_id: 1,
    description: `<p>${LONG_TEXT}</p>`,
    employment_type: 'full_time',
    work_mode: 'hybrid',
    experience_level: 'senior',
    location_city: 'Bengaluru',
    location_state: 'Karnataka',
    location_country: 'IN',
    salary_currency: 'INR',
    salary_period: 'year',
    salary_min: 1800000,
    salary_max: 2800000,
    salary_visible: true,
    skills: ['React'],
    missing_for_publishing: [],
    applications_count: 0,
    published_at: null,
    expires_at: null,
    archived_at: null,
    created_at: '2026-11-20T10:00:00+00:00',
    updated_at: '2026-11-21T10:00:00+00:00',
    ...overrides,
  };
}

/** A job as GET /jobs returns it (public shape). */
export function makePublicJob(overrides = {}) {
  return {
    id: 101,
    slug: 'senior-react-developer-bengaluru-abc123',
    title: 'Senior React Developer',
    company: { name: 'Kaveri Labs', slug: 'kaveri-labs', logo_url: null },
    industry: { name: 'Information Technology & Software', slug: 'it' },
    employment_type: 'full_time',
    employment_type_label: 'Full-time',
    work_mode: 'hybrid',
    work_mode_label: 'Hybrid',
    experience_level: 'senior',
    experience_level_label: 'Senior (5–10 yrs)',
    location_city: 'Bengaluru',
    location_state: 'Karnataka',
    location_country: 'IN',
    salary: { min: 1800000, max: 2800000, currency: 'INR', period: 'year' },
    excerpt: 'Join the team building the merchant dashboard.',
    is_open: true,
    published_at: new Date(Date.now() - 3 * 86400000).toISOString(),
    expires_at: new Date(Date.now() + 27 * 86400000).toISOString(),
    ...overrides,
  };
}

export function searchPage(jobs, meta = {}) {
  return { data: jobs, meta: { current_page: 1, last_page: 1, per_page: 20, total: jobs.length, ...meta } };
}

export function jobsPage(jobs, counts = {}) {
  return {
    data: jobs,
    meta: {
      current_page: 1,
      last_page: 1,
      per_page: 20,
      total: jobs.length,
      counts: { all: jobs.length, draft: 0, published: 0, closed: 0, archived: 0, ...counts },
    },
  };
}
