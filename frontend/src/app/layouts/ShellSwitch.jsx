import { Suspense, useEffect } from 'react';
import { lazyComponent } from '@/app/lazyRoute';
import { useAuth } from '@/features/auth/AuthProvider';
import { mightBeSignedIn } from '@/features/auth/sessionHint';
import { AppLayout } from './AppLayout';

// Guests never use the signed-in layout (rail, tabs, menus, company), so it is not part of the
// first load (spec §9). It is fetched early enough not to be waited for: see the preloads below.
const SignedInShell = lazyComponent(() => import('./SignedInShell'), 'SignedInShell');

/** Starts fetching the signed-in layout, e.g. from the sign-in pages. */
export function preloadSignedInShell() {
  SignedInShell.preload();
}

/**
 * Every page a signed-in person can open: inside one signed-in shell (so it
 * isn't rebuilt between areas and focus stays put); the public layout for
 * guests. While the session is being checked the public layout shows, so
 * guests never wait. The areas' own guards (RequireAuth) send guests to sign in.
 */
export function ShellSwitch() {
  const { status } = useAuth();

  // A browser that was signed in fetches the layout alongside the session check.
  useEffect(() => {
    if (mightBeSignedIn()) SignedInShell.preload();
  }, []);

  if (status !== 'authenticated') return <AppLayout />;
  return (
    <Suspense fallback={null}>
      <SignedInShell />
    </Suspense>
  );
}
