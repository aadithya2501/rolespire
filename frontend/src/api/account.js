import { api } from './client';

/** Change the signed-in user's display name. Resolves to the updated user. */
export const updateAccount = (data) => api.put('account', data).then((response) => response.data);

/** Change password; other devices are signed out. */
export const changePassword = (data) => api.put('account/password', data);

/** @returns {Promise<{ type: string, label: string, description: string, enabled: boolean }[]>} */
export const fetchNotificationSettings = (options) => api.get('account/notifications', options).then((response) => response.data);

/** @param {Record<string, boolean>} changes */
export const saveNotificationSettings = (changes) => api.put('account/notifications', changes).then((response) => response.data);
