import { useEffect } from 'react';
import { Outlet, ScrollRestoration } from 'react-router';
import { mightBeSignedIn } from '@/features/auth/sessionHint';
import { SavedJobsProvider } from '@/features/jobs/SavedJobsProvider';
import { NavigationProgress } from './NavigationProgress';
import { OfflineNotice } from './OfflineNotice';
import { RouteAnnouncer } from './RouteAnnouncer';
import { preloadSignedInShell } from './ShellSwitch';

/** Keyed by path: a new page starts at the top; search or filter changes keep the place. */
const scrollKey = (location) => location.pathname;

/** Around every page: shared saved-job state, the page-change bar, offline notice, scroll and announcements. */
export function RootLayout() {
  // A browser that was signed in fetches the signed-in layout alongside the session check,
  // whichever page it opens on.
  useEffect(() => {
    if (mightBeSignedIn()) preloadSignedInShell();
  }, []);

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
