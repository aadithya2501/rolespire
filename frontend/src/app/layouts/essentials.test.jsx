import { act, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { REFERENCE_DATA, searchPage } from '@/test/fixtures';
import { mockApi, UNAUTHENTICATED } from '@/test/http';
import { renderApp } from '@/test/renderApp';

let navigationState = 'idle';
vi.mock('react-router', async (importOriginal) => {
  const original = await importOriginal();
  return { ...original, useNavigation: () => ({ state: navigationState }) };
});

// Imported after the mock so it sees the stubbed navigation state.
const { NavigationProgress } = await import('./NavigationProgress');

const guest = { 'GET auth/me': UNAUTHENTICATED, 'GET reference-data': [200, { data: REFERENCE_DATA }], 'GET jobs': [200, searchPage([])] };

afterEach(() => {
  navigationState = 'idle';
  vi.useRealTimers();
});

describe('page-change progress bar', () => {
  it('shows a bar only when a page takes a moment to load', () => {
    vi.useFakeTimers();
    navigationState = 'loading';
    const { rerender } = render(<NavigationProgress />, { wrapper: MemoryRouter });

    expect(screen.queryByRole('progressbar', { name: 'Loading page' })).not.toBeInTheDocument(); // no flash
    act(() => vi.advanceTimersByTime(200));
    expect(screen.getByRole('progressbar', { name: 'Loading page' })).toBeInTheDocument();

    navigationState = 'idle';
    rerender(<NavigationProgress />);
    expect(screen.queryByRole('progressbar', { name: 'Loading page' })).not.toBeInTheDocument();
  });
});

describe('moving between pages', () => {
  it('starts a new page at the top', async () => {
    const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    mockApi(guest);
    const router = renderApp('/employers');
    await screen.findByRole('heading', { level: 1 });
    scrollTo.mockClear();

    await act(() => router.navigate('/jobs'));

    await waitFor(() => expect(scrollTo).toHaveBeenCalledWith(0, 0));
  });

  it('keeps the place on the page when only the search changes', async () => {
    const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    mockApi(guest);
    const router = renderApp('/jobs');
    await screen.findByRole('heading', { level: 1, name: 'Find jobs' });
    vi.spyOn(window, 'scrollY', 'get').mockReturnValue(640); // partway down the results
    scrollTo.mockClear();

    await act(() => router.navigate('/jobs?pay_shown=1'));

    await waitFor(() => expect(scrollTo).toHaveBeenCalled());
    expect(scrollTo).not.toHaveBeenCalledWith(0, 0); // back to 640, not the top
  });

  it('tells screen readers which page opened', async () => {
    mockApi(guest);
    const router = renderApp('/employers');
    await screen.findByRole('heading', { level: 1 });

    await act(() => router.navigate('/jobs'));

    // A polite live region, read out after the new page's title is set.
    await waitFor(() => expect(document.querySelector('[data-route-announcer]')).toHaveTextContent('Find jobs · Rolespire'));
  });
});

describe('offline notice', () => {
  it('says when the connection drops, and goes when it is back', async () => {
    mockApi(guest);
    renderApp('/employers');
    await screen.findByRole('heading', { level: 1 });

    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    act(() => window.dispatchEvent(new Event('offline')));
    // The notice may still be subscribing (it mounts with the page); it reads the state when it does.
    expect(await screen.findByText(/You’re offline/)).toBeInTheDocument();

    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);
    act(() => window.dispatchEvent(new Event('online')));
    await waitFor(() => expect(screen.queryByText(/You’re offline/)).not.toBeInTheDocument());
  });
});
