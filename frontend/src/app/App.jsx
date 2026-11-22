import { createBrowserRouter, RouterProvider } from 'react-router';
import { ToastProvider } from '@/components';
import { AuthProvider } from '@/features/auth/AuthProvider';
import { routes } from './routes';

const router = createBrowserRouter(routes);

export function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <RouterProvider router={router} />
      </ToastProvider>
    </AuthProvider>
  );
}
