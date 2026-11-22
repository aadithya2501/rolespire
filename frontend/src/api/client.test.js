import { describe, expect, it, vi } from 'vitest';
import { jsonResponse } from '@/test/http';
import { ApiError, api, buildUrl, onUnauthenticated } from './client';

describe('buildUrl', () => {
  it('prefixes the versioned API base and serialises arrays Laravel-style', () => {
    const url = new URL(buildUrl('/jobs', { q: 'react', employment_type: ['full_time', 'contract'] }));

    expect(url.pathname).toBe('/api/v1/jobs');
    expect(url.searchParams.get('q')).toBe('react');
    expect(url.searchParams.getAll('employment_type[]')).toEqual(['full_time', 'contract']);
  });

  it('skips empty values', () => {
    const url = new URL(buildUrl('jobs', { q: '', location: null, page: 2, country: undefined }));
    expect(url.search).toBe('?page=2');
  });
});

describe('request', () => {
  it('sends GET requests with credentials and JSON headers, without priming CSRF', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ status: 'ok' }));
    vi.stubGlobal('fetch', fetchMock);

    await expect(api.get('health')).resolves.toEqual({ status: 'ok' });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [, init] = fetchMock.mock.calls[0];
    expect(init.credentials).toBe('include');
    expect(init.headers.Accept).toBe('application/json');
  });

  it('primes the CSRF cookie before a write and forwards the XSRF token', async () => {
    const fetchMock = vi.fn(async (url) => {
      if (String(url).endsWith('/sanctum/csrf-cookie')) {
        document.cookie = 'XSRF-TOKEN=abc%3D123; path=/';
        return new Response(null, { status: 204 });
      }
      return jsonResponse({ id: 1 }, 201);
    });
    vi.stubGlobal('fetch', fetchMock);

    await api.post('auth/register', { name: 'Asha' });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(String(fetchMock.mock.calls[0][0])).toContain('/sanctum/csrf-cookie');

    const [, init] = fetchMock.mock.calls[1];
    expect(init.method).toBe('POST');
    expect(init.headers['X-XSRF-TOKEN']).toBe('abc=123');
    expect(init.headers['Content-Type']).toBe('application/json');
    expect(init.body).toBe(JSON.stringify({ name: 'Asha' }));
  });

  it('does not set a JSON content type for FormData uploads', async () => {
    document.cookie = 'XSRF-TOKEN=t; path=/';
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({}, 201));
    vi.stubGlobal('fetch', fetchMock);

    const form = new FormData();
    form.append('label', 'CV');
    await api.post('seeker/resumes', form);

    const [, init] = fetchMock.mock.calls[0];
    expect(init.headers['Content-Type']).toBeUndefined();
    expect(init.body).toBe(form);
  });

  it('throws ApiError with field errors on 422', async () => {
    document.cookie = 'XSRF-TOKEN=t; path=/';
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        jsonResponse({ message: 'The email has already been taken.', errors: { email: ['Taken.'] } }, 422),
      ),
    );

    const error = await api.post('auth/register', {}).catch((e) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(422);
    expect(error.isValidation).toBe(true);
    expect(error.fieldError('email')).toBe('Taken.');
    expect(error.fieldError('name')).toBeNull();
  });

  it('uses a friendly fallback message when the body has none', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('', { status: 403 })));

    await expect(api.get('employer/jobs')).rejects.toMatchObject({
      status: 403,
      message: 'You do not have permission to do that.',
    });
  });

  it('maps network failures to status 0', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));

    await expect(api.get('health')).rejects.toMatchObject({ status: 0 });
  });

  it('refreshes the CSRF token and retries once on 419', async () => {
    document.cookie = 'XSRF-TOKEN=stale; path=/';
    let attempts = 0;
    const fetchMock = vi.fn(async (url) => {
      if (String(url).endsWith('/sanctum/csrf-cookie')) {
        document.cookie = 'XSRF-TOKEN=fresh; path=/';
        return new Response(null, { status: 204 });
      }
      attempts += 1;
      return attempts === 1 ? jsonResponse({ message: 'CSRF token mismatch.' }, 419) : jsonResponse({ ok: true });
    });
    vi.stubGlobal('fetch', fetchMock);

    await expect(api.post('auth/logout')).resolves.toEqual({ ok: true });

    const retry = fetchMock.mock.calls.at(-1)[1];
    expect(retry.headers['X-XSRF-TOKEN']).toBe('fresh');
    expect(attempts).toBe(2);
  });

  it('notifies listeners on 401 unless asked not to', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse({ message: 'Unauthenticated.' }, 401)));
    const listener = vi.fn();
    const unsubscribe = onUnauthenticated(listener);

    await api.get('auth/me', { skipAuthEvent: true }).catch(() => {});
    expect(listener).not.toHaveBeenCalled();

    await api.get('seeker/applications').catch(() => {});
    expect(listener).toHaveBeenCalledTimes(1);

    unsubscribe();
  });

  it('returns null for 204 responses', async () => {
    document.cookie = 'XSRF-TOKEN=t; path=/';
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 204 })));

    await expect(api.delete('seeker/resumes/1')).resolves.toBeNull();
  });
});
