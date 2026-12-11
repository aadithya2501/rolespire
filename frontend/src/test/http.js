import { vi } from 'vitest';

/** Builds a fetch Response with a JSON body. */
export function jsonResponse(body, status = 200) {
  return new Response(status === 204 ? null : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

/**
 * Stubs global fetch with a tiny router. Keys are "METHOD path" where path is
 * relative to /api/v1 (e.g. "GET auth/me"); the query string is ignored for
 * matching. Values are either `[status, body]` or a function
 * `(init, url) => [status, body]` (url is a URL object, for reading the query).
 * The Sanctum CSRF endpoint is handled automatically; unknown routes → 404.
 * A new Response is created per call, so handlers can be hit repeatedly.
 *
 * @returns the fetch mock (inspect `.mock.calls`)
 */
export function mockApi(handlers = {}) {
  const routes = { 'GET health': [200, { status: 'ok' }], ...handlers };

  const fetchMock = vi.fn(async (input, init = {}) => {
    const url = new URL(String(input));

    if (url.pathname === '/sanctum/csrf-cookie') {
      document.cookie = 'XSRF-TOKEN=test-token; path=/';
      return new Response(null, { status: 204 });
    }

    const path = url.pathname.replace(/^\/api\/v1\//, '');
    const key = `${(init.method ?? 'GET').toUpperCase()} ${path}`;
    const handler = routes[key];

    if (!handler) return jsonResponse({ message: `No mock for ${key}` }, 404);

    const [status, body] = typeof handler === 'function' ? handler(init, url) : handler;
    return jsonResponse(body, status);
  });

  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

/** Finds the parsed JSON body sent with the last call matching "METHOD path". */
export function sentBody(fetchMock, method, path) {
  const call = fetchMock.mock.calls.findLast(
    ([url, init = {}]) => (init.method ?? 'GET') === method && new URL(String(url)).pathname === `/api/v1/${path}`,
  );
  return call ? JSON.parse(call[1].body) : undefined;
}

/** All requests made to "METHOD path" (as URL objects), in order. */
export function requestsTo(fetchMock, method, path) {
  return fetchMock.mock.calls
    .filter(([url, init = {}]) => (init.method ?? 'GET') === method && new URL(String(url)).pathname === `/api/v1/${path}`)
    .map(([url]) => new URL(String(url)));
}

export const SEEKER = {
  id: 1,
  name: 'Asha Verma',
  email: 'asha@example.com',
  role: 'seeker',
  role_label: 'Job seeker',
  avatar_url: null,
  email_verified: true,
};

export const EMPLOYER = {
  ...SEEKER,
  id: 2,
  name: 'Rohan Mehta',
  email: 'rohan@example.com',
  role: 'employer',
  role_label: 'Employer',
};

export const UNAUTHENTICATED = [401, { message: 'Unauthenticated.' }];

/** A handler that fails the first time (500) and answers `response` after that: for retry tests. */
export function failOnce(response) {
  let calls = 0;
  return () => (++calls === 1 ? [500, { message: 'Server error' }] : response);
}
