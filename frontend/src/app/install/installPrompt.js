// The browser's offer to install the app (Chrome, Edge, Android: the `beforeinstallprompt`
// event). It can fire before React starts, so main.jsx starts listening at once, and any
// "Install app" button can read it later.
let offer = null;
let listening = false;
const listeners = new Set();

function changed() {
  for (const listener of listeners) listener();
}

/** Starts listening for the install offer (call once, as early as possible). */
export function listenForInstall(target = window) {
  if (listening) return;
  listening = true;
  target.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault(); // our button asks instead of the browser's own banner
    offer = event;
    changed();
  });
  target.addEventListener('appinstalled', () => {
    offer = null;
    changed();
  });
}

export function subscribeToInstall(listener) {
  listenForInstall();
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const hasInstallOffer = () => offer !== null;

/** Shows the browser's install prompt; the offer can be used once. */
export async function promptInstall() {
  const event = offer;
  if (!event) return;
  offer = null;
  event.prompt();
  await event.userChoice.catch(() => null);
  changed();
}
