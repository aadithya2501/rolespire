/**
 * Minimal fetch-based HTTP client for the Laravel API.
 *
 * - Sends the Sanctum session cookie (`credentials: 'include'`).
 * - Primes the CSRF cookie before the first state-changing request and
 *   forwards it as the `X-XSRF-TOKEN` header.
 * - Normalises every failure into an {@link ApiError}.
 */
import { API_BASE, API_ORIGIN } from '@/config';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
const XSRF_COOKIE = 'XSRF-TOKEN';

/** Error thrown for any non-2xx response or network failure. */
export class ApiError extends Error {
  /**
   * @param {number} status HTTP status (0 for network errors)
   * @param {string} message Human-readable message from the API
   * @param {Record<string, string[]>} [errors] Field validation errors (422)
   */
  constructor(status, message, errors = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.errors = errors;
  }

  /** First validation message for a field, if any. */
  fieldError(field) {
    return this.errors[field]?.[0] ?? null;
  }

  get isValidation() {
    return this.status === 422;
  }

  get isUnauthenticated() {
    return this.status === 401;
  }
}

const FALLBACK_MESSAGES = {
  0: 'Unable to reach the server. Please check your connection.',
  401: 'Please sign in to continue.',
  403: 'You do not have permission to do that.',
  404: 'We could not find what you were looking for.',
  419: 'Your session expired. Please try again.',
  429: 'Too many requests. Please wait a moment and try again.',
};

export function readCookie(name) {
  const match = document.cookie
    .split('; ')
    .find((row) => row.startsWith(`${name}=`));

  return match ? decodeURIComponent(match.slice(name.length + 1)) : null;
}

/**
 * Builds a URL with a query string. Arrays become `key[]=a&key[]=b`
 * (the format Laravel parses); empty values are skipped.
 */
export function buildUrl(path, query = {}) {
  // The base origin only matters when API_BASE is relative (same-origin production build).
  const url = new URL(`${API_BASE}/${path.replace(/^\/+/, '')}`, window.location.origin);

  for (const [key, value] of Object.entries(query)) {
    const values = Array.isArray(value) ? value : [value];
    const name = Array.isArray(value) ? `${key}[]` : key;

    for (const item of values) {
      if (item === undefined || item === null || item === '') continue;
      url.searchParams.append(name, String(item));
    }
  }

  return url.toString();
}

const unauthenticatedListeners = new Set();

/**
 * Subscribes to "session is no longer valid" (any 401 response).
 * @returns {() => void} unsubscribe
 */
export function onUnauthenticated(listener) {
  unauthenticatedListeners.add(listener);
  return () => unauthenticatedListeners.delete(listener);
}

/** Tells listeners the session is gone (for requests made outside request(), e.g. file downloads). */
export function notifyUnauthenticated(error) {
  unauthenticatedListeners.forEach((listener) => listener(error));
}

let csrfRequest = null;

/**
 * Ensures the Sanctum CSRF cookie exists (concurrent callers share one request).
 * @param {{ force?: boolean }} [options] force=true fetches a fresh token
 */
export async function ensureCsrfCookie({ force = false } = {}) {
  if (!force && readCookie(XSRF_COOKIE)) return;

  csrfRequest ??= fetch(`${API_ORIGIN}/sanctum/csrf-cookie`, {
    credentials: 'include',
    headers: { Accept: 'application/json' },
  }).finally(() => {
    csrfRequest = null;
  });

  await csrfRequest;
}

async function parseBody(response) {
  const type = response.headers.get('Content-Type') ?? '';
  if (!type.includes('application/json')) return null;

  try {
    return await response.json();
  } catch {
    return null;
  }
}

/**
 * Performs an API request.
 * @param {string} path Path relative to /api/v1, e.g. "jobs"
 * @param {{ method?: string, body?: unknown, query?: object, signal?: AbortSignal,
 *           headers?: object, skipAuthEvent?: boolean }} [options]
 *   skipAuthEvent: don't broadcast a 401 (used when probing the session).
 * @returns {Promise<any>} Parsed JSON body, or null for 204 responses
 */
export async function request(path, options = {}) {
  try {
    return await send(path, options);
  } catch (error) {
    // 419 = CSRF token mismatch (usually an expired token). Refresh it and retry once.
    if (error instanceof ApiError && error.status === 419 && !options.isRetry) {
      await ensureCsrfCookie({ force: true });
      return send(path, { ...options, isRetry: true });
    }

    if (error instanceof ApiError && error.isUnauthenticated && !options.skipAuthEvent) {
      notifyUnauthenticated(error);
    }

    throw error;
  }
}

async function send(path, { method = 'GET', body, query, signal, headers = {} } = {}) {
  const verb = method.toUpperCase();

  if (!SAFE_METHODS.has(verb)) {
    await ensureCsrfCookie();
  }

  const isFormData = body instanceof FormData;
  const finalHeaders = {
    Accept: 'application/json',
    'X-Requested-With': 'XMLHttpRequest',
    ...headers,
  };

  if (body !== undefined && !isFormData) {
    finalHeaders['Content-Type'] = 'application/json';
  }

  const xsrf = readCookie(XSRF_COOKIE);
  if (xsrf) finalHeaders['X-XSRF-TOKEN'] = xsrf;

  let response;
  try {
    response = await fetch(buildUrl(path, query), {
      method: verb,
      headers: finalHeaders,
      body: body === undefined ? undefined : isFormData ? body : JSON.stringify(body),
      credentials: 'include',
      signal,
    });
  } catch (error) {
    if (error?.name === 'AbortError') throw error;
    throw new ApiError(0, FALLBACK_MESSAGES[0]);
  }

  if (response.status === 204) return null;

  const data = await parseBody(response);

  if (!response.ok) {
    const message = data?.message || FALLBACK_MESSAGES[response.status] || 'Something went wrong. Please try again.';
    throw new ApiError(response.status, message, data?.errors ?? {});
  }

  return data;
}

export const api = {
  get: (path, options) => request(path, { ...options, method: 'GET' }),
  post: (path, body, options) => request(path, { ...options, method: 'POST', body }),
  put: (path, body, options) => request(path, { ...options, method: 'PUT', body }),
  patch: (path, body, options) => request(path, { ...options, method: 'PATCH', body }),
  delete: (path, options) => request(path, { ...options, method: 'DELETE' }),
};
