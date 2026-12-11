import { API_BASE } from '@/config';
import { api } from './client';

const unwrap = (response) => response.data;

// Company ------------------------------------------------------------------

/** @returns {Promise<object|null>} null until the company is set up */
export const fetchCompany = (options) => api.get('employer/company', options).then(unwrap);

export const saveCompany = (data) => api.put('employer/company', data).then(unwrap);

export function uploadCompanyLogo(file) {
  const form = new FormData();
  form.append('logo', file);
  return api.post('employer/company/logo', form).then(unwrap);
}

export const removeCompanyLogo = () => api.delete('employer/company/logo').then(unwrap);

// Job listings ---------------------------------------------------------------

/** @returns {Promise<{ data: object[], meta: { counts: Record<string, number>, current_page: number, last_page: number, total: number } }>} */
export const fetchEmployerJobs = ({ status, q, page } = {}, options) =>
  api.get('employer/jobs', { ...options, query: { status, q, page } });

export const fetchEmployerJob = (id, options) => api.get(`employer/jobs/${id}`, options).then(unwrap);

export const createJob = (data) => api.post('employer/jobs', data).then(unwrap);

export const updateJob = (id, data) => api.put(`employer/jobs/${id}`, data).then(unwrap);

export const deleteJob = (id) => api.delete(`employer/jobs/${id}`);

// Applicants -------------------------------------------------------------------

/** @returns {Promise<{ data: object[], meta: { job: object, counts: Record<string, number> } }>} */
/** One job's applicants. `perPage` (up to 100) lets the board load the whole job. */
export const fetchApplicants = (jobId, { status, page, perPage } = {}, options) =>
  api.get(`employer/jobs/${jobId}/applications`, { ...options, query: { status, page, per_page: perPage } });

export const fetchApplicant = (id, options) => api.get(`employer/applications/${id}`, options).then(unwrap);

export const changeApplicantStatus = (id, status, note) =>
  api.patch(`employer/applications/${id}/status`, { status, note: note || null }).then(unwrap);

export const saveApplicantNotes = (id, notes) =>
  api.patch(`employer/applications/${id}`, { employer_notes: notes }).then(unwrap);

/** Plain link target for the resume copy that was sent. */
export const applicantResumeUrl = (id) => `${API_BASE}/employer/applications/${id}/resume`;

/**
 * @param {'draft'|'published'|'closed'|'archived'} status
 * @param {number} [expiresInDays] only used when publishing
 */
export const changeJobStatus = (id, status, expiresInDays) =>
  api.patch(`employer/jobs/${id}/status`, { status, expires_in_days: expiresInDays }).then(unwrap);

// Overview and applicants across jobs ------------------------------------------------

export const fetchEmployerOverview = (options) => api.get('employer/overview', options).then(unwrap);

/** @returns {Promise<{ data: object[], meta: { counts: object, statuses: object[], jobs: object[], current_page: number, last_page: number } }>} */
export const fetchAllApplicants = ({ status, job, q, page } = {}, options) =>
  api.get('employer/applications', { ...options, query: { status, job, q, page } });
