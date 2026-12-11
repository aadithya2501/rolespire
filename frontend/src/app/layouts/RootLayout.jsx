import { Outlet, ScrollRestoration } from 'react-router';
import { SavedJobsProvider } from '@/features/jobs/SavedJobsProvider';
import { NavigationProgress } from './NavigationProgress';
import { OfflineNotice } from './OfflineNotice';
import { RouteAnnouncer } from './RouteAnnouncer';

/** Keyed by path: a new page starts at the top; search or filter changes keep the place. */
const scrollKey = (location) => location.pathname;

/** Around every page: shared saved-job state, the page-change bar, offline notice, scroll and announcements. */
export function RootLayout() {
  return (
    <SavedJobsProvider>
      <NavigationProgress />
      <OfflineNotice />
      <Outlet />
      <RouteAnnouncer />
      <ScrollRestoration getKey={scrollKey} />
    </SavedJobsProvider>
  );
}
