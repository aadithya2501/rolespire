import { useContext } from 'react';
import { Outlet, useLocation } from 'react-router';
import { fetchReportQueue } from '@/api/admin';
import { useAuth } from '@/features/auth/AuthProvider';
import { ROLES } from '@/features/auth/roles';
import { CompanyProvider } from '@/features/employer/CompanyProvider';
import { EmployerContext } from '@/features/employer/EmployerContext';
import { useFetch } from '@/hooks/useFetch';
import { AppShell } from './AppShell';

/** The one signed-in shell; for employers it shows the company and hides "Post a job" until there is one. */
function Shell({ counts }) {
  const employer = useContext(EmployerContext); // null for job seekers and admins

  let subtitle;
  if (employer) subtitle = employer.isLoading ? '' : employer.company?.name;

  return (
    <AppShell subtitle={subtitle} showAction={employer ? Boolean(employer.company) : true} counts={counts}>
      <Outlet />
    </AppShell>
  );
}

/** Admins see how many reported jobs wait for a decision, refreshed as they move between pages. */
function AdminShell() {
  const { pathname } = useLocation();
  const { data } = useFetch((signal) => fetchReportQueue({}, { signal }), pathname);

  return <Shell counts={{ '/admin': data?.meta?.open_jobs ?? 0 }} />;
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
  if (user.role === ROLES.ADMIN) return <AdminShell />;
  return <Shell />;
}
