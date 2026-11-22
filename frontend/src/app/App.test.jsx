import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { jsonResponse } from '@/test/http';
import { routes } from './routes';

function renderAt(path) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(<RouterProvider router={router} />);
  return router;
}

describe('App shell', () => {
  it('shows the home page and reports the API as online', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse({ status: 'ok' })));

    renderAt('/');

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Find work that fits your life.');
    expect(await screen.findByText('API online')).toBeInTheDocument();
  });

  it('reports the API as offline when it cannot be reached', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));

    renderAt('/');

    expect(await screen.findByText('API offline')).toBeInTheDocument();
  });

  it('submits the hero search to /jobs with query params', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse({ status: 'ok' })));
    const user = userEvent.setup();
    const router = renderAt('/');

    await user.type(screen.getByLabelText('Job title or keyword'), 'React developer');
    await user.type(screen.getByLabelText('Location'), 'Pune');
    await user.click(screen.getByRole('button', { name: 'Search jobs' }));

    expect(router.state.location.pathname).toBe('/jobs');
    expect(router.state.location.search).toBe('?q=React+developer&location=Pune');
    expect(await screen.findByText('Coming in Phase 3')).toBeInTheDocument();
  });

  it('renders the 404 page for unknown routes', () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse({ status: 'ok' })));

    renderAt('/definitely-not-a-page');

    expect(screen.getByText('404')).toBeInTheDocument();
  });
});
