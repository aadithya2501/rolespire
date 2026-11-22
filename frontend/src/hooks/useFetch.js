import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Runs an async loader and tracks its state.
 *
 * `key` is a primitive (string/number) describing *what* is being fetched —
 * e.g. a URL query string. When it changes, the previous request is aborted
 * and the loader runs again. `reload()` re-runs it for the same key.
 *
 * Loading is derived (the latest request has not settled yet) rather than
 * stored, so state is only set from async callbacks. While a reload is in
 * flight the previous `data` stays available.
 *
 * @template T
 * @param {(signal: AbortSignal) => Promise<T>} loader
 * @param {string|number} key
 * @returns {{ data: T|null, error: Error|null, isLoading: boolean, reload: () => void }}
 */
export function useFetch(loader, key) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState({ request: null, data: null, error: null });
  const loaderRef = useRef(loader);

  useEffect(() => {
    loaderRef.current = loader;
  });

  const request = `${key}#${attempt}`;

  useEffect(() => {
    const controller = new AbortController();

    loaderRef.current(controller.signal).then(
      (data) => setResult({ request, data, error: null }),
      (error) => {
        if (error?.name === 'AbortError') return;
        setResult((prev) => ({ request, data: prev.data, error }));
      },
    );

    return () => controller.abort();
  }, [request]);

  const reload = useCallback(() => setAttempt((n) => n + 1), []);

  return {
    data: result.data,
    error: result.request === request ? result.error : null,
    isLoading: result.request !== request,
    reload,
  };
}
