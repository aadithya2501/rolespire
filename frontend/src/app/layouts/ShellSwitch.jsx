import { Outlet } from 'react-router';
import { useAuth } from '@/features/auth/AuthProvider';
import { AppLayout } from './AppLayout';
import { AppShell } from './AppShell';

/**
 * Pages anyone can open (search, a job, a company, the account page): inside
 * the signed-in shell when signed in, the public layout otherwise. While the
 * session is being checked the public layout shows, so guests never wait.
 */
export function ShellSwitch() {
  const { status } = useAuth();

  if (status === 'authenticated') {
    return (
      <AppShell>
        <Outlet />
      </AppShell>
    );
  }
  return <AppLayout />;
}
