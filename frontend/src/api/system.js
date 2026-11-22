import { api } from './client';

/** GET /health — API and database status. */
export const fetchHealth = (options) => api.get('health', options);
