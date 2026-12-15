import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { mockApi, requestsTo, UNAUTHENTICATED } from '@/test/http';
import { renderApp } from '@/test/renderApp';

describe('App shell', () => {
  it('shows the home page and reports the API as online', async () => {
    mockApi({ 'GET auth/me': UNAUTHENTICATED });

    renderApp('/');

    // '/' waits for the session check (signed-in people are sent to their home).
    expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent('Every job, with the pay up front.');
    expect(await screen.findByText('API online')).toBeInTheDocument();
  });

  it('reports the API as offline when it cannot be reached', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));

    renderApp('/');

    expect(await screen.findByText('API offline')).toBeInTheDocument();
  });

  it('submits the hero search to /jobs with query params', async () => {
    mockApi({ 'GET auth/me': UNAUTHENTICATED });
    const user = userEvent.setup();
    const router = renderApp('/');

    await user.type(await screen.findByLabelText('Job title, skill or company'), 'React developer');
    await user.type(screen.getByLabelText('Location'), 'Pune');
    await user.click(within(screen.getByRole('search')).getByRole('button', { name: 'Search' }));

    expect(router.state.location.pathname).toBe('/jobs');
    expect(router.state.location.search).toBe('?q=React+developer&location=Pune');
    // The search page picks the search up from the URL.
    expect(await screen.findByLabelText('Job title, skill or company')).toHaveValue('React developer');
    expect(screen.getByLabelText('Location')).toHaveValue('Pune');
  });

  it('renders the 404 page for unknown routes', async () => {
    mockApi({ 'GET auth/me': UNAUTHENTICATED });

    renderApp('/definitely-not-a-page');

    expect(await screen.findByText('404')).toBeInTheDocument();
  });
});

describe('page titles', () => {
  it.each([
    ['/', 'Rolespire · Jobs that fit your life'],
    ['/login', 'Sign in · Rolespire'],
    ['/register', 'Create an account · Rolespire'],
    ['/definitely-not-a-page', 'Page not found · Rolespire'],
  ])('%s has its own title', async (path, title) => {
    mockApi({ 'GET auth/me': UNAUTHENTICATED });

    renderApp(path);

    await waitFor(() => expect(document.title).toBe(title));
  });
});

describe('API status indicator', () => {
  it('is not shown, and /health not called, outside development', async () => {
    vi.stubEnv('DEV', false);
    const api = mockApi({ 'GET auth/me': UNAUTHENTICATED });

    renderApp('/');

    expect(await screen.findByRole('link', { name: 'Sign in' })).toBeInTheDocument();
    expect(screen.queryByText(/API (online|offline)/)).not.toBeInTheDocument();
    expect(requestsTo(api, 'GET', 'health')).toHaveLength(0);
  });
});
