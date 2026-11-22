import { render } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { routes } from '@/app/routes';
import { ToastProvider } from '@/components';
import { AuthProvider } from '@/features/auth/AuthProvider';
import { clearReferenceDataCache } from '@/hooks/useReferenceData';

/** Renders the full app (auth + toasts + routes) at the given path in a memory router. */
export function renderApp(path = '/') {
  clearReferenceDataCache();
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(
    <AuthProvider>
      <ToastProvider>
        <RouterProvider router={router} />
      </ToastProvider>
    </AuthProvider>,
  );
  return router;
}
