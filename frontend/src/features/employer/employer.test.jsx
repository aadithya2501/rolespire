import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { COMPANY, jobsPage, makeJob, REFERENCE_DATA } from '@/test/fixtures';
import { failOnce, EMPLOYER, mockApi, requestsTo, sentBody } from '@/test/http';
import { renderApp } from '@/test/renderApp';

const signedIn = { 'GET auth/me': [200, { data: EMPLOYER }], 'GET reference-data': [200, { data: REFERENCE_DATA }] };

describe('employer overview', () => {
  it('walks a new employer through company setup', async () => {
    mockApi({ ...signedIn, 'GET employer/company': [200, { data: null }] });

    renderApp('/employer');

    // The first test to open the employer area loads its code from cold: allow it longer.
    expect(await screen.findByRole('heading', { name: 'Let’s get you hiring' }, { timeout: 10_000 })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Set up company/ })).toHaveAttribute('href', '/employer/company');
    expect(screen.queryByRole('link', { name: 'Post a job' })).not.toBeInTheDocument();
  });

  it('shows hiring numbers, the pipeline and the latest applicants', async () => {
    mockApi({
      ...signedIn,
      'GET employer/company': [200, { data: COMPANY }],
      'GET employer/overview': [200, { data: {
        counts: { new_this_week: 12, waiting_for_review: 7, in_interview: 3, live_jobs: 4 },
        pipeline: [
          { status: 'submitted', label: 'Applied', count: 7 },
          { status: 'interview', label: 'Interview', count: 3 },
          { status: 'rejected', label: 'Not selected', count: 2 },
        ],
        live_jobs: [{ id: 41, title: 'Senior React Developer', applications_count: 9, new_count: 3 }],
        latest_applicants: [{ id: 501, name: 'Asha Verma', job_title: 'Senior React Developer', status: 'submitted', status_label: 'Applied', applied_at: '2026-12-09T10:00:00Z' }],
      } }],
    });

    renderApp('/employer');

    expect(await screen.findByRole('link', { name: /Waiting for review/ })).toHaveAttribute('href', '/employer/applicants?status=submitted');
    expect(screen.getByRole('link', { name: /Waiting for review/ })).toHaveTextContent('7');
    const legend = screen.getByRole('list', { name: 'Applicants by stage' });
    expect(within(legend).getByRole('link', { name: /Not selected 2/ })).toHaveAttribute('href', '/employer/applicants?status=rejected');
    expect(screen.getByRole('link', { name: /Senior React Developer.*9 applicants · 3 new/ })).toHaveAttribute('href', '/employer/jobs/41/applicants');
    expect(screen.getByRole('link', { name: /Asha Verma/ })).toHaveAttribute('href', '/employer/applicants/501');
  });
});

describe('company profile', () => {
  it('creates the company and unlocks posting', async () => {
    const api = mockApi({
      ...signedIn,
      'GET employer/company': [200, { data: null }],
      'PUT employer/company': [201, { data: COMPANY }],
    });
    const user = userEvent.setup();
    renderApp('/employer/company');

    await user.click(await screen.findByRole('button', { name: 'Create company profile' }));
    expect(screen.getByText('Enter your company name.')).toBeInTheDocument();
    expect(screen.getByText('Choose an industry.')).toBeInTheDocument();

    await user.type(screen.getByLabelText('Company name'), 'Kaveri Labs');
    await user.selectOptions(screen.getByLabelText('Industry'), '1');
    await user.selectOptions(screen.getByLabelText('State / UT'), 'Karnataka');
    await user.type(screen.getByLabelText('City'), 'Bengaluru');
    await user.click(screen.getByRole('button', { name: 'Create company profile' }));

    expect(await screen.findByText(/Company profile created/)).toBeInTheDocument();
    expect(sentBody(api, 'PUT', 'employer/company')).toMatchObject({
      name: 'Kaveri Labs',
      industry_id: 1,
      headquarters_country: 'IN',
      headquarters_state: 'Karnataka',
      headquarters_city: 'Bengaluru',
      website: null,
    });
    expect(screen.getByRole('link', { name: 'Post a job' })).toBeInTheDocument();
  });

  it('switches the state field to free text outside India', async () => {
    mockApi({ ...signedIn, 'GET employer/company': [200, { data: null }] });
    const user = userEvent.setup();
    renderApp('/employer/company');

    await user.selectOptions(await screen.findByLabelText('Country'), 'US');

    expect(screen.getByRole('textbox', { name: 'State / region' })).toBeInTheDocument();
  });
});

describe('company form loading', () => {
  it('offers a retry when the form options fail to load', async () => {
    mockApi({ ...signedIn, 'GET reference-data': failOnce([200, { data: REFERENCE_DATA }]), 'GET employer/company': [200, { data: COMPANY }] });
    const user = userEvent.setup();
    renderApp('/employer/company');

    await user.click(await screen.findByRole('button', { name: 'Try again' }));
    expect(await screen.findByLabelText(/Company name/)).toHaveValue(COMPANY.name);
  });
});

describe('job list', () => {
  const jobs = [
    makeJob(),
    makeJob({
      id: 42,
      title: 'Laravel Engineer',
      status: 'published',
      allowed_transitions: ['closed', 'archived'],
      can_delete: false,
      expires_at: '2099-01-01T00:00:00+00:00',
    }),
  ];

  // Both used one class name, so every job title took the page heading's size.
  it('styles job titles apart from the page heading', async () => {
    mockApi({
      ...signedIn,
      'GET employer/company': [200, { data: COMPANY }],
      'GET employer/jobs': [200, jobsPage(jobs)],
    });
    renderApp('/employer/jobs');

    const link = await screen.findByRole('link', { name: 'Laravel Engineer' });
    const heading = screen.getByRole('heading', { level: 1, name: 'Jobs' });
    expect([...link.classList].filter((name) => heading.classList.contains(name))).toEqual([]);
  });

  it('offers a retry when the job list fails to load', async () => {
    mockApi({ ...signedIn, 'GET employer/company': [200, { data: COMPANY }], 'GET employer/jobs': failOnce([200, jobsPage(jobs)]) });
    const user = userEvent.setup();
    renderApp('/employer/jobs');

    await user.click(await screen.findByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('link', { name: 'Laravel Engineer' })).toBeInTheDocument();
  });

  it('lists jobs with status counts and filters through the URL', async () => {
    const api = mockApi({
      ...signedIn,
      'GET employer/company': [200, { data: COMPANY }],
      'GET employer/jobs': [200, jobsPage(jobs, { draft: 1, published: 1 })],
    });
    const user = userEvent.setup();
    const router = renderApp('/employer/jobs');

    expect(await screen.findByRole('link', { name: 'Laravel Engineer' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Drafts 1' })).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Drafts 1' }));

    await waitFor(() => expect(router.state.location.search).toBe('?status=draft'));
    await waitFor(() =>
      expect(requestsTo(api, 'GET', 'employer/jobs').at(-1).searchParams.get('status')).toBe('draft'),
    );
  });

  it('shows labels from the API and one "Post a job" button', async () => {
    mockApi({
      ...signedIn,
      'GET employer/company': [200, { data: COMPANY }],
      'GET employer/jobs': [200, jobsPage([makeJob({ status: 'closed', status_label: 'Closed early' })])],
    });

    renderApp('/employer/jobs');

    expect(await screen.findByText('Closed early')).toBeInTheDocument();
    // Job type label comes from /reference-data, not a copy in the frontend.
    expect(await screen.findByText(/Full-time role/)).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: 'Post a job' })).toHaveLength(1);
  });

  it('offers only the actions each job allows', async () => {
    mockApi({
      ...signedIn,
      'GET employer/company': [200, { data: COMPANY }],
      'GET employer/jobs': [200, jobsPage(jobs)],
    });
    const user = userEvent.setup();
    renderApp('/employer/jobs');

    await user.click(await screen.findByRole('button', { name: 'Actions for Laravel Engineer' }));
    const menu = screen.getByRole('menu');
    expect(within(menu).getByRole('menuitem', { name: 'Close' })).toBeInTheDocument();
    expect(within(menu).queryByRole('menuitem', { name: 'Delete' })).not.toBeInTheDocument();
    expect(within(menu).queryByRole('menuitem', { name: 'Publish' })).not.toBeInTheDocument();
  });

  it('publishes a draft with the chosen expiry after confirmation', async () => {
    const api = mockApi({
      ...signedIn,
      'GET employer/company': [200, { data: COMPANY }],
      'GET employer/jobs': [200, jobsPage(jobs)],
      'PATCH employer/jobs/41/status': [200, { data: makeJob({ status: 'published' }) }],
    });
    const user = userEvent.setup();
    renderApp('/employer/jobs');

    await user.click(await screen.findByRole('button', { name: 'Actions for Senior React Developer' }));
    await user.click(screen.getByRole('menuitem', { name: 'Publish' }));

    const dialog = screen.getByRole('dialog', { name: /Publish “Senior React Developer”/ });
    await user.selectOptions(within(dialog).getByLabelText('Keep the listing open for'), '14');
    await user.click(within(dialog).getByRole('button', { name: 'Publish job' }));

    expect(await screen.findByText('Job published.')).toBeInTheDocument();
    expect(sentBody(api, 'PATCH', 'employer/jobs/41/status')).toEqual({ status: 'published', expires_in_days: 14 });
  });

  it('asks the employer to set up their company first', async () => {
    mockApi({ ...signedIn, 'GET employer/company': [200, { data: null }] });

    renderApp('/employer/jobs');

    expect(await screen.findByText('Set up your company first')).toBeInTheDocument();
  });
});

describe('job editor', () => {
  const editorApi = (extra = {}) => ({
    ...signedIn,
    'GET employer/company': [200, { data: COMPANY }],
    'GET skills': [200, { data: [] }],
    ...extra,
  });

  it('offers a retry when the job fails to load', async () => {
    mockApi(editorApi({ 'GET employer/jobs/41': failOnce([200, { data: makeJob() }]) }));
    const user = userEvent.setup();
    renderApp('/employer/jobs/41/edit');

    await user.click(await screen.findByRole('button', { name: 'Try again' }));
    expect(await screen.findByLabelText('Job title')).toHaveValue(makeJob().title);
  });

  it('requires a title, then saves a new draft and switches to edit mode', async () => {
    const api = mockApi(
      editorApi({
        'POST employer/jobs': [201, { data: makeJob({ id: 77, title: 'Data Analyst' }) }],
        'GET employer/jobs/77': [200, { data: makeJob({ id: 77, title: 'Data Analyst' }) }],
      }),
    );
    const user = userEvent.setup();
    const router = renderApp('/employer/jobs/new');

    await user.click(await screen.findByRole('button', { name: 'Save draft' }));
    expect(screen.getByText(/Give the job a title/)).toBeInTheDocument();

    await user.type(screen.getByLabelText('Job title'), 'Data Analyst');
    await user.selectOptions(screen.getByLabelText('Currency'), 'AED');
    await user.type(screen.getByLabelText('Minimum'), '14,000');
    await user.click(screen.getByRole('button', { name: 'Save draft' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/employer/jobs/77/edit'));
    expect(sentBody(api, 'POST', 'employer/jobs')).toMatchObject({
      title: 'Data Analyst',
      industry_id: 1, // defaults to the company's industry
      salary_currency: 'AED',
      salary_min: 14000, // non-digits stripped
      salary_max: null,
      location_country: 'IN',
    });
  });

  it('shows a live salary preview', async () => {
    mockApi(editorApi());
    const user = userEvent.setup();
    renderApp('/employer/jobs/new');

    await user.type(await screen.findByLabelText('Minimum'), '600000');
    await user.type(screen.getByLabelText('Maximum'), '1200000');

    expect(screen.getByText('₹6–12 LPA')).toBeInTheDocument();
  });

  it('blocks publishing until the checklist is complete', async () => {
    const api = mockApi(editorApi());
    const user = userEvent.setup();
    renderApp('/employer/jobs/new');

    const checklist = await screen.findByRole('list', { name: 'Publishing checklist' });
    expect(within(checklist).getByText(/Job type/)).toHaveTextContent('(to do)');

    await user.type(screen.getByLabelText('Job title'), 'Designer');
    await user.click(screen.getByRole('button', { name: 'Publish job' }));

    expect(screen.getByText(/Complete the items in “Ready to publish” first/)).toBeInTheDocument();
    expect(requestsTo(api, 'POST', 'employer/jobs')).toHaveLength(0);
  });

  it('loads an existing draft and publishes it', async () => {
    const api = mockApi(
      editorApi({
        'GET employer/jobs/41': [200, { data: makeJob() }],
        'PUT employer/jobs/41': [200, { data: makeJob() }],
        'PATCH employer/jobs/41/status': [200, { data: makeJob({ status: 'published' }) }],
        'GET employer/jobs': [200, jobsPage([])],
      }),
    );
    const user = userEvent.setup();
    const router = renderApp('/employer/jobs/41/edit');

    expect(await screen.findByDisplayValue('Senior React Developer')).toBeInTheDocument();
    const checklist = screen.getByRole('list', { name: 'Publishing checklist' });
    expect(within(checklist).getByText(/Job type/)).toHaveTextContent('(done)');

    await user.selectOptions(screen.getByLabelText('Keep it open for'), '60');
    await user.click(screen.getByRole('button', { name: 'Publish job' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/employer/jobs'));
    expect(sentBody(api, 'PUT', 'employer/jobs/41')).toMatchObject({ title: 'Senior React Developer', skills: ['React'] });
    expect(sentBody(api, 'PATCH', 'employer/jobs/41/status')).toEqual({ status: 'published', expires_in_days: 60 });
  });

  it('shows server validation errors on the matching fields', async () => {
    mockApi(
      editorApi({
        'GET employer/jobs/41': [200, { data: makeJob() }],
        'PUT employer/jobs/41': [422, { message: 'Invalid.', errors: { location_state: ['Choose a state or union territory from the list.'] } }],
      }),
    );
    const user = userEvent.setup();
    renderApp('/employer/jobs/41/edit');

    await user.click(await screen.findByRole('button', { name: 'Save draft' }));

    expect(await screen.findByText('Choose a state or union territory from the list.')).toBeInTheDocument();
    expect(screen.getByText('Please fix the highlighted fields.')).toBeInTheDocument();
  });

  it('warns before leaving with unsaved changes', async () => {
    mockApi(editorApi({ 'GET employer/jobs/41': [200, { data: makeJob() }], 'GET employer/jobs': [200, jobsPage([])] }));
    const user = userEvent.setup();
    const router = renderApp('/employer/jobs/41/edit');

    await user.type(await screen.findByLabelText('Job title'), ' II');
    await user.click(screen.getByRole('link', { name: 'All jobs' }));

    const dialog = await screen.findByRole('dialog', { name: 'Discard unsaved changes?' });
    expect(router.state.location.pathname).toBe('/employer/jobs/41/edit');

    await user.click(within(dialog).getByRole('button', { name: 'Discard changes' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/employer/jobs'));
  });

  it('reports jobs that do not exist', async () => {
    mockApi(editorApi({ 'GET employer/jobs/999': [404, { message: 'Not found.' }] }));

    renderApp('/employer/jobs/999/edit');

    expect(await screen.findByText('This job could not be found.')).toBeInTheDocument();
  });
});
