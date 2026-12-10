import { act, renderHook, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { mockApi, UNAUTHENTICATED } from '@/test/http';
import { renderApp } from '@/test/renderApp';

describe('Public header', () => {
  it('shows the guest links, and no Companies link (there is no company directory)', async () => {
    mockApi({ 'GET auth/me': UNAUTHENTICATED });
    renderApp('/employers');

    const nav = screen.getByRole('navigation', { name: 'Primary' });
    expect(within(nav).getByRole('link', { name: 'Find jobs' })).toHaveAttribute('href', '/jobs');
    expect(within(nav).getByRole('link', { name: 'For employers' })).toHaveAttribute('href', '/employers');
    expect(await screen.findByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/login');
    expect(screen.getByRole('link', { name: 'Get started' })).toHaveAttribute('href', '/register');
    expect(screen.queryByRole('link', { name: /companies/i })).not.toBeInTheDocument();
  });

  it('has a search shortcut for phones', () => {
    mockApi({ 'GET auth/me': UNAUTHENTICATED });
    renderApp('/employers');

    expect(screen.getByRole('link', { name: 'Search jobs' })).toHaveAttribute('href', '/jobs');
  });

  it('opens a menu with the same links on phones', async () => {
    mockApi({ 'GET auth/me': UNAUTHENTICATED });
    const user = userEvent.setup();
    renderApp('/employers');

    await user.click(screen.getByRole('button', { name: 'Menu' }));

    const menu = screen.getByRole('dialog', { name: 'Menu' });
    expect(within(menu).getByRole('link', { name: 'Find jobs' })).toHaveAttribute('href', '/jobs');
    expect(within(menu).getByRole('link', { name: 'For employers' })).toHaveAttribute('href', '/employers');
    expect(await within(menu).findByRole('link', { name: 'Get started' })).toHaveAttribute('href', '/register');
    expect(within(menu).getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/login');
  });

  it('closes the menu after following a link', async () => {
    mockApi({ 'GET auth/me': UNAUTHENTICATED, 'GET jobs': { data: [], meta: { total: 0, current_page: 1, last_page: 1 } } });
    const user = userEvent.setup();
    const router = renderApp('/employers');

    await user.click(screen.getByRole('button', { name: 'Menu' }));
    await user.click(within(screen.getByRole('dialog', { name: 'Menu' })).getByRole('link', { name: 'Find jobs' }));

    expect(router.state.location.pathname).toBe('/jobs');
    expect(screen.queryByRole('dialog', { name: 'Menu' })).not.toBeInTheDocument();
  });
});

describe('useMediaQuery', () => {
  it('follows the media query as the window changes', () => {
    let matches = true;
    let notify = () => {};
    vi.stubGlobal('matchMedia', (query) => ({
      get matches() {
        return matches;
      },
      media: query,
      addEventListener: (_type, listener) => {
        notify = listener;
      },
      removeEventListener: () => {},
    }));

    const { result } = renderHook(() => useMediaQuery('(min-width: 64rem)'));
    expect(result.current).toBe(true);

    act(() => {
      matches = false;
      notify();
    });
    expect(result.current).toBe(false);
  });
});
