import { api } from './client';

const unwrap = (response) => response.data;

/** Current user, or throws ApiError(401) when signed out. */
export const fetchCurrentUser = (options) =>
  api.get('auth/me', { ...options, skipAuthEvent: true }).then(unwrap);

/** @param {{ email: string, password: string, remember?: boolean }} credentials */
export const login = (credentials) => api.post('auth/login', credentials).then(unwrap);

/** @param {{ name: string, email: string, password: string, password_confirmation: string, role: 'seeker'|'employer' }} data */
export const register = (data) => api.post('auth/register', data).then(unwrap);

export const logout = () => api.post('auth/logout');

/** @returns {Promise<{ message: string }>} */
export const requestPasswordReset = (email, botChecks = {}) => api.post('auth/forgot-password', { email, ...botChecks });

/** @param {{ token: string, email: string, password: string, password_confirmation: string }} data */
export const resetPassword = (data) => api.post('auth/reset-password', data);

/**
 * Confirms an email from the link's parameters (id, hash, expires, signature).
 * @returns {Promise<{ message: string, data: object }>}
 */
export const verifyEmail = ({ id, hash, expires, signature }) =>
  api.post(`auth/email/verify/${encodeURIComponent(id)}/${encodeURIComponent(hash)}`, undefined, { query: { expires, signature } });

/** Sends the confirmation link again. */
export const resendVerification = () => api.post('auth/email/verification-notification');
