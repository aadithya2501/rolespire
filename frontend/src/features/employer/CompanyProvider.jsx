import { useMemo, useState } from 'react';
import { fetchCompany } from '@/api/employer';
import { useFetch } from '@/hooks/useFetch';
import { EmployerContext } from './EmployerContext';

/**
 * Loads the employer's company once for the whole signed-in shell (the rail
 * shows its name and "Post a job" needs it), not once per employer page.
 */
export function CompanyProvider({ children }) {
  const { data, error, isLoading, reload } = useFetch((signal) => fetchCompany({ signal }), 'employer-company');
  const [override, setOverride] = useState(undefined);

  // Local edits (e.g. after saving the company form) win over the fetched copy.
  const company = override !== undefined ? override : data;

  const value = useMemo(
    () => ({ company, setCompany: setOverride, isLoading: isLoading && override === undefined, error, reload }),
    [company, isLoading, override, error, reload],
  );

  return <EmployerContext.Provider value={value}>{children}</EmployerContext.Provider>;
}
