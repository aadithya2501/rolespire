import { ROLES } from '@/features/auth/roles';

/**
 * @typedef {{ to: string, label: string, icon: string, end?: boolean }} NavItem
 * @typedef {{
 *   rail: NavItem[],            desktop rail (≥ 1024px)
 *   tabs: NavItem[],            phone bottom tabs, before the overflow tab
 *   moreTab: { label: string, icon: string },
 *   more: NavItem[],            inside the overflow tab's sheet (plus Sign out)
 *   action?: { to: string, label: string },
 * }} Navigation
 */

const ACCOUNT = { to: '/account', label: 'Account', icon: 'settings' };

const SEEKER = {
  home: { to: '/seeker', label: 'Home', icon: 'home', end: true },
  jobs: { to: '/jobs', label: 'Jobs', icon: 'search' },
  saved: { to: '/seeker/saved', label: 'Saved', icon: 'bookmark' },
  applications: { to: '/seeker/applications', label: 'Applications', icon: 'send' },
  resumes: { to: '/seeker/resumes', label: 'Resumes', icon: 'file' },
  profile: { to: '/seeker/profile', label: 'Profile', icon: 'user' },
};

const ADMIN = {
  reports: { to: '/admin', label: 'Reports', icon: 'flag', end: true },
  accounts: { to: '/admin/accounts', label: 'Accounts', icon: 'users' },
  activity: { to: '/admin/activity', label: 'Activity', icon: 'list' },
};

const EMPLOYER = {
  overview: { to: '/employer', label: 'Overview', icon: 'grid', end: true },
  jobs: { to: '/employer/jobs', label: 'Jobs', icon: 'briefcase' },
  applicants: { to: '/employer/applicants', label: 'Applicants', icon: 'users' },
  company: { to: '/employer/company', label: 'Company', icon: 'building' },
};

/**
 * The signed-in navigation for a role (spec 6.1).
 * @param {string} role
 * @returns {Navigation}
 */
export function navFor(role) {
  if (role === ROLES.ADMIN) {
    const { reports, accounts, activity } = ADMIN;
    return {
      rail: [reports, accounts, activity],
      tabs: [reports, accounts, activity],
      moreTab: { label: 'Me', icon: 'user' },
      more: [ACCOUNT],
    };
  }

  if (role === ROLES.EMPLOYER) {
    const { overview, jobs, applicants, company } = EMPLOYER;
    return {
      rail: [overview, jobs, applicants, company],
      tabs: [overview, jobs, applicants],
      moreTab: { label: 'More', icon: 'more' },
      more: [company, ACCOUNT],
      action: { to: '/employer/jobs/new', label: 'Post a job' },
    };
  }

  const { home, jobs, saved, applications, resumes, profile } = SEEKER;
  return {
    rail: [home, jobs, saved, applications, resumes, profile],
    tabs: [home, jobs, saved],
    moreTab: { label: 'Me', icon: 'user' },
    more: [applications, resumes, profile, ACCOUNT],
  };
}
