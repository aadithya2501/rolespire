import { useContext } from 'react';
import { Outlet } from 'react-router';
import { useAuth } from '@/features/auth/AuthProvider';
import { ROLES } from '@/features/auth/roles';
import { CompanyProvider } from '@/features/employer/CompanyProvider';
import { EmployerContext } from '@/features/employer/EmployerContext';
import { AppLayout } from './AppLayout';
import { AppShell } from './AppShell';

/** The one signed-in shell; for employers it shows the company and hides "Post a job" until there is one. */
function SignedInShell() {
  const employer = useContext(EmployerContext); // null for job seekers

  let subtitle;
  if (employer) subtitle = employer.isLoading ? '' : employer.company?.name;

  return (
    <AppShell subtitle={subtitle} showAction={employer ? Boolean(employer.company) : true}>
      <Outlet />
    </AppShell>
  );
}

/**
 * Every page a signed-in person can open: inside one signed-in shell (so it
 * isn't rebuilt between areas and focus stays put); the public layout for
 * guests. While the session is being checked the public layout shows, so
 * guests never wait. The areas' own guards (RequireAuth) send guests to sign in.
 */
export function ShellSwitch() {
  const { status, user } = useAuth();

  if (status !== 'authenticated') return <AppLayout />;
  if (user.role === ROLES.EMPLOYER) {
    return (
      <CompanyProvider>
        <SignedInShell />
      </CompanyProvider>
    );
  }
  return <SignedInShell />;
}
