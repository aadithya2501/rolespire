import { isRouteErrorResponse, useRouteError } from 'react-router';
import { Button } from '@/components';
import styles from './RouteError.module.scss';
import { usePageTitle } from '@/hooks/usePageTitle';

/** Fallback UI for errors thrown while rendering a route. */
export function RouteError() {
  usePageTitle('Something went wrong');
  const error = useRouteError();
  const message = isRouteErrorResponse(error)
    ? `${error.status} — ${error.statusText}`
    : 'An unexpected error occurred.';

  if (import.meta.env.DEV) console.error(error);

  return (
    <main className={styles.wrap}>
      <h1>Something went wrong</h1>
      <p>{message}</p>
      <Button to="/" variant="secondary">
        Back to home
      </Button>
    </main>
  );
}
