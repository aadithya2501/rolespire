import { api } from './client';

const unwrap = (response) => response.data;

/** GET /admin/reports?state=open|dismissed|removed&page= — `{ data, meta: { open_jobs, held_jobs, … } }` */
export const fetchReportQueue = ({ state, page } = {}, options) =>
  api.get('admin/reports', { ...options, query: { state, page } });

/** GET /admin/jobs/{id} — `{ job, employer, reports, history }` */
export const fetchJobReview = (id, options) => api.get(`admin/jobs/${id}`, options).then(unwrap);

/** POST /admin/jobs/{id}/dismiss|remove|restore `{ reason }` — the updated review. */
export const moderateJob = (id, decision, reason) => api.post(`admin/jobs/${id}/${decision}`, { reason }).then(unwrap);

/** GET /admin/accounts?q=&role=&state=&page= */
export const fetchAccounts = ({ q, role, state, page } = {}, options) =>
  api.get('admin/accounts', { ...options, query: { q, role, state, page } });

/** POST /admin/accounts/{id}/suspend|restore `{ reason }` — the updated account. */
export const moderateAccount = (id, decision, reason) =>
  api.post(`admin/accounts/${id}/${decision}`, { reason }).then(unwrap);

/** GET /admin/activity?action=&admin_id=&page= */
export const fetchActivity = ({ action, admin_id: adminId, page } = {}, options) =>
  api.get('admin/activity', { ...options, query: { action, admin_id: adminId, page } });
