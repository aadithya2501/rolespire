import { useCallback } from 'react';
import { useNavigate } from 'react-router';
import { useAuth } from './AuthProvider';

/**
 * Signs out and lands on the home page. It leaves the current page first:
 * a protected page's guard would otherwise send the now-guest to
 * /login?next=…. The `signingOut` flag stops "/" (HomeGate) from sending a
 * person who is still signed in for a moment back to their home.
 */
export function useSignOut() {
  const { logout } = useAuth();
  const navigate = useNavigate();

  return useCallback(async () => {
    navigate('/', { replace: true, state: { signingOut: true } });
    await logout();
  }, [logout, navigate]);
}
