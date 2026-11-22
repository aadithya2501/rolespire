import { AppLayout } from './layouts/AppLayout';
import { RouteError } from './RouteError';
import { AuthLayout } from '@/features/auth/AuthLayout';
import { GuestOnly, RequireAuth } from '@/features/auth/guards';
import { ForgotPasswordPage } from '@/features/auth/pages/ForgotPasswordPage';
import { LoginPage } from '@/features/auth/pages/LoginPage';
import { RegisterPage } from '@/features/auth/pages/RegisterPage';
import { ResetPasswordPage } from '@/features/auth/pages/ResetPasswordPage';
import { ROLES } from '@/features/auth/roles';
import { EmployerDashboard } from '@/features/dashboard/EmployerDashboard';
import { SeekerDashboard } from '@/features/dashboard/SeekerDashboard';
import { HomePage } from '@/features/home/HomePage';
import { JobsPage } from '@/features/jobs/JobsPage';
import { ComingSoon } from '@/features/misc/ComingSoon';
import { NotFoundPage } from '@/features/misc/NotFoundPage';

/**
 * Route table, exported separately so tests can mount it in a memory router.
 * Must be rendered inside <AuthProvider>.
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
          { path: 'employers', element: <ComingSoon title="For employers" phase={2} /> },
          {
            element: <RequireAuth roles={[ROLES.SEEKER]} />,
            children: [{ path: 'seeker', element: <SeekerDashboard /> }],
          },
          {
            element: <RequireAuth roles={[ROLES.EMPLOYER]} />,
            children: [{ path: 'employer', element: <EmployerDashboard /> }],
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
