import { cleanup, createEvent, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { COMPANY, REFERENCE_DATA } from '@/test/fixtures';
import { EMPLOYER, mockApi, requestsTo, sentBody } from '@/test/http';
import { renderApp } from '@/test/renderApp';

const STATUSES = [
  { value: 'submitted', label: 'Applied' },
  { value: 'reviewing', label: 'Under review' },
  { value: 'shortlisted', label: 'Shortlisted' },
  { value: 'interview', label: 'Interview' },
  { value: 'offered', label: 'Offered' },
  { value: 'hired', label: 'Hired' },
  { value: 'rejected', label: 'Not selected' },
  { value: 'withdrawn', label: 'Withdrawn' },
];

const applicant = (id, name, status, overrides = {}) => ({
  id,
  status,
  status_label: STATUSES.find((item) => item.value === status).label,
  can_change_status: status !== 'withdrawn',
  job: { id: 101, title: 'Senior React Developer' },
  applicant: { name, email: `${id}@example.com` },
  resume_original_name: 'cv.pdf',
  has_cover_letter: id === 501,
  applied_at: '2026-12-01T10:00:00Z',
  updated_at: '2026-12-01T10:00:00Z',
  ...overrides,
});

const PEOPLE = [applicant(501, 'Asha Verma', 'submitted'), applicant(502, 'Sara Khan', 'interview'), applicant(503, 'Vikram Rao', 'withdrawn')];

function page(people = PEOPLE, total = people.length) {
  return [200, {
    data: people,
    meta: {
      current_page: 1, last_page: 1, per_page: 100, total,
      job: { id: 101, title: 'Senior React Developer', status: 'published' },
      counts: { all: total, submitted: 1, reviewing: 0, shortlisted: 0, interview: 1, offered: 0, hired: 0, rejected: 0, withdrawn: 1 },
      statuses: STATUSES,
    },
  }];
}

const asEmployer = {
  'GET auth/me': [200, { data: EMPLOYER }],
  'GET reference-data': [200, { data: REFERENCE_DATA }],
  'GET employer/company': [200, { data: COMPANY }],
  'GET employer/jobs/101/applications': page(),
};

const column = (name) => screen.getByRole('region', { name: new RegExp(`^${name}`) });

describe('applicant board', () => {
  it('shows one column per stage, loading the whole job at once', async () => {
    const api = mockApi(asEmployer);
    renderApp('/employer/jobs/101/applicants');

    await screen.findByRole('region', { name: /^Interview/ });
    expect(within(column('Interview')).getByRole('link', { name: 'Sara Khan' })).toHaveAttribute('href', '/employer/applicants/502');
    expect(within(column('Applied')).getByText('Cover letter')).toBeInTheDocument();
    expect(requestsTo(api, 'GET', 'employer/jobs/101/applications').at(-1).searchParams.get('per_page')).toBe('100');
  });

  it('moves a card from its menu after confirming, with a message', async () => {
    const api = mockApi({
      ...asEmployer,
      'PATCH employer/applications/501/status': [200, { data: applicant(501, 'Asha Verma', 'interview') }],
    });
    const user = userEvent.setup();
    renderApp('/employer/jobs/101/applicants');

    await user.click(await screen.findByRole('button', { name: 'Move Asha Verma to…' }));
    await user.click(screen.getByRole('menuitem', { name: 'Interview' }));

    const dialog = screen.getByRole('dialog', { name: 'Move Asha Verma to Interview?' });
    await user.type(within(dialog).getByLabelText(/Message to the applicant/), 'Panel on 12 Dec');
    await user.click(within(dialog).getByRole('button', { name: 'Move' }));

    await waitFor(() => expect(sentBody(api, 'PATCH', 'employer/applications/501/status')).toEqual({ status: 'interview', note: 'Panel on 12 Dec' }));
    expect(within(column('Interview')).getByRole('link', { name: 'Asha Verma' })).toBeInTheDocument();
  });

  it('keeps keyboard focus on the card after it moves', async () => {
    mockApi({ ...asEmployer, 'PATCH employer/applications/501/status': [200, { data: applicant(501, 'Asha Verma', 'interview') }] });
    const user = userEvent.setup();
    renderApp('/employer/jobs/101/applicants');

    await user.click(await screen.findByRole('button', { name: 'Move Asha Verma to…' }));
    await user.click(screen.getByRole('menuitem', { name: 'Interview' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Move' }));

    await waitFor(() => expect(within(column('Interview')).getByRole('button', { name: 'Move Asha Verma to…' })).toHaveFocus());
  });

  it('sends nothing when the move is cancelled', async () => {
    const api = mockApi(asEmployer);
    const user = userEvent.setup();
    renderApp('/employer/jobs/101/applicants');

    await user.click(await screen.findByRole('button', { name: 'Move Asha Verma to…' }));
    await user.click(screen.getByRole('menuitem', { name: 'Interview' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancel' }));

    expect(requestsTo(api, 'PATCH', 'employer/applications/501/status')).toHaveLength(0);
    expect(within(column('Applied')).getByRole('link', { name: 'Asha Verma' })).toBeInTheDocument();
  });

  it('asks the same question when a card is dropped on a column', async () => {
    mockApi(asEmployer);
    renderApp('/employer/jobs/101/applicants');

    const card = (await screen.findByRole('link', { name: 'Asha Verma' })).closest('li');
    const data = new Map();
    const dataTransfer = { setData: (type, value) => data.set(type, value), getData: (type) => data.get(type), effectAllowed: '', dropEffect: '' };
    fireEvent.dragStart(card, { dataTransfer });
    const target = column('Interview');
    fireEvent.dragOver(target, { dataTransfer });
    const drop = createEvent.drop(target, { dataTransfer });
    fireEvent(target, drop);

    expect(screen.getByRole('dialog', { name: 'Move Asha Verma to Interview?' })).toBeInTheDocument();
  });

  it('puts the card back and says why when the server refuses', async () => {
    mockApi({
      ...asEmployer,
      'PATCH employer/applications/501/status': [422, { message: 'The applicant withdrew this application, so it can no longer change.' }],
    });
    const user = userEvent.setup();
    renderApp('/employer/jobs/101/applicants');

    await user.click(await screen.findByRole('button', { name: 'Move Asha Verma to…' }));
    await user.click(screen.getByRole('menuitem', { name: 'Interview' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Move' }));

    expect(await screen.findByText('The applicant withdrew this application, so it can no longer change.')).toBeInTheDocument();
    await waitFor(() => expect(within(column('Applied')).getByRole('link', { name: 'Asha Verma' })).toBeInTheDocument());
  });

  it('offers no move for a withdrawn application', async () => {
    mockApi(asEmployer);
    const user = userEvent.setup();
    renderApp('/employer/jobs/101/applicants');

    // Closed applications sit in a collapsed column.
    await user.click(await screen.findByRole('button', { name: /Closed/ }));
    expect(screen.getByRole('link', { name: 'Vikram Rao' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Move Vikram Rao to…' })).not.toBeInTheDocument();
  });

  it('says when the board shows only the first 100', async () => {
    mockApi({ ...asEmployer, 'GET employer/jobs/101/applications': page(PEOPLE, 140) });
    renderApp('/employer/jobs/101/applicants');

    // With a real job this reads "Showing 100 of 140": the board says how many it shows.
    expect(await screen.findByText('Showing 3 of 140. Use List to see everyone.')).toBeInTheDocument();
  });

  it('remembers the List view', async () => {
    mockApi(asEmployer);
    const user = userEvent.setup();
    renderApp('/employer/jobs/101/applicants');

    await user.click(await screen.findByRole('radio', { name: 'List' }));
    expect(await screen.findByRole('combobox', { name: 'Stage for Asha Verma' })).toBeInTheDocument();
    cleanup(); // leave the page, then come back

    renderApp('/employer/jobs/101/applicants');
    expect(await screen.findByRole('radio', { name: 'List' })).toBeChecked();
  });
});
