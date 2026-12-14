import { AppLayout } from './layouts/AppLayout';
import { BootScreen } from './layouts/BootScreen';
import { RootLayout } from './layouts/RootLayout';
import { ShellSwitch } from './layouts/ShellSwitch';
import { lazyRoute } from './lazyRoute';
import { RouteError } from './RouteError';
import { GuestOnly, RequireAuth } from '@/features/auth/guards';
import { ROLES } from '@/features/auth/roles';
import { HomeGate } from '@/features/home/HomeGate';
import { JobDetailPage } from '@/features/jobs/pages/JobDetailPage';
import { JobSearchPage } from '@/features/jobs/pages/JobSearchPage';
import { NotFoundPage } from '@/features/misc/NotFoundPage';

/*
 * Code splitting: the employer area, the job seeker area, the admin area and the sign-in
 * screens are loaded on demand, so a visitor opening the home page doesn't
 * download the job editor. Each group is one chunk (all its routes import
 * the same module).
 */
const employer = () => import('@/features/employer');
const seeker = () => import('@/features/seeker');
const account = () => import('@/features/account');
const admin = () => import('@/features/admin');
const authScreens = () => import('@/features/auth/screens');
// Public pages outside the first-visit path (home, search, a job): their own small chunks.
const employersPage = () => import('@/features/home/EmployersPage');
const companyPage = () => import('@/features/jobs/pages/CompanyPublicPage');
const legal = () => import('@/features/legal');

const load = (chunk, name) => lazyRoute(chunk, name);

// Working pages get the wide container (see SeekerLayout, EmployerLayout).
const WIDE = { wide: true };

/**
 * Route table, exported separately so tests can mount it in a memory router.
 * Must be rendered inside <AuthProvider> and <ToastProvider>.
 */
export const routes = [
  {
    errorElement: <RouteError />,
    // Saved-job state, the page-change bar, offline notice, scroll and announcements.
    element: <RootLayout />,
    // Shown while a lazy chunk loads on the very first page view.
    hydrateFallbackElement: <BootScreen />,
    children: [
      // Always the public layout: reached while signed out or from emails (spec 6.1).
      {
        element: <AppLayout />,
        children: [
          { index: true, element: <HomeGate /> },
          { path: 'employers', lazy: load(employersPage, 'EmployersPage') },
          { path: 'verify-email', lazy: load(account, 'VerifyEmailPage') },
          { path: 'email/unsubscribe', lazy: load(account, 'UnsubscribePage') },
          { path: 'privacy', lazy: load(legal, 'PrivacyPage') },
          { path: 'terms', lazy: load(legal, 'TermsPage') },
          { path: '*', element: <NotFoundPage /> },
        ],
      },
      // Everything a signed-in person opens sits in one signed-in shell (ShellSwitch);
      // the public pages here show the public layout to guests.
      {
        element: <ShellSwitch />,
        children: [
          // Public pages stay in the main bundle: they are where visitors land.
          { path: 'jobs', element: <JobSearchPage /> },
          // On phones the job page's Apply bar replaces the bottom tabs.
          { path: 'jobs/:slug', element: <JobDetailPage />, handle: { hideTabs: true } },
          { path: 'companies/:slug', lazy: load(companyPage, 'CompanyPublicPage') },
          {
            element: <RequireAuth />,
            children: [{ path: 'account', lazy: load(account, 'AccountPage') }],
          },
          // The signed-in areas share the same shell, so moving between them keeps it.
          {
            element: <RequireAuth roles={[ROLES.SEEKER]} />,
            children: [
              {
                path: 'seeker',
                lazy: load(seeker, 'SeekerLayout'),
                children: [
                  { index: true, lazy: load(seeker, 'SeekerOverviewPage'), handle: WIDE },
                  { path: 'applications', lazy: load(seeker, 'MyApplicationsPage') },
                  { path: 'applications/:applicationId', lazy: load(seeker, 'MyApplicationPage') },
                  { path: 'saved', lazy: load(seeker, 'SavedJobsPage') },
                  { path: 'resumes', lazy: load(seeker, 'ResumesPage') },
                  { path: 'profile', lazy: load(seeker, 'ProfilePage') },
                ],
              },
            ],
          },
          {
            element: <RequireAuth roles={[ROLES.ADMIN]} />,
            children: [
              {
                path: 'admin',
                lazy: load(admin, 'AdminLayout'),
                children: [
                  { index: true, lazy: load(admin, 'ReportsPage'), handle: WIDE },
                  { path: 'jobs/:jobId', lazy: load(admin, 'JobReviewPage'), handle: WIDE },
                  { path: 'accounts', lazy: load(admin, 'AccountsPage'), handle: WIDE },
                  { path: 'activity', lazy: load(admin, 'ActivityPage'), handle: WIDE },
                ],
              },
            ],
          },
          {
            element: <RequireAuth roles={[ROLES.EMPLOYER]} />,
            children: [
              {
                path: 'employer',
                lazy: load(employer, 'EmployerLayout'),
                children: [
                  { index: true, lazy: load(employer, 'EmployerOverviewPage'), handle: WIDE },
                  { path: 'company', lazy: load(employer, 'CompanyPage') },
                  { path: 'jobs', lazy: load(employer, 'EmployerJobsPage'), handle: WIDE },
                  { path: 'jobs/new', lazy: load(employer, 'JobEditorPage') },
                  { path: 'jobs/:jobId/edit', lazy: load(employer, 'JobEditorPage') },
                  { path: 'jobs/:jobId/applicants', lazy: load(employer, 'ApplicantsPage'), handle: WIDE },
                  { path: 'applicants', lazy: load(employer, 'AllApplicantsPage'), handle: WIDE },
                  { path: 'applicants/:applicationId', lazy: load(employer, 'ApplicantPage') },
                ],
              },
            ],
          },
        ],
      },
      {
        lazy: load(authScreens, 'AuthLayout'),
        children: [
          {
            element: <GuestOnly />,
            children: [
              { path: 'login', lazy: load(authScreens, 'LoginPage') },
              { path: 'register', lazy: load(authScreens, 'RegisterPage') },
              { path: 'forgot-password', lazy: load(authScreens, 'ForgotPasswordPage') },
            ],
          },
          // Reachable while signed in too: the emailed link must always work.
          { path: 'reset-password', lazy: load(authScreens, 'ResetPasswordPage') },
        ],
      },
    ],
  },
];
