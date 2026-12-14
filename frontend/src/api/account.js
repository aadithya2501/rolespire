import { API_BASE } from '@/config';
import { api } from './client';

/** Change the signed-in user's display name. Resolves to the updated user. */
export const updateAccount = (data) => api.put('account', data).then((response) => response.data);

/** Change password; other devices are signed out. */
export const changePassword = (data) => api.put('account/password', data);

/** @returns {Promise<{ type: string, label: string, description: string, enabled: boolean }[]>} */
export const fetchNotificationSettings = (options) => api.get('account/notifications', options).then((response) => response.data);

/** @param {Record<string, boolean>} changes */
export const saveNotificationSettings = (changes) => api.put('account/notifications', changes).then((response) => response.data);

/** Turns one email off from the signed link in that email (no sign-in). */
export const unsubscribe = ({ user, type, signature }) =>
  api.post(`email/unsubscribe/${encodeURIComponent(user)}/${encodeURIComponent(type)}`, undefined, { query: { signature } });

/** GET /account/data — the person's data as a ZIP (download it with downloadFile). */
export const MY_DATA_URL = `${API_BASE}/account/data`;

/** DELETE /account { password } — erases the account; the session ends on the server. */
export const deleteAccount = (password) => api.delete('account', { body: { password } });
