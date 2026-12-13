/**
 * Registers the service worker (public/sw.js, served at /sw.js) for the whole site, in
 * production builds only: the dev server doesn't serve it, and a worker would get in the way
 * of hot reload.
 *
 * @param {{ production: boolean, container?: ServiceWorkerContainer }} options
 */
export function registerServiceWorker({ production, container = globalThis.navigator?.serviceWorker }) {
  if (!production || !container) return;
  container.register('/sw.js', { scope: '/' }).catch(() => {
    // Without it the site works as before, just without the offline page.
  });
}
