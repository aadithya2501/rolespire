import { useContext } from 'react';
import { Outlet } from 'react-router';
import { useAuth } from '@/features/auth/AuthProvider';
import { ROLES } from '@/features/auth/roles';
import { CompanyProvider } from '@/features/employer/CompanyProvider';
import { EmployerContext } from '@/features/employer/EmployerContext';
import { AppShell } from './AppShell';

/** The one signed-in shell; for employers it shows the company and hides "Post a job" until there is one. */
function Shell() {
  const employer = useContext(EmployerContext); // null for job seekers

  let subtitle;
  if (employer) subtitle = employer.isLoading ? '' : employer.company?.name;

  return (
    <AppShell subtitle={subtitle} showAction={employer ? Boolean(employer.company) : true}>
      <Outlet />
    </AppShell>
  );
}

/** The signed-in layout, in its own chunk (see ShellSwitch). Employers get their company too. */
export function SignedInShell() {
  const { user } = useAuth();

  if (user.role === ROLES.EMPLOYER) {
    return (
      <CompanyProvider>
        <Shell />
      </CompanyProvider>
    );
  }
  return <Shell />;
}
