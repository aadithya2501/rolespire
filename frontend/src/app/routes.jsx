import { Outlet } from 'react-router';
import { AppLayout } from './layouts/AppLayout';
import { lazyRoute } from './lazyRoute';
import { RouteError } from './RouteError';
import { GuestOnly, RequireAuth } from '@/features/auth/guards';
import { ROLES } from '@/features/auth/roles';
import { HomePage } from '@/features/home/HomePage';
import { SavedJobsProvider } from '@/features/jobs/SavedJobsProvider';
import { CompanyPublicPage } from '@/features/jobs/pages/CompanyPublicPage';
import { JobDetailPage } from '@/features/jobs/pages/JobDetailPage';
import { JobSearchPage } from '@/features/jobs/pages/JobSearchPage';
import { EmployersPage } from '@/features/home/EmployersPage';
import { NotFoundPage } from '@/features/misc/NotFoundPage';

/*
 * Code splitting: the employer area, the job seeker area and the sign-in
 * screens are loaded on demand, so a visitor opening the home page doesn't
 * download the job editor. Each group is one chunk (all its routes import
 * the same module).
 */
const employer = () => import('@/features/employer');
const seeker = () => import('@/features/seeker');
const account = () => import('@/features/account');
const authScreens = () => import('@/features/auth/screens');

const load = (chunk, name) => lazyRoute(chunk, name);

/**
 * Route table, exported separately so tests can mount it in a memory router.
 * Must be rendered inside <AuthProvider> and <ToastProvider>.
 */
export const routes = [
  {
    errorElement: <RouteError />,
    // Saved-job state is shared by the public pages and the signed-in shell.
    element: (
      <SavedJobsProvider>
        <Outlet />
      </SavedJobsProvider>
    ),
    // Shown while a lazy chunk loads on the very first page view.
    hydrateFallbackElement: null,
    children: [
      {
        element: <AppLayout />,
        children: [
          { index: true, element: <HomePage /> },
          // Public pages stay in the main bundle: they are where visitors land.
          { path: 'jobs', element: <JobSearchPage /> },
          { path: 'jobs/:slug', element: <JobDetailPage /> },
          { path: 'companies/:slug', element: <CompanyPublicPage /> },
          { path: 'employers', element: <EmployersPage /> },
          // Opened from emails: work signed in or not.
          { path: 'verify-email', lazy: load(account, 'VerifyEmailPage') },
          { path: 'email/unsubscribe', lazy: load(account, 'UnsubscribePage') },
          {
            element: <RequireAuth />,
            children: [{ path: 'account', lazy: load(account, 'AccountPage') }],
          },
          { path: '*', element: <NotFoundPage /> },
        ],
      },
      // The signed-in areas bring their own shell (AppShell), so they sit outside AppLayout.
      {
        element: <RequireAuth roles={[ROLES.SEEKER]} />,
        children: [
          {
            path: 'seeker',
            lazy: load(seeker, 'SeekerLayout'),
            children: [
              { index: true, lazy: load(seeker, 'SeekerOverviewPage') },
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
        element: <RequireAuth roles={[ROLES.EMPLOYER]} />,
        children: [
          {
            path: 'employer',
            lazy: load(employer, 'EmployerLayout'),
            children: [
              { index: true, lazy: load(employer, 'EmployerOverviewPage') },
              { path: 'company', lazy: load(employer, 'CompanyPage') },
              { path: 'jobs', lazy: load(employer, 'EmployerJobsPage') },
              { path: 'jobs/new', lazy: load(employer, 'JobEditorPage') },
              { path: 'jobs/:jobId/edit', lazy: load(employer, 'JobEditorPage') },
              { path: 'jobs/:jobId/applicants', lazy: load(employer, 'ApplicantsPage') },
              { path: 'applicants', lazy: load(employer, 'AllApplicantsPage') },
              { path: 'applicants/:applicationId', lazy: load(employer, 'ApplicantPage') },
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
