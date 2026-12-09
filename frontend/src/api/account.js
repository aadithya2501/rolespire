import { api } from './client';

/** Change the signed-in user's display name. Resolves to the updated user. */
export const updateAccount = (data) => api.put('account', data).then((response) => response.data);

/** Change password; other devices are signed out. */
export const changePassword = (data) => api.put('account/password', data);
