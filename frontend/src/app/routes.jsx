import { AppLayout } from './layouts/AppLayout';
import { RouteError } from './RouteError';
import { HomePage } from '@/features/home/HomePage';
import { JobsPage } from '@/features/jobs/JobsPage';
import { ComingSoon } from '@/features/misc/ComingSoon';
import { NotFoundPage } from '@/features/misc/NotFoundPage';

/**
 * Route table, exported separately so tests can mount it in a memory router.
 * Role-protected routes (seeker/employer dashboards) are added in Phase 1.
 */
export const routes = [
  {
    element: <AppLayout />,
    errorElement: <RouteError />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'jobs', element: <JobsPage /> },
      { path: 'login', element: <ComingSoon title="Sign in" phase={1} /> },
      { path: 'register', element: <ComingSoon title="Create an account" phase={1} /> },
      { path: 'employers', element: <ComingSoon title="For employers" phase={2} /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
];
