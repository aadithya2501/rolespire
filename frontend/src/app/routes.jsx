import { AppLayout } from './layouts/AppLayout';
import { RouteError } from './RouteError';
import { AuthLayout } from '@/features/auth/AuthLayout';
import { GuestOnly, RequireAuth } from '@/features/auth/guards';
import { ForgotPasswordPage } from '@/features/auth/pages/ForgotPasswordPage';
import { LoginPage } from '@/features/auth/pages/LoginPage';
import { RegisterPage } from '@/features/auth/pages/RegisterPage';
import { ResetPasswordPage } from '@/features/auth/pages/ResetPasswordPage';
import { ROLES } from '@/features/auth/roles';
import { SeekerDashboard } from '@/features/dashboard/SeekerDashboard';
import { EmployerLayout } from '@/features/employer/EmployerLayout';
import { CompanyPage } from '@/features/employer/pages/CompanyPage';
import { EmployerJobsPage } from '@/features/employer/pages/EmployerJobsPage';
import { EmployerOverviewPage } from '@/features/employer/pages/EmployerOverviewPage';
import { JobEditorPage } from '@/features/employer/pages/JobEditorPage';
import { HomePage } from '@/features/home/HomePage';
import { JobsPage } from '@/features/jobs/JobsPage';
import { ComingSoon } from '@/features/misc/ComingSoon';
import { NotFoundPage } from '@/features/misc/NotFoundPage';

/**
 * Route table, exported separately so tests can mount it in a memory router.
 * Must be rendered inside <AuthProvider> and <ToastProvider>.
 */
export const routes = [
  {
    errorElement: <RouteError />,
    children: [
      {
        element: <AppLayout />,
        children: [
          { index: true, element: <HomePage /> },
          { path: 'jobs', element: <JobsPage /> },
          { path: 'employers', element: <ComingSoon title="For employers" phase={3} /> },
          {
            element: <RequireAuth roles={[ROLES.SEEKER]} />,
            children: [{ path: 'seeker', element: <SeekerDashboard /> }],
          },
          {
            element: <RequireAuth roles={[ROLES.EMPLOYER]} />,
            children: [
              {
                path: 'employer',
                element: <EmployerLayout />,
                children: [
                  { index: true, element: <EmployerOverviewPage /> },
                  { path: 'company', element: <CompanyPage /> },
                  { path: 'jobs', element: <EmployerJobsPage /> },
                  { path: 'jobs/new', element: <JobEditorPage /> },
                  { path: 'jobs/:jobId/edit', element: <JobEditorPage /> },
                ],
              },
            ],
          },
          { path: '*', element: <NotFoundPage /> },
        ],
      },
      {
        element: <AuthLayout />,
        children: [
          {
            element: <GuestOnly />,
            children: [
              { path: 'login', element: <LoginPage /> },
              { path: 'register', element: <RegisterPage /> },
              { path: 'forgot-password', element: <ForgotPasswordPage /> },
            ],
          },
          // Reachable while signed in too: the emailed link must always work.
          { path: 'reset-password', element: <ResetPasswordPage /> },
        ],
      },
    ],
  },
];
