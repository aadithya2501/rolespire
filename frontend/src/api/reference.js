import { api } from './client';

/** GET /reference-data — dropdown options for every form. */
export const fetchReferenceData = (options) => api.get('reference-data', options).then((response) => response.data);

/** GET /skills?q= — skill name suggestions. */
export const searchSkills = (query, signal) => api.get('skills', { query: { q: query }, signal }).then((response) => response.data);
