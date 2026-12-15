// A note in this browser that someone was signed in last time. It holds no account data
// and grants nothing: it only lets "/" show the guest home page at once to browsers that
// were never signed in, while signed-in people still wait for the session check.
const KEY = 'rolespire.session';

export function mightBeSignedIn() {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return true; // storage unavailable: wait for the check, as before
  }
}

export function rememberSession(signedIn) {
  try {
    if (signedIn) localStorage.setItem(KEY, '1');
    else localStorage.removeItem(KEY);
  } catch {
    // Storage unavailable: "/" simply waits for the session check.
  }
}
