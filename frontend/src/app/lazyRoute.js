const RELOAD_FLAG = 'lazy-route-reloaded';

function readFlag() {
  try {
    return sessionStorage.getItem(RELOAD_FLAG) === '1';
  } catch {
    return false;
  }
}

function writeFlag(value) {
  try {
    if (value) sessionStorage.setItem(RELOAD_FLAG, '1');
    else sessionStorage.removeItem(RELOAD_FLAG);
  } catch {
    // Storage unavailable: worst case is the error page instead of a reload.
  }
}

/**
 * React Router `lazy` loader: imports `chunk` and renders its export `name`.
 *
 * After a deploy, an open tab may ask for a chunk file that no longer exists.
 * The first such failure reloads the page once to fetch the new build; a
 * second failure in the same session is a real error and reaches the error page.
 *
 * @param {() => Promise<object>} chunk dynamic import
 * @param {string} name export to render
 * @param {() => void} [reload] injectable for tests
 */
export function lazyRoute(chunk, name, reload = () => window.location.reload()) {
  return async () => {
    try {
      const module = await chunk();
      writeFlag(false);
      return { Component: module[name] };
    } catch (error) {
      if (readFlag()) throw error;
      writeFlag(true);
      reload();
      return new Promise(() => {}); // the page is reloading; never settle
    }
  };
}
