import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { COMPANY, makePublicJob, REFERENCE_DATA } from '@/test/fixtures';
import { failOnce, EMPLOYER, mockApi, requestsTo, SEEKER, sentBody } from '@/test/http';
import { renderApp } from '@/test/renderApp';
import { DESKTOP, setViewport } from '@/test/viewport';

const asSeeker = { 'GET auth/me': [200, { data: SEEKER }], 'GET reference-data': [200, { data: REFERENCE_DATA }] };
const asEmployer = {
  'GET auth/me': [200, { data: EMPLOYER }],
  'GET reference-data': [200, { data: REFERENCE_DATA }],
  'GET employer/company': [200, { data: COMPANY }],
};

const RESUMES = [
  { id: 11, label: 'Frontend CV', original_name: 'asha.pdf', format: 'PDF', size_bytes: 120_000, is_default: true, created_at: '2026-12-01T10:00:00Z' },
  { id: 12, label: 'Design CV', original_name: 'asha.docx', format: 'DOCX', size_bytes: 80_000, is_default: false, created_at: '2026-12-02T10:00:00Z' },
];

const event = (id, status, status_label, note = null) => ({ id, status, status_label, note, created_at: '2026-12-05T10:00:00Z' });

function makeApplication(overrides = {}) {
  return {
    id: 501,
    status: 'interview',
    status_label: 'Interview',
    can_withdraw: true,
    job: { id: 101, slug: 'senior-react-developer-bengaluru-abc', title: 'Senior React Developer', company_name: 'Kaveri Labs', is_open: true },
    resume_original_name: 'asha.pdf',
    cover_letter: 'I build dashboards.',
    events: [event(3, 'interview', 'Interview', 'Panel on 12 Dec'), event(1, 'submitted', 'Applied')],
    applied_at: '2026-12-01T10:00:00Z',
    updated_at: '2026-12-05T10:00:00Z',
    ...overrides,
  };
}

describe('applying from the job page', () => {
  const job = makePublicJob();
  const detail = (viewer_application = null) => [200, { data: job, more_from_company: [], viewer_application }];

  it('offers a retry when your resumes fail to load in the apply form', async () => {
    mockApi({ ...asSeeker, [`GET jobs/${job.slug}`]: detail(), 'GET seeker/resumes': failOnce([200, { data: RESUMES, meta: { max: 5 } }]) });
    const user = userEvent.setup();
    renderApp(`/jobs/${job.slug}`);

    await user.click(await screen.findByRole('button', { name: 'Apply in 1 minute' }));
    const dialog = await screen.findByRole('dialog', { name: 'Apply to Kaveri Labs' });
    await user.click(await within(dialog).findByRole('button', { name: 'Try again' }));
    expect(await within(dialog).findByRole('radio', { name: /Frontend CV/ })).toBeChecked();
  });

  it('sends the default resume and a cover letter, then shows the status', async () => {
    const api = mockApi({
      ...asSeeker,
      [`GET jobs/${job.slug}`]: detail(),
      'GET seeker/resumes': [200, { data: RESUMES, meta: { max: 5 } }],
      [`POST jobs/${job.id}/apply`]: [201, { data: makeApplication({ id: 777, status: 'submitted', status_label: 'Applied' }) }],
    });
    const user = userEvent.setup();
    renderApp(`/jobs/${job.slug}`);

    await user.click(await screen.findByRole('button', { name: 'Apply in 1 minute' }));
    const dialog = await screen.findByRole('dialog', { name: 'Apply to Kaveri Labs' });
    expect(await within(dialog).findByRole('radio', { name: /Frontend CV/ })).toBeChecked();
    await user.type(within(dialog).getByLabelText(/Cover letter/), 'I build dashboards.');
    await user.click(within(dialog).getByRole('button', { name: 'Send application' }));

    expect(await screen.findByRole('link', { name: 'View your application' })).toHaveAttribute('href', '/seeker/applications/777');
    expect(sentBody(api, 'POST', `jobs/${job.id}/apply`)).toEqual({ resume_id: 11, cover_letter: 'I build dashboards.' });
    expect(screen.getByText('Applied', { selector: 'span' })).toBeInTheDocument();
  });

  it('uploads a resume when the seeker has none saved', async () => {
    const api = mockApi({
      ...asSeeker,
      [`GET jobs/${job.slug}`]: detail(),
      'GET seeker/resumes': [200, { data: [], meta: { max: 5 } }],
      [`POST jobs/${job.id}/apply`]: [201, { data: makeApplication({ status: 'submitted', status_label: 'Applied' }) }],
    });
    const user = userEvent.setup();
    renderApp(`/jobs/${job.slug}`);

    await user.click(await screen.findByRole('button', { name: 'Apply in 1 minute' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(await within(dialog).findByRole('button', { name: 'Send application' }));
    expect(await within(dialog).findByText('Choose a resume file to send.')).toBeInTheDocument();

    const file = new File(['%PDF-1.4'], 'asha.pdf', { type: 'application/pdf' });
    await user.upload(within(dialog).getByLabelText('Resume file'), file);
    await user.click(within(dialog).getByRole('button', { name: 'Send application' }));

    await screen.findByRole('link', { name: 'View your application' });
    const [, init] = api.mock.calls.find(([url, options]) => options?.method === 'POST' && String(url).endsWith(`jobs/${job.id}/apply`));
    expect(init.body.get('file').name).toBe('asha.pdf');
  });

  it('shows where an existing application stands instead of the form', async () => {
    mockApi({
      ...asSeeker,
      [`GET jobs/${job.slug}`]: detail({ id: 501, status: 'interview', status_label: 'Interview', applied_at: '2026-12-01T10:00:00Z' }),
    });
    renderApp(`/jobs/${job.slug}`);

    // Signed in: the seeker's view arrives with the signed-in shell (no public header).
    await waitFor(() => expect(screen.queryByRole('navigation', { name: 'Primary' })).not.toBeInTheDocument());
    expect(await screen.findByRole('link', { name: 'View your application' })).toHaveAttribute('href', '/seeker/applications/501');
    expect(screen.getByText('Interview')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Apply in 1 minute' })).not.toBeInTheDocument();
  });

  it('points to the existing application when the seeker already applied elsewhere', async () => {
    mockApi({
      ...asSeeker,
      [`GET jobs/${job.slug}`]: detail(),
      'GET seeker/resumes': [200, { data: RESUMES, meta: { max: 5 } }],
      [`POST jobs/${job.id}/apply`]: [409, { message: 'You have already applied to this job.' }],
    });
    const user = userEvent.setup();
    renderApp(`/jobs/${job.slug}`);

    await user.click(await screen.findByRole('button', { name: 'Apply in 1 minute' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(await within(dialog).findByRole('button', { name: 'Send application' }));

    expect(await within(dialog).findByRole('link', { name: 'See your applications' })).toHaveAttribute('href', '/seeker/applications');
    expect(within(dialog).queryByRole('button', { name: 'Send application' })).not.toBeInTheDocument();
  });

  it('does not offer applying to employers', async () => {
    mockApi({ ...asEmployer, [`GET jobs/${job.slug}`]: detail() });
    renderApp(`/jobs/${job.slug}`);

    expect(await screen.findByText('Applications are open to job seeker accounts.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Apply in 1 minute' })).not.toBeInTheDocument();
  });
});

describe('job seeker area', () => {
  it('lists active applications first, with closed ones a tab away', async () => {
    mockApi({
      ...asSeeker,
      'GET seeker/applications': [200, { data: [makeApplication(), makeApplication({ id: 502, status: 'rejected', status_label: 'Not selected', job: { ...makeApplication().job, title: 'Data Analyst' } })] }],
    });
    const user = userEvent.setup();
    renderApp('/seeker/applications');

    const active = await screen.findByRole('link', { name: 'Senior React Developer' });
    expect(active).toHaveAttribute('href', '/seeker/applications/501');
    expect(screen.queryByText('Data Analyst')).not.toBeInTheDocument();
    // Active rows show the four-step bar.
    const row = active.closest('li');
    expect(within(within(row).getByRole('list', { name: 'Application progress' })).getByText('Interview').closest('li')).toHaveAttribute('aria-current', 'step');

    await user.click(screen.getByRole('tab', { name: /Closed/ }));
    const closed = screen.getByRole('link', { name: 'Data Analyst' }).closest('li');
    // Closed rows show where it ended instead.
    expect(within(closed).getByText('Not selected')).toBeInTheDocument();
    expect(within(closed).queryByRole('list', { name: 'Application progress' })).not.toBeInTheDocument();
  });

  it('shows the timeline with employer messages and withdraws after confirming', async () => {
    const api = mockApi({
      ...asSeeker,
      'GET seeker/applications/501': [200, { data: makeApplication() }],
      'PATCH seeker/applications/501/withdraw': [200, { data: makeApplication({ status: 'withdrawn', status_label: 'Withdrawn', can_withdraw: false, events: [event(4, 'withdrawn', 'Withdrawn'), ...makeApplication().events] }) }],
    });
    const user = userEvent.setup();
    setViewport(DESKTOP); // Applications is in the rail on desktop (under Me on phones)
    renderApp('/seeker/applications/501');

    const timeline = await screen.findByRole('list', { name: 'Application history' });
    // The four-step bar sits above the history.
    const progress = screen.getByRole('list', { name: 'Application progress' });
    expect(progress.compareDocumentPosition(timeline) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    // The detail page belongs to the Applications section, for screen readers too.
    const sections = screen.getByRole('navigation', { name: 'Main' });
    expect(within(sections).getByRole('link', { name: 'Applications' })).toHaveAttribute('aria-current', 'page');
    expect(within(timeline).getByText('Panel on 12 Dec')).toBeInTheDocument();
    expect(within(timeline).getAllByRole('listitem')[0]).toHaveAttribute('aria-current', 'step');

    await user.click(screen.getByRole('button', { name: 'Withdraw application' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Withdraw' }));

    await waitFor(() => expect(requestsTo(api, 'PATCH', 'seeker/applications/501/withdraw')).toHaveLength(1));
    expect(await screen.findByText('Application withdrawn.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Withdraw application' })).not.toBeInTheDocument();
  });

  it('manages resumes: make default and delete', async () => {
    const api = mockApi({
      ...asSeeker,
      'GET seeker/resumes': [200, { data: RESUMES, meta: { max: 5 } }],
      'GET seeker/resumes/12/download': [200, {}],
      'PATCH seeker/resumes/12': [200, { data: { ...RESUMES[1], is_default: true } }],
      'DELETE seeker/resumes/12': [204, null],
    });
    const user = userEvent.setup();
    renderApp('/seeker/resumes');

    expect(await screen.findByText('Frontend CV')).toBeInTheDocument();
    expect(screen.getByText(/asha\.pdf · PDF · 117 KB/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Actions for Design CV' }));
    await user.click(screen.getByRole('menuitem', { name: 'Download' }));
    await waitFor(() => expect(requestsTo(api, 'GET', 'seeker/resumes/12/download')).toHaveLength(1));
    await user.click(screen.getByRole('button', { name: 'Actions for Design CV' }));
    await user.click(screen.getByRole('menuitem', { name: 'Make default' }));
    await waitFor(() => expect(sentBody(api, 'PATCH', 'seeker/resumes/12')).toEqual({ is_default: true }));

    await user.click(screen.getByRole('button', { name: 'Actions for Design CV' }));
    await user.click(screen.getByRole('menuitem', { name: 'Delete' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete resume' }));
    await waitFor(() => expect(requestsTo(api, 'DELETE', 'seeker/resumes/12')).toHaveLength(1));
  });

  it('keeps the delete dialog open when deleting fails', async () => {
    mockApi({
      ...asSeeker,
      'GET seeker/resumes': [200, { data: RESUMES, meta: { max: 5 } }],
      'DELETE seeker/resumes/12': [500, { message: 'Server error' }],
    });
    const user = userEvent.setup();
    renderApp('/seeker/resumes');

    await user.click(await screen.findByRole('button', { name: 'Actions for Design CV' }));
    await user.click(screen.getByRole('menuitem', { name: 'Delete' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete resume' }));

    expect(await screen.findByText('Server error')).toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: /Delete “Design CV”/ })).toBeInTheDocument();
  });
});

describe('loading errors offer a retry (applications)', () => {
  it('on a job seeker application', async () => {
    mockApi({ ...asSeeker, 'GET seeker/applications/501': failOnce([200, { data: makeApplication() }]) });
    const user = userEvent.setup();
    renderApp('/seeker/applications/501');

    await user.click(await screen.findByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Senior React Developer' })).toBeInTheDocument();
  });
});

describe('employer applicant screens', () => {
  const applicant = (overrides = {}) => ({
    id: 501,
    status: 'submitted',
    status_label: 'Applied',
    can_change_status: true,
    job: { id: 101, title: 'Senior React Developer' },
    applicant: { name: 'Asha Verma', email: 'asha@example.com' },
    resume_original_name: 'asha.pdf',
    has_cover_letter: true,
    cover_letter: 'I build dashboards.',
    employer_notes: null,
    events: [event(1, 'submitted', 'Applied')],
    applied_at: '2026-12-01T10:00:00Z',
    updated_at: '2026-12-01T10:00:00Z',
    ...overrides,
  });

  it('lists applicants with stage tabs and moves one to another stage', async () => {
    const api = mockApi({
      ...asEmployer,
      'GET employer/jobs/101/applications': [200, {
        data: [applicant(), applicant({ id: 502, applicant: { name: 'Vikram Rao', email: 'v@example.com' }, status: 'withdrawn', status_label: 'Withdrawn', can_change_status: false })],
        meta: {
          job: { id: 101, title: 'Senior React Developer', status: 'published' },
          counts: { all: 2, submitted: 1, reviewing: 0, interview: 0, rejected: 0, withdrawn: 1 },
          statuses: [...REFERENCE_DATA.application_statuses, { value: 'withdrawn', label: 'Withdrawn' }],
        },
      }],
      'PATCH employer/applications/501/status': [200, { data: applicant({ status: 'reviewing', status_label: 'Under review' }) }],
    });
    const user = userEvent.setup();
    localStorage.setItem('rolespire.applicants.view', 'list'); // this test is about the list
    renderApp('/employer/jobs/101/applicants');

    expect(await screen.findByRole('heading', { level: 1, name: 'Senior React Developer' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /All/ })).toHaveAttribute('aria-selected', 'true');
    expect(screen.queryByRole('tab', { name: /Interview/ })).not.toBeInTheDocument(); // nobody there

    // A withdrawn applicant can't be moved.
    expect(screen.queryByRole('combobox', { name: 'Stage for Vikram Rao' })).not.toBeInTheDocument();

    // Picking a stage (or arrowing through the list) only drafts it; "Move" commits.
    await user.selectOptions(await screen.findByRole('combobox', { name: 'Stage for Asha Verma' }), 'reviewing');
    expect(requestsTo(api, 'PATCH', 'employer/applications/501/status')).toHaveLength(0);
    await user.click(screen.getByRole('button', { name: 'Move Asha Verma to Under review' }));
    await waitFor(() => expect(sentBody(api, 'PATCH', 'employer/applications/501/status')).toEqual({ status: 'reviewing', note: null }));
    expect(await screen.findByText('Asha Verma: Under review')).toBeInTheDocument();
  });

  it('offers a retry when an applicant fails to load', async () => {
    mockApi({ ...asEmployer, 'GET employer/applications/501': failOnce([200, { data: applicant() }]) });
    const user = userEvent.setup();
    renderApp('/employer/applicants/501');

    await user.click(await screen.findByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Asha Verma' })).toBeInTheDocument();
  });

  it('shows the application with a message on stage change and private notes', async () => {
    const api = mockApi({
      ...asEmployer,
      'GET employer/applications/501': [200, { data: applicant() }],
      'PATCH employer/applications/501/status': [200, { data: applicant({ status: 'interview', status_label: 'Interview', updated_at: '2026-12-06T10:00:00Z', events: [event(2, 'interview', 'Interview', 'Panel on 12 Dec'), event(1, 'submitted', 'Applied')] }) }],
      'PATCH employer/applications/501': [200, { data: applicant({ employer_notes: 'Strong React' }) }],
    });
    const user = userEvent.setup();
    renderApp('/employer/applicants/501');

    expect(await screen.findByRole('heading', { level: 1, name: 'Asha Verma' })).toBeInTheDocument();
    expect(screen.getByText('I build dashboards.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Download' }));
    // The file is gone: a clear message, not a raw error page.
    expect(await screen.findByText('This file is no longer available.')).toBeInTheDocument();
    expect(requestsTo(api, 'GET', 'employer/applications/501/resume')).toHaveLength(1);

    // Notes typed but not yet saved survive a stage change.
    await user.type(screen.getByLabelText(/Private notes/), 'Strong React');

    await screen.findByRole('option', { name: 'Interview' });
    await user.selectOptions(screen.getByRole('combobox', { name: 'Stage' }), 'interview');
    await user.type(screen.getByLabelText(/Message to the applicant/), 'Panel on 12 Dec');
    await user.click(screen.getByRole('button', { name: 'Update stage' }));
    await waitFor(() => expect(sentBody(api, 'PATCH', 'employer/applications/501/status')).toEqual({ status: 'interview', note: 'Panel on 12 Dec' }));
    expect(await within(screen.getByRole('list', { name: 'Application history' })).findByText('Panel on 12 Dec')).toBeInTheDocument();

    expect(screen.getByLabelText(/Private notes/)).toHaveValue('Strong React');
    await user.click(screen.getByRole('button', { name: 'Save notes' }));
    await waitFor(() => expect(sentBody(api, 'PATCH', 'employer/applications/501')).toEqual({ employer_notes: 'Strong React' }));
  });
});
