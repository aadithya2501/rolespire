import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { makePublicJob, searchPage } from '@/test/fixtures';
import { mockApi, requestsTo, SEEKER, UNAUTHENTICATED } from '@/test/http';
import { renderApp } from '@/test/renderApp';

const TOTALS = { Bengaluru: 12, Mumbai: 7, Pune: 3, Remote: 20 };

/** GET jobs: city totals for per_page=1 requests, the newest jobs otherwise. */
function jobsHandler({ failCity, failLatestOnce = false } = {}) {
  let latestCalls = 0;
  return (_init, url) => {
    const city = url.searchParams.get('location');
    if (url.searchParams.get('per_page') === '1') {
      if (city === failCity) return [500, { message: 'Server error' }];
      return [200, searchPage([], { total: TOTALS[city] ?? 0 })];
    }
    if (failLatestOnce && ++latestCalls === 1) return [500, { message: 'Server error' }];
    return [200, searchPage([
      makePublicJob(),
      makePublicJob({ id: 102, slug: 'b', title: 'Data Analyst' }),
      makePublicJob({ id: 103, slug: 'c', title: 'DevOps Engineer', salary: null }),
      makePublicJob({ id: 104, slug: 'd', title: 'Fourth Job' }),
    ])];
  };
}

describe('home page', () => {
  it('leads with the pay promise and a search', async () => {
    mockApi({ 'GET auth/me': UNAUTHENTICATED, 'GET jobs': jobsHandler() });
    renderApp('/');

    expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent('Every job, with the pay up front.');
    expect(screen.getByRole('search')).toBeInTheDocument();
  });

  it('links the popular searches, including Pay shown only', async () => {
    mockApi({ 'GET auth/me': UNAUTHENTICATED, 'GET jobs': jobsHandler() });
    renderApp('/');

    const popular = await screen.findByRole('list', { name: 'Popular searches' });
    expect(within(popular).getByRole('link', { name: 'Pay shown only' })).toHaveAttribute('href', '/jobs?pay_shown=1');
    expect(within(popular).getByRole('link', { name: 'Remote' })).toHaveAttribute('href', '/jobs?location=Remote');
  });

  it('shows live job totals by city, read with one-job pages', async () => {
    const api = mockApi({ 'GET auth/me': UNAUTHENTICATED, 'GET jobs': jobsHandler() });
    renderApp('/');

    const cities = await screen.findByRole('region', { name: 'Browse by city' });
    const bengaluru = within(cities).getByRole('link', { name: /Bengaluru/ });
    expect(bengaluru).toHaveAttribute('href', '/jobs?location=Bengaluru');
    expect(await within(bengaluru).findByText('12 jobs')).toBeInTheDocument();
    const cityRequests = requestsTo(api, 'GET', 'jobs').filter((url) => url.searchParams.get('per_page') === '1');
    expect(cityRequests.map((url) => url.searchParams.get('location')).sort()).toEqual(['Bengaluru', 'Mumbai', 'Pune', 'Remote']);
  });

  it('leaves a city without a total when its request fails', async () => {
    mockApi({ 'GET auth/me': UNAUTHENTICATED, 'GET jobs': jobsHandler({ failCity: 'Mumbai' }) });
    renderApp('/');

    const cities = await screen.findByRole('region', { name: 'Browse by city' });
    expect(await within(cities).findByText('12 jobs')).toBeInTheDocument();
    expect(within(cities).getByRole('link', { name: 'Mumbai' })).toBeInTheDocument(); // no count in its name
  });

  it('shows the three newest jobs as cards, pay first', async () => {
    mockApi({ 'GET auth/me': UNAUTHENTICATED, 'GET jobs': jobsHandler() });
    renderApp('/');

    const latest = await screen.findByRole('region', { name: 'Latest jobs' });
    expect(await within(latest).findAllByRole('article')).toHaveLength(3);
    expect(within(latest).getByText('Pay not shown')).toBeInTheDocument();
    expect(within(latest).queryByText('Fourth Job')).not.toBeInTheDocument();
  });

  it('says when the latest jobs fail to load, and retries', async () => {
    mockApi({ 'GET auth/me': UNAUTHENTICATED, 'GET jobs': jobsHandler({ failLatestOnce: true }) });
    const user = userEvent.setup();
    renderApp('/');

    const latest = await screen.findByRole('region', { name: 'Latest jobs' });
    expect(await within(latest).findByText('We couldn’t load the latest jobs.')).toBeInTheDocument();
    expect(within(latest).queryByText(/New jobs appear here/)).not.toBeInTheDocument();
    await user.click(within(latest).getByRole('button', { name: 'Try again' }));
    expect(await within(latest).findAllByRole('article')).toHaveLength(3);
  });

  it('shows the home page at once to a browser that was never signed in', () => {
    mockApi({ 'GET auth/me': UNAUTHENTICATED, 'GET jobs': jobsHandler() });
    renderApp('/');

    // First render, before the session check answers: the headline is already there.
    expect(screen.getByRole('heading', { level: 1, name: /pay up front/ })).toBeInTheDocument();
  });

  it('waits for the session check in a browser that was signed in, so the guest page never flashes', async () => {
    localStorage.setItem('rolespire.session', '1');
    mockApi({ 'GET auth/me': [200, { data: SEEKER }], 'GET jobs': jobsHandler() });
    const router = renderApp('/');

    expect(screen.queryByRole('heading', { level: 1, name: /pay up front/ })).not.toBeInTheDocument();
    await waitFor(() => expect(router.state.location.pathname).toBe('/seeker'));
  });

  it('remembers whether this browser is signed in', async () => {
    mockApi({ 'GET auth/me': [200, { data: SEEKER }], 'GET jobs': jobsHandler() });
    renderApp('/jobs');
    await waitFor(() => expect(localStorage.getItem('rolespire.session')).toBe('1'));
  });

  it('forgets it when the session check says signed out', async () => {
    localStorage.setItem('rolespire.session', '1');
    mockApi({ 'GET auth/me': UNAUTHENTICATED, 'GET jobs': jobsHandler() });
    renderApp('/');
    await waitFor(() => expect(localStorage.getItem('rolespire.session')).toBeNull());
    expect(await screen.findByRole('heading', { level: 1, name: /pay up front/ })).toBeInTheDocument();
  });

  it('asks for just the three latest jobs it shows', async () => {
    const api = mockApi({ 'GET auth/me': UNAUTHENTICATED, 'GET jobs': jobsHandler() });
    renderApp('/');

    const latest = await screen.findByRole('region', { name: 'Latest jobs' });
    expect(await within(latest).findAllByRole('article')).toHaveLength(3);
    const newest = requestsTo(api, 'GET', 'jobs').filter((url) => url.searchParams.get('sort') === 'newest');
    expect(newest.map((url) => url.searchParams.get('per_page'))).toEqual(['3']);
  });

  it('sends the search to /jobs', async () => {
    mockApi({ 'GET auth/me': UNAUTHENTICATED, 'GET jobs': jobsHandler() });
    const user = userEvent.setup();
    const router = renderApp('/');

    await user.type(await screen.findByLabelText('Job title, skill or company'), 'React developer');
    await user.type(screen.getByLabelText('Location'), 'Pune');
    await user.click(within(screen.getByRole('search')).getByRole('button', { name: 'Search' }));

    expect(router.state.location.pathname).toBe('/jobs');
    expect(router.state.location.search).toBe('?q=React+developer&location=Pune');
  });
});
