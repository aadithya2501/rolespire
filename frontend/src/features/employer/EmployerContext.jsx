import { createContext, useContext } from 'react';

/**
 * Shared state for the employer area: the company profile (or null until it
 * is set up) loaded once by EmployerLayout.
 *
 * @type {React.Context<{ company: object|null, setCompany: (c: object) => void, isLoading: boolean, error: Error|null }>}
 */
export const EmployerContext = createContext(null);

export function useEmployer() {
  const context = useContext(EmployerContext);
  if (!context) throw new Error('useEmployer must be used inside <EmployerLayout>.');
  return context;
}
