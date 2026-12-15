/**
 * The same loading screen as the preloader in index.html (its styles live there, inline,
 * so they are ready before any script). Shown while the first page's code is still on its
 * way, so the screen never goes blank between the two.
 */
export function BootScreen() {
  return (
    <div className="boot" role="status">
      <span className="boot-mark" aria-hidden="true">
        H
      </span>
      <span className="boot-bar" aria-hidden="true" />
      <span className="boot-text">Loading Rolespire…</span>
    </div>
  );
}
