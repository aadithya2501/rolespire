import { API_BASE } from '@/config';
import { api } from './client';

const unwrap = (response) => response.data;

// Resumes ----------------------------------------------------------------------

/** @returns {Promise<{ data: object[], meta: { max: number } }>} */
export const fetchResumes = (options) => api.get('seeker/resumes', options);

export function uploadResume(file, { label, isDefault } = {}) {
  const form = new FormData();
  form.append('file', file);
  if (label) form.append('label', label);
  if (isDefault) form.append('is_default', '1');
  return api.post('seeker/resumes', form).then(unwrap);
}

export const updateResume = (id, data) => api.patch(`seeker/resumes/${id}`, data).then(unwrap);

export const deleteResume = (id) => api.delete(`seeker/resumes/${id}`);

/** Plain link target: the browser downloads it with the session cookie. */
export const resumeDownloadUrl = (id) => `${API_BASE}/seeker/resumes/${id}/download`;

// Applications ------------------------------------------------------------------

/**
 * Apply with a saved resume or a new file.
 * @param {number} jobId
 * @param {{ resumeId?: number, file?: File, coverLetter?: string }} choice
 */
export function applyToJob(jobId, { resumeId, file, coverLetter }) {
  if (file) {
    const form = new FormData();
    form.append('file', file);
    if (coverLetter) form.append('cover_letter', coverLetter);
    return api.post(`jobs/${jobId}/apply`, form).then(unwrap);
  }
  return api.post(`jobs/${jobId}/apply`, { resume_id: resumeId, cover_letter: coverLetter || null }).then(unwrap);
}

export const fetchMyApplications = (options) => api.get('seeker/applications', options).then(unwrap);

export const fetchMyApplication = (id, options) => api.get(`seeker/applications/${id}`, options).then(unwrap);

export const withdrawApplication = (id) => api.patch(`seeker/applications/${id}/withdraw`).then(unwrap);

// Overview and profile --------------------------------------------------------------

export const fetchSeekerOverview = (options) => api.get('seeker/overview', options).then(unwrap);

/** @returns {Promise<{ data: object, meta: { checklist: object, max_skills: number } }>} */
export const fetchProfile = (options) => api.get('seeker/profile', options);

export const saveProfile = (profile) => api.put('seeker/profile', profile);

// Saved jobs ---------------------------------------------------------------------------

/** @returns {Promise<{ data: { job: object, is_available: boolean, saved_at: string, application: object|null }[], meta: { max: number } }>} */
export const fetchSavedJobs = (options) => api.get('seeker/saved-jobs', options);

export const saveJob = (jobId) => api.put(`seeker/saved-jobs/${jobId}`);

export const unsaveJob = (jobId) => api.delete(`seeker/saved-jobs/${jobId}`);

/** Just the saved job ids (for bookmark buttons). */
export const fetchSavedJobIds = (options) => api.get('seeker/saved-jobs', { ...options, query: { ids: 1 } }).then(unwrap);
