import { api } from './client';

/**
 * GET /jobs — public search.
 * @returns {Promise<{ data: object[], meta: { total: number, current_page: number, last_page: number } }>}
 */
export const searchJobs = (query, options) => api.get('jobs', { ...options, query });

/** GET /jobs/{slug} — `{ data: job, more_from_company: job[] }` */
export const fetchJob = (slug, options) => api.get(`jobs/${encodeURIComponent(slug)}`, options);

/** GET /companies/{slug} — `{ data: company, jobs: job[] }` */
export const fetchPublicCompany = (slug, options) => api.get(`companies/${encodeURIComponent(slug)}`, options);
