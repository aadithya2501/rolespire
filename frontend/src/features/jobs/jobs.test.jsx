import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { makePublicJob, REFERENCE_DATA, searchPage } from '@/test/fixtures';
import { failOnce, EMPLOYER, mockApi, requestsTo, SEEKER, UNAUTHENTICATED } from '@/test/http';
import { renderApp } from '@/test/renderApp';
import { readStyles, styleBlock } from '@/test/styles';
import { DESKTOP, PHONE, setViewport } from '@/test/viewport';

const base = { 'GET auth/me': UNAUTHENTICATED, 'GET reference-data': [200, { data: REFERENCE_DATA }] };

const JOBS = [
  makePublicJob(),
  makePublicJob({
    id: 102,
    slug: 'data-analyst-dubai-xyz',
    title: 'Data Analyst',
    work_mode: 'onsite',
    work_mode_label: 'On-site',
    location_city: 'Dubai',
    location_state: null,
    location_country: 'AE',
    salary: { min: 14000, max: 18000, currency: 'AED', period: 'month' },
  }),
  makePublicJob({ id: 103, slug: 'quiet-pay-1', title: 'Quiet Pay Role', salary: null }),
];

/** Opens the full filter sheet from the chips row (fireEvent: some tests use fake-free timing). */
async function openAllFilters() {
  fireEvent.click(await screen.findByRole('button', { name: /^More filters/ }));
  return screen.getByRole('dialog', { name: 'Filters' });
}

describe('job search page', () => {
  it('shows results with the pay first', async () => {
    mockApi({ ...base, 'GET jobs': [200, searchPage(JOBS, { total: 3 })] });

    renderApp('/jobs');

    expect(await screen.findByText('3 jobs')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Senior React Developer' })).toHaveAttribute(
      'href',
      '/jobs/senior-react-developer-bengaluru-abc123',
    );
    expect(screen.getByText('₹18–28 L')).toBeInTheDocument();
    expect(screen.getByText(/AED\s?14,000 – AED\s?18,000/)).toBeInTheDocument();
    expect(screen.getByText('a month')).toBeInTheDocument();
    expect(screen.getByText('Pay not shown')).toBeInTheDocument();
    expect(screen.getByText('Kaveri Labs · Dubai, United Arab Emirates · On-site')).toBeInTheDocument();
    expect(document.title).toBe('Find jobs · Rolespire');
  });

  it('puts the pay before the title on each card', async () => {
    mockApi({ ...base, 'GET jobs': [200, searchPage([JOBS[0]])] });
    renderApp('/jobs');

    const title = await screen.findByRole('heading', { name: 'Senior React Developer' });
    const pay = screen.getByText('₹18–28 L');
    expect(pay.compareDocumentPosition(title) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(within(title.closest('article')).getByText('Full-time')).toBeInTheDocument();
  });

  it('marks jobs published in the last day as New today', async () => {
    const fresh = makePublicJob({ id: 104, slug: 'fresh', title: 'Fresh Role', published_at: new Date(Date.now() - 2 * 3600000).toISOString() });
    mockApi({ ...base, 'GET jobs': [200, searchPage([fresh, JOBS[0]])] });
    renderApp('/jobs');

    const freshCard = (await screen.findByRole('heading', { name: 'Fresh Role' })).closest('article');
    expect(within(freshCard).getByText('New today')).toBeInTheDocument();
    const olderCard = screen.getByRole('heading', { name: 'Senior React Developer' }).closest('article');
    expect(within(olderCard).queryByText('New today')).not.toBeInTheDocument();
  });

  it('keeps long titles, company names and pay ranges whole', async () => {
    const long = makePublicJob({
      id: 105,
      slug: 'long',
      title: 'Principal Distributed Systems Reliability Engineer, Payments Infrastructure',
      company: { name: 'Kaveri Labs International Private Limited', slug: 'kaveri', logo_url: null },
      salary: { min: 140000, max: 180000, currency: 'AED', period: 'year' },
    });
    mockApi({ ...base, 'GET jobs': [200, searchPage([long])] });
    renderApp('/jobs');

    expect(await screen.findByRole('heading', { name: long.title })).toBeInTheDocument();
    expect(screen.getByText(/Kaveri Labs International Private Limited/)).toBeInTheDocument();
    expect(screen.getByText(/AED\s?140,000 – AED\s?180,000/)).toBeInTheDocument();
  });

  it('turns filter choices into the URL and the API query', async () => {
    const api = mockApi({ ...base, 'GET jobs': [200, searchPage(JOBS)] });
    const user = userEvent.setup();
    const router = renderApp('/jobs?q=react');

    const sidebar = await openAllFilters();
    await user.click(await within(sidebar).findByRole('checkbox', { name: 'Remote' }));
    await user.click(within(sidebar).getByRole('checkbox', { name: 'Internship' }));

    await waitFor(() => expect(router.state.location.search).toBe('?q=react&work_mode=remote&employment_type=internship'));
    await waitFor(() => {
      const last = requestsTo(api, 'GET', 'jobs').at(-1);
      expect(last.searchParams.getAll('work_mode[]')).toEqual(['remote']);
      expect(last.searchParams.getAll('employment_type[]')).toEqual(['internship']);
      expect(last.searchParams.get('q')).toBe('react');
    });
    expect(document.title).toBe('react jobs · Rolespire');
  });

  it('applies the salary slider after a pause, with the currency', async () => {
    const api = mockApi({ ...base, 'GET jobs': [200, searchPage(JOBS)] });
    const router = renderApp('/jobs');

    const sidebar = await openAllFilters();
    fireEvent.change(await within(sidebar).findByRole('slider', { name: 'Minimum salary per year' }), {
      target: { value: '1200000' },
    });

    await waitFor(() => expect(router.state.location.search).toBe('?salary_min=1200000'), { timeout: 2000 });
    await waitFor(() => {
      const last = requestsTo(api, 'GET', 'jobs').at(-1);
      expect(last.searchParams.get('salary_min')).toBe('1200000');
      expect(last.searchParams.get('currency')).toBe('INR');
    });
  });

  it('keeps the salary slider (and its keyboard focus) after a change is applied', async () => {
    mockApi({ ...base, 'GET jobs': [200, searchPage(JOBS)] });
    const router = renderApp('/jobs');

    const sidebar = await openAllFilters();
    const slider = await within(sidebar).findByRole('slider', { name: 'Minimum salary per year' });
    slider.focus();
    fireEvent.change(slider, { target: { value: '1200000' } });

    await waitFor(() => expect(router.state.location.search).toBe('?salary_min=1200000'), { timeout: 2000 });
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(slider.isConnected).toBe(true); // not replaced by a remount
    expect(slider).toHaveFocus();
    expect(slider).toHaveValue('1200000');
  });

  it('keeps a shared salary limit that is above the slider range', async () => {
    mockApi({ ...base, 'GET jobs': [200, searchPage(JOBS)] });
    const router = renderApp('/jobs?salary_max=8000000');

    await screen.findByText('3 jobs');
    await new Promise((resolve) => setTimeout(resolve, 600)); // past the slider's debounce

    expect(router.state.location.search).toBe('?salary_max=8000000');
  });

  it('follows the URL when filters change elsewhere (back button, clear filters)', async () => {
    mockApi({ ...base, 'GET jobs': [200, searchPage(JOBS)] });
    const router = renderApp('/jobs?salary_min=1200000');

    const sidebar = await openAllFilters();
    const slider = await within(sidebar).findByRole('slider', { name: 'Minimum salary per year' });
    expect(slider).toHaveValue('1200000');

    await router.navigate('/jobs');
    await waitFor(() => expect(slider).toHaveValue('0'));
  });

  it('offers sorting and runs the keyword search', async () => {
    mockApi({ ...base, 'GET jobs': [200, searchPage(JOBS)] });
    const user = userEvent.setup();
    const router = renderApp('/jobs?work_mode=remote');

    await user.type(await screen.findByLabelText('Job title, skill or company'), 'analyst');
    await user.click(screen.getByRole('button', { name: 'Search' }));
    await waitFor(() => expect(router.state.location.search).toBe('?work_mode=remote&q=analyst'));

    const sort = screen.getByLabelText('Sort by');
    expect(sort).toHaveDisplayValue('Best match');
    await user.selectOptions(sort, 'salary');
    await waitFor(() => expect(router.state.location.search).toContain('sort=salary'));
  });

  it('shows an empty state that clears filters but keeps the keywords', async () => {
    mockApi({ ...base, 'GET jobs': [200, searchPage([])] });
    const user = userEvent.setup();
    const router = renderApp('/jobs?q=react&work_mode=remote&salary_min=500000');

    expect(await screen.findByText('No jobs match this search.')).toBeInTheDocument();
    const clearButtons = screen.getAllByRole('button', { name: 'Clear filters' });
    await user.click(clearButtons.at(-1));

    await waitFor(() => expect(router.state.location.search).toBe('?q=react'));
  });

  it('paginates', async () => {
    const api = mockApi({ ...base, 'GET jobs': [200, searchPage(JOBS, { total: 45, last_page: 3 })] });
    const user = userEvent.setup();
    const router = renderApp('/jobs');

    await user.click(await screen.findByRole('button', { name: 'Next' }));

    await waitFor(() => expect(router.state.location.search).toBe('?page=2'));
    await waitFor(() => expect(requestsTo(api, 'GET', 'jobs').at(-1).searchParams.get('page')).toBe('2'));
  });

  it('opens the filters in a panel on small screens', async () => {
    mockApi({ ...base, 'GET jobs': [200, searchPage(JOBS)] });
    const user = userEvent.setup();
    renderApp('/jobs?work_mode=remote');

    await user.click(await screen.findByRole('button', { name: 'More filters (1)' }));

    const sheet = screen.getByRole('dialog', { name: 'Filters' });
    expect(within(sheet).getByRole('checkbox', { name: 'Remote' })).toBeChecked();
    await user.click(within(sheet).getByRole('button', { name: /Show 3 jobs/ }));
    expect(screen.queryByRole('dialog', { name: 'Filters' })).not.toBeInTheDocument();
  });
});

describe('search chips and the job beside the list', () => {
  const detail = (job) => [200, { data: job, more_from_company: [], viewer_application: null }];
  const withDetails = { ...base, 'GET jobs': [200, searchPage(JOBS)], [`GET jobs/${JOBS[0].slug}`]: detail(JOBS[0]), [`GET jobs/${JOBS[1].slug}`]: detail(JOBS[1]) };

  it('filters to jobs that show their pay', async () => {
    const api = mockApi({ ...base, 'GET jobs': [200, searchPage(JOBS)] });
    const user = userEvent.setup();
    const router = renderApp('/jobs');

    const toggle = await screen.findByRole('button', { name: 'Pay shown only' });
    expect(toggle).toHaveAttribute('aria-pressed', 'false');
    await user.click(toggle);

    await waitFor(() => expect(router.state.location.search).toBe('?pay_shown=1'));
    await waitFor(() => expect(requestsTo(api, 'GET', 'jobs').at(-1).searchParams.get('pay_shown')).toBe('1'));
    expect(screen.getByRole('button', { name: 'Pay shown only' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('opens one filter group from its chip, which then names the choice', async () => {
    mockApi({ ...base, 'GET jobs': [200, searchPage(JOBS)] });
    const user = userEvent.setup();
    const router = renderApp('/jobs');

    await user.click(await screen.findByRole('button', { name: 'Work mode' }));
    const sheet = screen.getByRole('dialog', { name: 'Work mode' });
    await user.click(within(sheet).getByRole('checkbox', { name: 'Hybrid' }));

    await waitFor(() => expect(router.state.location.search).toBe('?work_mode=hybrid'));
    await user.click(within(sheet).getByRole('button', { name: /^Show/ }));
    expect(screen.getByRole('button', { name: 'Work mode: Hybrid' })).toBeInTheDocument();
  });

  it('opens the job beside the list on desktop', async () => {
    setViewport(DESKTOP);
    mockApi(withDetails);
    const user = userEvent.setup();
    const router = renderApp('/jobs');

    await user.click(await screen.findByRole('link', { name: 'Data Analyst' }));

    expect(router.state.location.pathname).toBe('/jobs');
    await waitFor(() => expect(router.state.location.search).toBe(`?job=${JOBS[1].slug}`));
    expect(await screen.findByRole('heading', { level: 2, name: 'Data Analyst' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Data Analyst' })).toHaveAttribute('aria-current', 'true');
  });

  it('moves through the list with the arrow keys', async () => {
    setViewport(DESKTOP);
    mockApi(withDetails);
    const user = userEvent.setup();
    const router = renderApp('/jobs');

    await user.click(await screen.findByRole('link', { name: 'Senior React Developer' }));
    await user.keyboard('{ArrowDown}');

    await waitFor(() => expect(router.state.location.search).toBe(`?job=${JOBS[1].slug}`));
    expect(screen.getByRole('link', { name: 'Data Analyst' })).toHaveFocus();
  });

  it('says when an opened job is no longer listed, and keeps the list', async () => {
    setViewport(DESKTOP);
    mockApi({ ...base, 'GET jobs': [200, searchPage(JOBS)], 'GET jobs/missing': [404, { message: 'This job could not be found.' }] });
    renderApp('/jobs?job=missing');

    expect(await screen.findByText('This job is no longer listed')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Senior React Developer' })).toBeInTheDocument();
  });

  it('closes the job when a filter changes, and Back reopens it', async () => {
    setViewport(DESKTOP);
    mockApi(withDetails);
    const user = userEvent.setup();
    const router = renderApp(`/jobs?job=${JOBS[1].slug}`);

    await screen.findByRole('heading', { level: 2, name: 'Data Analyst' });
    await user.click(screen.getByRole('button', { name: 'Pay shown only' }));
    await waitFor(() => expect(router.state.location.search).toBe('?pay_shown=1'));

    await router.navigate(-1);
    await waitFor(() => expect(router.state.location.search).toBe(`?job=${JOBS[1].slug}`));
    expect(await screen.findByRole('heading', { level: 2, name: 'Data Analyst' })).toBeInTheDocument();
  });

  it('closes the job with Escape', async () => {
    setViewport(DESKTOP);
    mockApi(withDetails);
    const user = userEvent.setup();
    const router = renderApp(`/jobs?job=${JOBS[1].slug}`);

    await screen.findByRole('heading', { level: 2, name: 'Data Analyst' });
    await user.keyboard('{Escape}');

    await waitFor(() => expect(router.state.location.search).toBe(''));
    expect(screen.queryByRole('heading', { level: 2, name: 'Data Analyst' })).not.toBeInTheDocument();
  });

  it('opens a shared ?job= link as the job page on phones', async () => {
    setViewport(PHONE);
    mockApi(withDetails);
    const router = renderApp(`/jobs?job=${JOBS[1].slug}`);

    await waitFor(() => expect(router.state.location.pathname).toBe(`/jobs/${JOBS[1].slug}`));
    expect(await screen.findByRole('heading', { level: 1, name: 'Data Analyst' })).toBeInTheDocument();
  });

  it('brings a guest back to the open job after signing in from the pane', async () => {
    setViewport(DESKTOP);
    mockApi(withDetails);
    renderApp(`/jobs?q=data&job=${JOBS[1].slug}`);

    const pane = await screen.findByRole('region', { name: 'Selected job' });
    const signIn = await within(pane).findByRole('link', { name: 'Sign in to apply' });
    expect(signIn).toHaveAttribute('href', `/login?next=${encodeURIComponent(`/jobs?q=data&job=${JOBS[1].slug}`)}`);
  });

  it('returns focus to the job card when the pane closes', async () => {
    setViewport(DESKTOP);
    mockApi(withDetails);
    const user = userEvent.setup();
    renderApp('/jobs');

    await user.click(await screen.findByRole('link', { name: 'Data Analyst' }));
    await screen.findByRole('heading', { level: 2, name: 'Data Analyst' });
    await user.click(screen.getByRole('button', { name: 'Close the job' }));

    await waitFor(() => expect(screen.getByRole('link', { name: 'Data Analyst' })).toHaveFocus());
  });

  it('moves into the pane when the open job is chosen again, without a new history entry', async () => {
    setViewport(DESKTOP);
    mockApi(withDetails);
    const user = userEvent.setup();
    const router = renderApp('/jobs');

    await user.click(await screen.findByRole('link', { name: 'Data Analyst' }));
    const heading = await screen.findByRole('heading', { level: 2, name: 'Data Analyst' });
    const entry = router.state.location.key;
    await user.keyboard('{Enter}');

    await waitFor(() => expect(heading).toHaveFocus());
    expect(router.state.location.key).toBe(entry);
  });

  it('keeps a pay change made just before the sheet closes', async () => {
    mockApi({ ...base, 'GET jobs': [200, searchPage(JOBS)] });
    const router = renderApp('/jobs');

    fireEvent.click(await screen.findByRole('button', { name: 'Pay' }));
    const sheet = screen.getByRole('dialog', { name: 'Pay' });
    fireEvent.change(await within(sheet).findByRole('slider', { name: 'Minimum salary per year' }), { target: { value: '1200000' } });
    fireEvent.click(within(sheet).getByRole('button', { name: /^Show/ })); // well inside the 400ms pause

    await waitFor(() => expect(router.state.location.search).toBe('?salary_min=1200000'));
  });

  it('offers a retry in the pane when a job fails to load', async () => {
    setViewport(DESKTOP);
    mockApi({ ...base, 'GET jobs': [200, searchPage(JOBS)], [`GET jobs/${JOBS[1].slug}`]: failOnce(detail(JOBS[1])) });
    const user = userEvent.setup();
    renderApp(`/jobs?job=${JOBS[1].slug}`);

    const pane = await screen.findByRole('region', { name: 'Selected job' });
    await user.click(await within(pane).findByRole('button', { name: 'Try again' }));
    expect(await within(pane).findByRole('heading', { level: 2, name: 'Data Analyst' })).toBeInTheDocument();
  });

  it('says when the filters fail to load, and retries', async () => {
    mockApi({ ...base, 'GET reference-data': failOnce([200, { data: REFERENCE_DATA }]), 'GET jobs': [200, searchPage(JOBS)] });
    const user = userEvent.setup();
    renderApp('/jobs');

    await user.click(await screen.findByRole('button', { name: /^More filters/ }));
    const sheet = screen.getByRole('dialog', { name: 'Filters' });
    expect(await within(sheet).findByText('We couldn’t load the filters.')).toBeInTheDocument();
    await user.click(within(sheet).getByRole('button', { name: 'Try again' }));
    expect(await within(sheet).findByRole('checkbox', { name: 'Remote' })).toBeInTheDocument();
  });

  it('opens the job page on phones', async () => {
    setViewport(PHONE);
    mockApi(withDetails);
    const user = userEvent.setup();
    const router = renderApp('/jobs');

    await user.click(await screen.findByRole('link', { name: 'Data Analyst' }));
    await waitFor(() => expect(router.state.location.pathname).toBe(`/jobs/${JOBS[1].slug}`));
  });
});

describe('loading errors offer a retry', () => {
  it('on the job page', async () => {
    const job = makePublicJob();
    mockApi({ ...base, [`GET jobs/${job.slug}`]: failOnce([200, { data: job, more_from_company: [] }]) });
    const user = userEvent.setup();
    renderApp(`/jobs/${job.slug}`);

    await user.click(await screen.findByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('heading', { level: 1, name: job.title })).toBeInTheDocument();
  });

  it('on a company page', async () => {
    const company = { name: 'Kaveri Labs', slug: 'kaveri-labs', industry: null, size_label: null, website: null, logo_url: null, description: null, headquarters_city: null, headquarters_state: null, headquarters_country: 'IN' };
    mockApi({ ...base, 'GET companies/kaveri-labs': failOnce([200, { data: company, jobs: [] }]) });
    const user = userEvent.setup();
    renderApp('/companies/kaveri-labs');

    await user.click(await screen.findByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Kaveri Labs' })).toBeInTheDocument();
  });

  it('with no open roles, invites you to browse all jobs', async () => {
    const company = { name: 'Kaveri Labs', slug: 'kaveri-labs', industry: null, size_label: null, website: null, logo_url: null, description: null, headquarters_city: null, headquarters_state: null, headquarters_country: 'IN' };
    mockApi({ ...base, 'GET companies/kaveri-labs': [200, { data: company, jobs: [] }] });
    renderApp('/companies/kaveri-labs');

    const roles = await screen.findByRole('region', { name: /^Open roles/ });
    expect(within(roles).getByText('No open roles right now.')).toBeInTheDocument();
    expect(within(roles).getByRole('link', { name: 'Browse all jobs' })).toHaveAttribute('href', '/jobs');
  });
});

describe('job page', () => {
  const detail = (job, related = []) => [200, { data: job, more_from_company: related }];

  it('keeps Save and Apply in a bar at the bottom on phones', async () => {
    setViewport(PHONE);
    const job = makePublicJob();
    mockApi({
      'GET auth/me': [200, { data: SEEKER }],
      'GET reference-data': [200, { data: REFERENCE_DATA }],
      [`GET jobs/${job.slug}`]: detail(job),
      'GET jobs': [200, searchPage([])],
    });
    const router = renderApp(`/jobs/${job.slug}`);

    // Signed in: wait for the seeker's bar (the page shows the session check's state first).
    const save = await screen.findByRole('button', { name: /^Save/ });
    const actions = screen.getByRole('region', { name: 'Job actions' });
    expect(actions).toContainElement(save);
    expect(within(actions).getByRole('button', { name: 'Apply in 1 minute' })).toBeInTheDocument();
    // Focused elements must not hide behind the bar (WCAG 2.4.11). Set just after the bar mounts.
    await waitFor(() => expect(document.documentElement.style.scrollPaddingBottom).not.toBe(''));

    await router.navigate('/jobs');
    await waitFor(() => expect(document.documentElement.style.scrollPaddingBottom).toBe(''));
  });

  it('keeps the bar whole for employers (no save button there)', async () => {
    setViewport(PHONE);
    const job = makePublicJob();
    mockApi({ 'GET auth/me': [200, { data: EMPLOYER }], [`GET jobs/${job.slug}`]: detail(job), 'GET employer/company': [200, { data: null }] });
    renderApp(`/jobs/${job.slug}`);

    const note = await screen.findByText('Applications are open to job seeker accounts.');
    expect(screen.getByRole('region', { name: 'Job actions' })).toContainElement(note);
    // The message sits in the main slot, not the 46px save slot.
    expect(note.parentElement).toHaveClass('main');
    expect(readStyles('../features/jobs/components/JobActionsBar.module.scss')).not.toMatch(/:first-child/);
  });

  it('sizes the Share stand-in like the button it becomes, so Apply never moves', () => {
    expect(styleBlock('../features/jobs/components/JobActionsBar.module.scss', '.share')).toMatch(/>\s*\*,\s*button\s*\{\s*width:\s*2\.875rem;\s*height:\s*2\.875rem;/);
  });

  it('lets the applied state wrap in the phone bar (no overflow at 320px)', () => {
    expect(styleBlock('../features/jobs/components/ApplyPanel.module.scss', '.barApplied')).toMatch(/flex-wrap:\s*wrap/);
  });

  it('shows Save and Apply under the pay on desktop, with no bar', async () => {
    setViewport(DESKTOP);
    const job = makePublicJob();
    mockApi({ ...base, [`GET jobs/${job.slug}`]: detail(job) });
    renderApp(`/jobs/${job.slug}`);

    expect(await screen.findByRole('link', { name: 'Sign in to apply' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Job actions' })).not.toBeInTheDocument();
  });

  it('shows the job with a cleaned description and a fact sheet', async () => {
    const job = makePublicJob({
      description: '<h3>About the role</h3><p onclick="steal()">Build things</p><script>alert(1)</script>',
      skills: ['React', 'TypeScript'],
    });
    mockApi({ ...base, [`GET jobs/${job.slug}`]: detail(job, [makePublicJob({ id: 7, slug: 'other', title: 'Other Role' })]) });

    renderApp(`/jobs/${job.slug}`);

    expect(await screen.findByRole('heading', { level: 1, name: 'Senior React Developer' })).toBeInTheDocument();
    expect(screen.getByText('Build things')).not.toHaveAttribute('onclick');
    expect(document.querySelector('main script')).toBeNull();

    expect(screen.getByText('₹18–28 LPA')).toBeInTheDocument();
    expect(screen.getByText('Pay shown by employer')).toBeInTheDocument();
    expect(screen.getByText('Work mode').closest('div')).toHaveTextContent('Hybrid');
    // Visitors are asked to sign in, and come back to this job afterwards (phone: in the action bar).
    const actions = screen.getByRole('region', { name: 'Job actions' });
    expect(within(actions).getByRole('link', { name: 'Sign in to apply' })).toHaveAttribute('href', `/login?next=%2Fjobs%2F${job.slug}`);

    expect(screen.getByRole('link', { name: 'Kaveri Labs' })).toHaveAttribute('href', '/companies/kaveri-labs');
    expect(screen.getByRole('heading', { name: 'More from Kaveri Labs' })).toBeInTheDocument();
    expect(screen.getByText('TypeScript')).toBeInTheDocument();
    // The title is set in an effect after the heading renders.
    await waitFor(() => expect(document.title).toBe('Senior React Developer at Kaveri Labs · Rolespire'));
  });

  it('says when a salary is hidden and when a job has closed', async () => {
    const job = makePublicJob({ salary: null, is_open: false, description: '<p>Done</p>' });
    mockApi({ ...base, [`GET jobs/${job.slug}`]: detail(job) });

    renderApp(`/jobs/${job.slug}`);

    expect(await screen.findByText('Pay not shown')).toBeInTheDocument();
    expect(screen.queryByText('Pay shown by employer')).not.toBeInTheDocument();
    expect(within(screen.getByRole('region', { name: 'Job actions' })).getByText(/no longer accepting applications/)).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Sign in to apply' })).not.toBeInTheDocument();
    expect(screen.getByText(/Posted 3 days ago · Closed/)).toBeInTheDocument();
  });

  it('does not show the previous job while the next one loads', async () => {
    const first = makePublicJob({ description: '<p>First job</p>' });
    const second = makePublicJob({ id: 7, slug: 'other-role', title: 'Other Role', description: '<p>Second job</p>' });
    mockApi({
      ...base,
      [`GET jobs/${first.slug}`]: detail(first, [second]),
      'GET jobs/other-role': detail(second),
    });
    // Hold the second job's request until we've looked at the loading state.
    let release;
    const gate = new Promise((resolve) => {
      release = resolve;
    });
    const mockedFetch = globalThis.fetch;
    vi.stubGlobal('fetch', async (url, init) => {
      if (String(url).endsWith('/jobs/other-role')) await gate;
      return mockedFetch(url, init);
    });
    const user = userEvent.setup();
    renderApp(`/jobs/${first.slug}`);

    await user.click(await screen.findByRole('link', { name: 'Other Role' }));

    await waitFor(() => expect(screen.queryByText('First job')).not.toBeInTheDocument());
    expect(screen.queryByRole('heading', { level: 1, name: 'Senior React Developer' })).not.toBeInTheDocument();

    release();
    expect(await screen.findByText('Second job')).toBeInTheDocument();
  });

  it('handles jobs that do not exist', async () => {
    mockApi({ ...base, 'GET jobs/missing': [404, { message: 'This job could not be found.' }] });

    renderApp('/jobs/missing');

    expect(await screen.findByRole('heading', { name: 'Job not found' })).toBeInTheDocument();
    // The title is set just after the page draws: wait for it rather than racing it.
    await waitFor(() => expect(document.title).toBe('Job not found · Rolespire'));
  });
});

describe('company page', () => {
  it('shows the company and its open roles', async () => {
    mockApi({
      ...base,
      'GET companies/kaveri-labs': [
        200,
        {
          data: {
            name: 'Kaveri Labs',
            slug: 'kaveri-labs',
            industry: { name: 'Information Technology & Software', slug: 'it' },
            size_label: '51-200 employees',
            website: 'https://kaveri-labs.example',
            logo_url: null,
            description: 'Payments software.',
            headquarters_city: 'Bengaluru',
            headquarters_state: 'Karnataka',
            headquarters_country: 'IN',
          },
          jobs: [makePublicJob()],
        },
      ],
    });

    renderApp('/companies/kaveri-labs');

    expect(await screen.findByRole('heading', { level: 1, name: 'Kaveri Labs' })).toBeInTheDocument();
    expect(screen.getByText(/51-200 employees · Bengaluru, Karnataka, India/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'kaveri-labs.example' })).toHaveAttribute('rel', 'noopener noreferrer nofollow');
    expect(screen.getByRole('link', { name: 'Senior React Developer' })).toBeInTheDocument();
  });
});

describe('home page', () => {
  it('previews the newest real jobs', async () => {
    mockApi({ ...base, 'GET jobs': [200, searchPage(JOBS)] });

    renderApp('/');

    const preview = await screen.findByRole('region', { name: 'Latest jobs' });
    expect(await within(preview).findByRole('link', { name: 'Senior React Developer' })).toHaveAttribute(
      'href',
      '/jobs/senior-react-developer-bengaluru-abc123',
    );
    expect(within(preview).getByText('₹18–28 L')).toBeInTheDocument(); // card form (job page says LPA)
  });
});
