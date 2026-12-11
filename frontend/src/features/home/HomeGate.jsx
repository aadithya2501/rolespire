import { Navigate, useLocation } from 'react-router';
import { useAuth } from '@/features/auth/AuthProvider';
import { dashboardPath } from '@/features/auth/roles';
import { mightBeSignedIn } from '@/features/auth/sessionHint';
import { HomePage } from './HomePage';

/**
 * "/": guests see the home page; signed-in people go to their own home (spec 6.1).
 * A browser that was never signed in gets the home page at once, without waiting for
 * the session check (it is the largest paint of a first visit).
 */
export function HomeGate() {
  const { status, user } = useAuth();
  const { state } = useLocation();

  if (status === 'loading' && mightBeSignedIn()) return null;
  if (status === 'authenticated' && !state?.signingOut) return <Navigate to={dashboardPath(user.role)} replace />;
  return <HomePage />;
}
