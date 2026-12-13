import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { COMPANY, makePublicJob, REFERENCE_DATA, searchPage } from '@/test/fixtures';
import { EMPLOYER, mockApi, requestsTo, SEEKER, UNAUTHENTICATED } from '@/test/http';
import { renderApp } from '@/test/renderApp';
import { DESKTOP, setViewport } from '@/test/viewport';

const reference = { 'GET reference-data': [200, { data: REFERENCE_DATA }] };
const JOB = makePublicJob();
const OTHER = makePublicJob({ id: 102, slug: 'data-analyst-102', title: 'Data Analyst' });
const savedItem = (job, overrides = {}) => ({ job, is_available: true, saved_at: '2026-12-09T10:00:00Z', application: null, ...overrides });
/** Answers both the full list and the ids-only form (?ids=1) the save buttons use. */
const savedList = (items) => (init, url) =>
  url.searchParams.get('ids') ? [200, { data: items.map((item) => item.job.id) }] : [200, { data: items, meta: { max: 200 } }];

describe('saving jobs', () => {
  it('marks saved jobs and saves or removes them from the search results', async () => {
    const api = mockApi({
      ...reference,
      'GET auth/me': [200, { data: SEEKER }],
      'GET jobs': [200, searchPage([JOB, OTHER], { total: 2 })],
      'GET seeker/saved-jobs': savedList([savedItem(JOB)]),
      [`DELETE seeker/saved-jobs/${JOB.id}`]: [204, null],
      [`PUT seeker/saved-jobs/${OTHER.id}`]: [204, null],
    });
    const user = userEvent.setup();
    renderApp('/jobs');

    const saved = await screen.findByRole('button', { name: `Save ${JOB.title}` });
    await waitFor(() => expect(saved).toHaveAttribute('aria-pressed', 'true'));
    expect(screen.getByRole('button', { name: 'Save Data Analyst' })).toHaveAttribute('aria-pressed', 'false');

    await user.click(saved);
    expect(saved).toHaveAttribute('aria-pressed', 'false');
    await user.click(screen.getByRole('button', { name: 'Save Data Analyst' }));
    expect(screen.getByRole('button', { name: 'Save Data Analyst' })).toHaveAttribute('aria-pressed', 'true');

    await waitFor(() => {
      expect(requestsTo(api, 'DELETE', `seeker/saved-jobs/${JOB.id}`)).toHaveLength(1);
      expect(requestsTo(api, 'PUT', `seeker/saved-jobs/${OTHER.id}`)).toHaveLength(1);
    });
  });

  it('undoes the change when saving fails', async () => {
    mockApi({
      ...reference,
      'GET auth/me': [200, { data: SEEKER }],
      [`GET jobs/${JOB.slug}`]: [200, { data: JOB, more_from_company: [], viewer_application: null }],
      'GET seeker/saved-jobs': savedList([]),
      [`PUT seeker/saved-jobs/${JOB.id}`]: [422, { message: 'You can save up to 200 jobs.', errors: { job: ['You can save up to 200 jobs.'] } }],
    });
    const user = userEvent.setup();
    setViewport(DESKTOP); // the full 'Save job' button (phones show the icon in the action bar)
    renderApp(`/jobs/${JOB.slug}`);

    const button = await screen.findByRole('button', { name: 'Save job' });
    await user.click(button);

    expect(await screen.findByText('You can save up to 200 jobs.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save job' })).toHaveAttribute('aria-pressed', 'false');
  });

  it('asks visitors to sign in, and hides saving from employers', async () => {
    mockApi({ ...reference, 'GET auth/me': UNAUTHENTICATED, 'GET jobs': [200, searchPage([JOB], { total: 1 })] });
    renderApp('/jobs?q=react');

    expect(await screen.findByRole('link', { name: `Sign in to save ${JOB.title}` })).toHaveAttribute('href', '/login?next=%2Fjobs%3Fq%3Dreact');
  });

  it('does not offer saving to employers', async () => {
    mockApi({ ...reference, 'GET auth/me': [200, { data: EMPLOYER }], 'GET jobs': [200, searchPage([JOB], { total: 1 })] });
    renderApp('/jobs');

    // Wait for the signed-in layout (the session check's page is replaced when it arrives).
    await waitFor(() => expect(screen.queryByRole('navigation', { name: 'Primary' })).not.toBeInTheDocument());
    expect(await screen.findByRole('link', { name: JOB.title })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: `Save ${JOB.title}` })).not.toBeInTheDocument();
  });
});

describe('saved jobs tab', () => {
  it('shows closed, removed and applied jobs and removes one', async () => {
    const api = mockApi({
      ...reference,
      'GET auth/me': [200, { data: SEEKER }],
      'GET seeker/saved-jobs': savedList([
        savedItem(JOB, { application: { id: 501, status: 'interview', status_label: 'Interview' } }),
        savedItem({ ...OTHER, is_open: false }),
        savedItem({ id: 103, title: 'Gone Role', company: { name: 'Kaveri Labs' } }, { is_available: false }),
      ]),
      [`DELETE seeker/saved-jobs/${OTHER.id}`]: [204, null],
    });
    const user = userEvent.setup();
    renderApp('/seeker/saved');

    expect(await screen.findByRole('link', { name: 'Applied · Interview' })).toHaveAttribute('href', '/seeker/applications/501');
    expect(screen.getByText('No longer accepting applications')).toBeInTheDocument();
    expect(screen.getByText('No longer available')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Gone Role' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Remove Data Analyst from saved jobs' }));
    await waitFor(() => expect(screen.queryByText('Data Analyst')).not.toBeInTheDocument());
    expect(requestsTo(api, 'DELETE', `seeker/saved-jobs/${OTHER.id}`)).toHaveLength(1);
  });

  it('leads each saved job with its pay, like the cards', async () => {
    mockApi({
      ...reference,
      'GET auth/me': [200, { data: SEEKER }],
      'GET seeker/saved-jobs': savedList([savedItem(JOB), savedItem({ ...OTHER, salary: null })]),
    });
    renderApp('/seeker/saved');

    const title = await screen.findByRole('link', { name: JOB.title });
    const row = title.closest('li');
    const pay = within(row).getByText('₹18–28 L');
    expect(pay.compareDocumentPosition(title) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(within(screen.getByRole('link', { name: 'Data Analyst' }).closest('li')).getByText('Pay not shown')).toBeInTheDocument();
  });

  it('invites saving when the list is empty', async () => {
    mockApi({ ...reference, 'GET auth/me': [200, { data: SEEKER }], 'GET seeker/saved-jobs': savedList([]) });
    renderApp('/seeker/saved');

    expect(await screen.findByRole('link', { name: 'Browse jobs' })).toHaveAttribute('href', '/jobs');
  });
});

describe('for employers page', () => {
  it('invites visitors to start hiring', async () => {
    mockApi({ ...reference, 'GET auth/me': UNAUTHENTICATED });
    renderApp('/employers');

    expect(await screen.findByRole('heading', { level: 1, name: /Hire in India and beyond/ })).toBeInTheDocument();
    expect(await screen.findByRole('link', { name: 'Start hiring' })).toHaveAttribute('href', '/register?role=employer');
  });

  it('sends employers to their dashboard', async () => {
    mockApi({ ...reference, 'GET auth/me': [200, { data: EMPLOYER }], 'GET employer/company': [200, { data: COMPANY }] });
    renderApp('/employers');

    expect(await screen.findByRole('link', { name: 'Go to your dashboard' })).toHaveAttribute('href', '/employer');
  });
});
