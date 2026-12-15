import { act, renderHook, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { COMPANY, jobsPage, makePublicJob, REFERENCE_DATA, searchPage } from '@/test/fixtures';
import { EMPLOYER, mockApi, SEEKER, UNAUTHENTICATED } from '@/test/http';
import { renderApp } from '@/test/renderApp';
import { styleBlock } from '@/test/styles';
import { DESKTOP, PHONE, setViewport } from '@/test/viewport';

describe('Page widths', () => {
  // The working pages (search, lists, boards, dashboards) get 1536px; forms and reading pages keep theirs.
  const areaContainer = async () => {
    await waitFor(() => expect(document.querySelector('main .container')).not.toBeNull());
    return document.querySelector('main .container');
  };
  const down = [500, { message: 'Server error' }];

  it('has a wide container of 1536px', () => {
    expect(styleBlock('../styles/base/_base.scss', '.container-wide')).toMatch(/--container-max:\s*96rem/);
  });

  it('widens search, and the site header so it lines up with it', async () => {
    mockApi({ 'GET auth/me': UNAUTHENTICATED, 'GET reference-data': [200, { data: REFERENCE_DATA }], 'GET jobs': [200, searchPage([])] });
    renderApp('/jobs');

    expect(await areaContainer()).toHaveClass('container-wide');
    // The site header is the page's first banner (search has its own section header too).
    expect(screen.getAllByRole('banner')[0].querySelector('.container')).toHaveClass('container-wide');
  });

  it.each([
    ['/employer', true],
    ['/employer/jobs', true],
    ['/employer/jobs/7/applicants', true],
    ['/employer/applicants', true],
    ['/employer/jobs/new', false],
    ['/employer/company', false],
  ])('employer page %s is wide: %s', async (path, wide) => {
    mockApi({
      'GET auth/me': [200, { data: EMPLOYER }],
      'GET reference-data': [200, { data: REFERENCE_DATA }],
      'GET employer/company': [200, { data: COMPANY }],
      'GET employer/overview': down,
      'GET employer/jobs': down,
      'GET employer/jobs/7': down,
      'GET employer/jobs/7/applications': down,
      'GET employer/applications': down,
    });
    renderApp(path);

    const container = await areaContainer();
    if (wide) expect(container).toHaveClass('container-wide');
    else expect(container).not.toHaveClass('container-wide');
  });

  it.each([
    ['/seeker', true],
    ['/seeker/profile', false],
    ['/seeker/applications', false],
  ])('job seeker page %s is wide: %s', async (path, wide) => {
    mockApi({ 'GET auth/me': [200, { data: SEEKER }], 'GET seeker/overview': down, 'GET seeker/profile': down, 'GET seeker/applications': down, 'GET skills': [200, { data: [] }] });
    renderApp(path);

    const container = await areaContainer();
    if (wide) expect(container).toHaveClass('container-wide');
    else expect(container).not.toHaveClass('container-wide');
  });
});

describe('First visit to a page that loads on demand', () => {
  it('keeps the loading screen up while the page arrives, instead of a blank page', () => {
    mockApi({ 'GET auth/me': UNAUTHENTICATED });
    renderApp('/employers');

    expect(screen.getByText('Loading Rolespire…')).toBeInTheDocument();
  });
});

describe('Public header', () => {
  it('keeps a screen of page above the footer, so the footer never jumps away as a page loads', () => {
    mockApi({ 'GET auth/me': UNAUTHENTICATED });
    renderApp('/jobs');

    expect(screen.getByRole('main')).toHaveClass('main');
    expect(styleBlock('../app/layouts/AppLayout.module.scss', '.main')).toMatch(/min-height:\s*100dvh/);
  });

  it('shows the guest links, and no Companies link (there is no company directory)', async () => {
    mockApi({ 'GET auth/me': UNAUTHENTICATED });
    renderApp('/employers');

    const nav = await screen.findByRole('navigation', { name: 'Primary' });
    expect(within(nav).getByRole('link', { name: 'Find jobs' })).toHaveAttribute('href', '/jobs');
    expect(within(nav).getByRole('link', { name: 'For employers' })).toHaveAttribute('href', '/employers');
    expect(await screen.findByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/login');
    expect(screen.getByRole('link', { name: 'Get started' })).toHaveAttribute('href', '/register');
    expect(screen.queryByRole('link', { name: /companies/i })).not.toBeInTheDocument();
  });

  it('has a search shortcut for phones', async () => {
    mockApi({ 'GET auth/me': UNAUTHENTICATED });
    renderApp('/employers');

    expect(await screen.findByRole('link', { name: 'Search jobs' })).toHaveAttribute('href', '/jobs');
  });

  it('opens a menu with the same links on phones', async () => {
    mockApi({ 'GET auth/me': UNAUTHENTICATED });
    const user = userEvent.setup();
    renderApp('/employers');

    await user.click(await screen.findByRole('button', { name: 'Menu' }));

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

    await user.click(await screen.findByRole('button', { name: 'Menu' }));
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

describe('Signed-in shell', () => {
  const asSeeker = (user = SEEKER) => ({
    'GET auth/me': [200, { data: user }],
    'GET reference-data': [200, { data: REFERENCE_DATA }],
  });
  const asEmployer = {
    'GET auth/me': [200, { data: EMPLOYER }],
    'GET reference-data': [200, { data: REFERENCE_DATA }],
    'GET employer/company': [200, { data: COMPANY }],
    'GET employer/jobs': [200, jobsPage([])],
  };

  it('shows the job seeker rail on desktop, with Home current', async () => {
    setViewport(DESKTOP);
    mockApi(asSeeker());
    renderApp('/seeker');

    const nav = await screen.findByRole('navigation', { name: 'Main' });
    expect(within(nav).getAllByRole('link').map((link) => link.textContent)).toEqual([
      'Home', 'Jobs', 'Saved', 'Applications', 'Resumes', 'Profile',
    ]);
    expect(within(nav).getByRole('link', { name: 'Home' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getAllByRole('navigation', { name: 'Main' })).toHaveLength(1);
    expect(screen.getByRole('link', { name: 'Account' })).toHaveAttribute('href', '/account');
    expect(screen.getByRole('button', { name: 'Sign out' })).toBeInTheDocument();
    // The public header is gone inside the shell.
    expect(screen.queryByRole('navigation', { name: 'Primary' })).not.toBeInTheDocument();
  });

  it('shows bottom tabs on phones, with the rest under Me', async () => {
    setViewport(PHONE);
    mockApi(asSeeker());
    const user = userEvent.setup();
    renderApp('/seeker');

    const nav = await screen.findByRole('navigation', { name: 'Main' });
    expect(within(nav).getAllByRole('link').map((link) => link.textContent)).toEqual(['Home', 'Jobs', 'Saved']);
    await user.click(within(nav).getByRole('button', { name: 'Me' }));

    const sheet = screen.getByRole('dialog');
    for (const name of ['Applications', 'Resumes', 'Profile', 'Account']) {
      expect(within(sheet).getByRole('link', { name })).toBeInTheDocument();
    }
    expect(within(sheet).getByRole('button', { name: 'Sign out' })).toBeInTheDocument();
  });

  it('shows the employer rail with Jobs current and Post a job', async () => {
    setViewport(DESKTOP);
    mockApi(asEmployer);
    renderApp('/employer/jobs');

    const nav = await screen.findByRole('navigation', { name: 'Main' });
    expect(within(nav).getAllByRole('link').map((link) => link.textContent)).toEqual(['Overview', 'Jobs', 'Applicants', 'Company']);
    expect(within(nav).getByRole('link', { name: 'Jobs' })).toHaveAttribute('aria-current', 'page');
    const rail = screen.getByRole('complementary');
    expect(await within(rail).findByRole('link', { name: 'Post a job' })).toHaveAttribute('href', '/employer/jobs/new');
  });

  it('puts the employer overflow (Company, Account) under More on phones', async () => {
    setViewport(PHONE);
    mockApi(asEmployer);
    const user = userEvent.setup();
    renderApp('/employer/jobs');

    const nav = await screen.findByRole('navigation', { name: 'Main' });
    expect(within(nav).getAllByRole('link').map((link) => link.textContent)).toEqual(['Overview', 'Jobs', 'Applicants']);
    await user.click(within(nav).getByRole('button', { name: 'More' }));
    const sheet = screen.getByRole('dialog');
    expect(within(sheet).getByRole('link', { name: 'Company' })).toHaveAttribute('href', '/employer/company');
    expect(within(sheet).getByRole('link', { name: 'Account' })).toHaveAttribute('href', '/account');
  });

  it('signs out from the Me sheet on phones', async () => {
    setViewport(PHONE);
    mockApi({ ...asSeeker(), 'POST auth/logout': [204, null] });
    const user = userEvent.setup();
    const router = renderApp('/seeker');

    await user.click(within(await screen.findByRole('navigation', { name: 'Main' })).getByRole('button', { name: 'Me' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Sign out' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
    expect(await screen.findByRole('link', { name: 'Get started' })).toBeInTheDocument();
  });

  it('puts the confirm-email banner inside main, above the page heading', async () => {
    setViewport(PHONE);
    mockApi({ ...asSeeker({ ...SEEKER, email_verified: false }), 'GET seeker/saved-jobs': [200, { data: [] }] });
    renderApp('/seeker/saved');

    const heading = await screen.findByRole('heading', { level: 1 });
    const banner = screen.getByText(/Confirm your email/);
    const main = screen.getByRole('main');
    expect(main).toContainElement(banner);
    expect(banner.compareDocumentPosition(heading) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});

describe('Which shell each page uses', () => {
  const seeker = { 'GET auth/me': [200, { data: SEEKER }], 'GET reference-data': [200, { data: REFERENCE_DATA }] };

  it('sends a signed-in job seeker from / to their home', async () => {
    mockApi(seeker);
    const router = renderApp('/');

    await waitFor(() => expect(router.state.location.pathname).toBe('/seeker'));
  });

  it('shows guests the home page at /', async () => {
    mockApi({ 'GET auth/me': UNAUTHENTICATED });
    renderApp('/');

    expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent('Every job, with the pay up front.');
  });

  it('opens job search inside the signed-in shell', async () => {
    setViewport(DESKTOP);
    mockApi({ ...seeker, 'GET jobs': [200, searchPage([])] });
    renderApp('/jobs');

    const nav = await screen.findByRole('navigation', { name: 'Main' });
    expect(within(nav).getByRole('link', { name: 'Jobs' })).toHaveAttribute('aria-current', 'page');
    expect(screen.queryByRole('navigation', { name: 'Primary' })).not.toBeInTheDocument();
  });

  it('keeps the public header on For employers, even when signed in', async () => {
    mockApi(seeker);
    renderApp('/employers');

    expect(await screen.findByRole('button', { name: 'Account menu for Asha Verma' })).toBeInTheDocument();
    expect(within(screen.getByRole('navigation', { name: 'Primary' })).getByRole('link', { name: 'For employers' })).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Main' })).not.toBeInTheDocument();
  });

  it('shows the employer their shell on the account page', async () => {
    setViewport(DESKTOP);
    mockApi({ 'GET auth/me': [200, { data: EMPLOYER }], 'GET reference-data': [200, { data: REFERENCE_DATA }] });
    renderApp('/account');

    const nav = await screen.findByRole('navigation', { name: 'Main' });
    expect(within(nav).getByRole('link', { name: 'Overview' })).toHaveAttribute('href', '/employer');
  });

  it('hides the bottom tabs on the phone job page (its Apply bar goes there)', async () => {
    setViewport(PHONE);
    const job = makePublicJob();
    mockApi({ ...seeker, [`GET jobs/${job.slug}`]: [200, { data: job }] });
    renderApp(`/jobs/${job.slug}`);

    // In the signed-in shell (not the public header), with the tabs hidden. The shell arrives
    // once the session check answers (and its code has loaded).
    await waitFor(() => expect(screen.queryByRole('navigation', { name: 'Primary' })).not.toBeInTheDocument());
    expect(await screen.findByRole('heading', { level: 1, name: job.title })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Rolespire home' })).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Main' })).not.toBeInTheDocument();
  });
});

// Phase 2 review fixes.
describe('Phase 2 review fixes', () => {
  const seeker = { 'GET auth/me': [200, { data: SEEKER }], 'GET reference-data': [200, { data: REFERENCE_DATA }] };
  const employer = (company) => ({
    'GET auth/me': [200, { data: EMPLOYER }],
    'GET reference-data': [200, { data: REFERENCE_DATA }],
    'GET employer/company': [200, { data: company }],
    'GET jobs': [200, searchPage([])],
  });

  it('hides the avatar menu and the loading placeholder in the phone header (they overflow at 320px)', () => {
    const block = styleBlock('../app/layouts/SiteHeader.module.scss', '.account');
    expect(block).toMatch(/display:\s*none/);
    expect(block).toMatch(/@include from\(md\)/);
  });

  it('puts Dashboard, Account and Sign out in the phone menu when signed in', async () => {
    mockApi(seeker);
    const user = userEvent.setup();
    renderApp('/employers');

    await screen.findByRole('button', { name: 'Account menu for Asha Verma' });
    await user.click(await screen.findByRole('button', { name: 'Menu' }));
    const menu = screen.getByRole('dialog', { name: 'Menu' });
    expect(within(menu).getByRole('link', { name: 'Dashboard' })).toHaveAttribute('href', '/seeker');
    expect(within(menu).getByRole('link', { name: 'Account' })).toHaveAttribute('href', '/account');
    expect(within(menu).getByRole('button', { name: 'Sign out' })).toBeInTheDocument();
  });

  it('keeps one shell while moving between the seeker area and job search', async () => {
    setViewport(DESKTOP);
    mockApi({ ...seeker, 'GET jobs': [200, searchPage([])] });
    const user = userEvent.setup();
    const router = renderApp('/seeker');

    const nav = await screen.findByRole('navigation', { name: 'Main' });
    await user.click(within(nav).getByRole('link', { name: 'Jobs' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/jobs'));
    expect(screen.getByRole('navigation', { name: 'Main' })).toBe(nav); // not rebuilt, so focus stays put
  });

  it('shows the company in the rail on shared pages too', async () => {
    setViewport(DESKTOP);
    mockApi(employer(COMPANY));
    renderApp('/jobs');

    // The search page has its own <aside> (filters), so find the rail through its navigation.
    const rail = (await screen.findByRole('navigation', { name: 'Main' })).closest('aside');
    expect(await within(rail).findByText(COMPANY.name)).toBeInTheDocument();
    expect(within(rail).getByRole('link', { name: 'Post a job' })).toHaveAttribute('href', '/employer/jobs/new');
  });

  it('hides Post a job on every page until the employer has a company', async () => {
    setViewport(DESKTOP);
    mockApi(employer(null));
    renderApp('/jobs');

    const rail = (await screen.findByRole('navigation', { name: 'Main' })).closest('aside');
    await waitFor(() => expect(within(rail).getByText('Employer')).toBeInTheDocument());
    expect(within(rail).queryByRole('link', { name: 'Post a job' })).not.toBeInTheDocument();
  });
});
