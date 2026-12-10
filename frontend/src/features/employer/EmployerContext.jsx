import { createContext, useContext } from 'react';

/**
 * The employer's company profile (or null until it is set up), loaded once by
 * CompanyProvider around the signed-in shell, so the rail and every employer
 * page share it.
 *
 * @type {React.Context<{ company: object|null, setCompany: (c: object) => void, isLoading: boolean, error: Error|null, reload: () => void }>}
 */
export const EmployerContext = createContext(null);

export function useEmployer() {
  const context = useContext(EmployerContext);
  if (!context) throw new Error('useEmployer must be used inside <CompanyProvider>.');
  return context;
}
