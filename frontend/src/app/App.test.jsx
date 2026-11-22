import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { mockApi, UNAUTHENTICATED } from '@/test/http';
import { renderApp } from '@/test/renderApp';

describe('App shell', () => {
  it('shows the home page and reports the API as online', async () => {
    mockApi({ 'GET auth/me': UNAUTHENTICATED });

    renderApp('/');

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Find work that fits your life.');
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

    await user.type(screen.getByLabelText('Job title or keyword'), 'React developer');
    await user.type(screen.getByLabelText('Location'), 'Pune');
    await user.click(screen.getByRole('button', { name: 'Search jobs' }));

    expect(router.state.location.pathname).toBe('/jobs');
    expect(router.state.location.search).toBe('?q=React+developer&location=Pune');
    expect(await screen.findByText('Coming in Phase 3')).toBeInTheDocument();
  });

  it('renders the 404 page for unknown routes', () => {
    mockApi({ 'GET auth/me': UNAUTHENTICATED });

    renderApp('/definitely-not-a-page');

    expect(screen.getByText('404')).toBeInTheDocument();
  });
});
