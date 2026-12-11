import { lazy } from 'react';

const RELOADED_AT = 'lazy-route-reloaded-at';
/** A chunk failing again this soon after a reload is a real error, not a stale deploy. */
const RELOAD_WINDOW_MS = 2 * 60 * 1000;

function reloadedRecently() {
  try {
    const at = Number(sessionStorage.getItem(RELOADED_AT));
    return at > 0 && Date.now() - at < RELOAD_WINDOW_MS;
  } catch {
    return true; // storage unavailable: no automatic reloads, the error page shows instead
  }
}

function markReload() {
  try {
    sessionStorage.setItem(RELOADED_AT, String(Date.now()));
  } catch {
    // Storage unavailable: reloadedRecently() already refuses.
  }
}

/**
 * React Router `lazy` loader: imports `chunk` and renders its export `name`.
 *
 * After a deploy, an open tab may ask for a chunk file that no longer exists.
 * The first such failure reloads the page to fetch the new build; another failure
 * within a couple of minutes is a real error and reaches the error page (so a
 * chunk that keeps failing can never reload the page in a loop). Offline, nothing
 * reloads: the page would only turn into the browser's offline error.
 *
 * @param {() => Promise<object>} chunk dynamic import
 * @param {string} name export to render
 * @param {() => void} [reload] injectable for tests
 */
export function lazyRoute(chunk, name, reload = () => window.location.reload()) {
  return async () => {
    try {
      const module = await chunk();
      return { Component: module[name] };
    } catch (error) {
      if (reloadedRecently() || navigator.onLine === false) throw error;
      markReload();
      reload();
      return new Promise(() => {}); // the page is reloading; never settle
    }
  };
}

/**
 * A component loaded from its own chunk the first time it renders (inside a Suspense
 * boundary). `preload()` starts the download early, for example when a pointer
 * reaches the button that will need it; a preload never reloads the page.
 *
 * Essential parts (a layout, a form) follow lazyRoute's reload rule when they fail to
 * load. `optional` parts (a share menu, an account menu) never reload the page: their
 * failure goes to the nearest error boundary (see OptionalBoundary), and the rest of
 * the page stays.
 *
 * @param {() => Promise<object>} chunk dynamic import
 * @param {string} name export to render
 * @param {{ optional?: boolean, reload?: () => void }} [options] reload: injectable for tests
 */
export function lazyComponent(chunk, name, { optional = false, reload } = {}) {
  let fetching = null;
  // One request shared by preload and render; a failed one can be tried again.
  const fetchChunk = () =>
    (fetching ??= chunk().catch((error) => {
      fetching = null;
      throw error;
    }));

  const load = optional
    ? () => fetchChunk().then((module) => ({ default: module[name] }))
    : () => lazyRoute(fetchChunk, name, reload)().then(({ Component }) => ({ default: Component }));

  const Component = lazy(load);
  Component.preload = () => {
    fetchChunk().catch(() => {}); // rendering it handles the failure; a preload stays quiet
  };
  return Component;
}
