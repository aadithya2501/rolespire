export const ROLES = Object.freeze({
  SEEKER: 'seeker',
  EMPLOYER: 'employer',
  ADMIN: 'admin',
});

const DASHBOARDS = {
  [ROLES.SEEKER]: '/seeker',
  [ROLES.EMPLOYER]: '/employer',
  [ROLES.ADMIN]: '/admin',
};

/** Home route for a signed-in user of the given role. */
export function dashboardPath(role) {
  return DASHBOARDS[role] ?? '/';
}
