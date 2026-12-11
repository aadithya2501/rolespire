import { Suspense } from 'react';
import { lazyComponent } from '@/app/lazyRoute';
import { useAuth } from '@/features/auth/AuthProvider';
import { AppLayout } from './AppLayout';

// Guests never use the signed-in layout (rail, tabs, menus, company), so it is not part of the
// first load (spec §9). It is fetched early: on the sign-in pages, and at start-up in a browser
// that was signed in (RootLayout).
const SignedInShell = lazyComponent(() => import('./SignedInShell'), 'SignedInShell');

/** Starts fetching the signed-in layout (from the sign-in pages, and at start-up). */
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

  // One boundary round both layouts: while the signed-in layout's code is still on its way,
  // the page on screen stays (the session restore is a transition, see AuthProvider).
  return <Suspense fallback={null}>{status === 'authenticated' ? <SignedInShell /> : <AppLayout />}</Suspense>;
}
