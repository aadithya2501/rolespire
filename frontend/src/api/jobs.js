import { api } from './client';

/**
 * GET /jobs — public search.
 * @returns {Promise<{ data: object[], meta: { total: number, current_page: number, last_page: number } }>}
 */
export const searchJobs = (query, options) => api.get('jobs', { ...options, query });

/** GET /search-suggestions?q=&field=what|where — `{ kind, label }[]` while typing in a search box. */
export const fetchSearchSuggestions = (q, field, options) =>
  api.get('search-suggestions', { ...options, query: { q, field } }).then((response) => response.data);

/** GET /jobs/{slug} — `{ data: job, more_from_company: job[] }` */
export const fetchJob = (slug, options) => api.get(`jobs/${encodeURIComponent(slug)}`, options);

/** GET /companies/{slug} — `{ data: company, jobs: job[] }` */
export const fetchPublicCompany = (slug, options) => api.get(`companies/${encodeURIComponent(slug)}`, options);

/** POST /jobs/{slug}/reports — `{ reason, note }`; 409 when this person already has an open report. */
export const reportJob = (slug, { reason, note }) =>
  api.post(`jobs/${encodeURIComponent(slug)}/reports`, { reason, note: note || null });
