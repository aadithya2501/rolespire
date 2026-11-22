import { Navigate, Outlet, useLocation, useSearchParams } from 'react-router';
import { safeRedirect } from '@/lib/validation';
import { useAuth } from './AuthProvider';
import { dashboardPath } from './roles';
import styles from './guards.module.scss';

function SessionLoader() {
  return (
    <div className={styles.loader} role="status">
      <span className={styles.spinner} aria-hidden="true" />
      <span className="visually-hidden">Checking your session…</span>
    </div>
  );
}

/**
 * Protects child routes. Guests are sent to /login (with a return path);
 * signed-in users with the wrong role are sent to their own dashboard.
 * @param {{ roles?: string[] }} props
 */
export function RequireAuth({ roles }) {
  const { status, user } = useAuth();
  const location = useLocation();

  if (status === 'loading') return <SessionLoader />;

  if (status === 'guest') {
    const next = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/login?next=${next}`} replace />;
  }

  if (roles && !roles.includes(user.role)) {
    return <Navigate to={dashboardPath(user.role)} replace />;
  }

  return <Outlet />;
}

/** Keeps signed-in users away from login/register pages. */
export function GuestOnly() {
  const { status, user } = useAuth();
  const [params] = useSearchParams();

  if (status === 'loading') return <SessionLoader />;

  if (status === 'authenticated') {
    return <Navigate to={safeRedirect(params.get('next'), dashboardPath(user.role))} replace />;
  }

  return <Outlet />;
}
