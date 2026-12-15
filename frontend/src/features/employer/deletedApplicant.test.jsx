import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { COMPANY, REFERENCE_DATA } from '@/test/fixtures';
import { EMPLOYER, mockApi } from '@/test/http';
import { renderApp } from '@/test/renderApp';

const STATUSES = [
  { value: 'submitted', label: 'Applied' },
  { value: 'interview', label: 'Interview' },
  { value: 'withdrawn', label: 'Withdrawn' },
];

const live = {
  id: 501,
  status: 'submitted',
  status_label: 'Applied',
  can_change_status: true,
  job: { id: 101, title: 'Senior React Developer' },
  applicant: { name: 'Asha Verma', email: 'asha@example.com', deleted: false },
  resume_original_name: 'cv.pdf',
  has_cover_letter: false,
  applied_at: '2026-12-01T10:00:00Z',
  updated_at: '2026-12-01T10:00:00Z',
};

// What the API sends for someone who deleted their account (privacy spec §5.6).
const trace = {
  ...live,
  id: 601,
  status: 'interview',
  status_label: 'Interview',
  can_change_status: false,
  applicant: { name: 'Deleted applicant', email: null, deleted: true },
  resume_original_name: null,
  has_cover_letter: false,
  cover_letter: null,
  employer_notes: null,
  profile: null,
  events: [{ id: 1, status: 'interview', status_label: 'Interview', note: null, created_at: '2026-12-05T10:00:00Z' }],
};

const meta = {
  current_page: 1,
  last_page: 1,
  per_page: 100,
  total: 2,
  job: { id: 101, title: 'Senior React Developer', status: 'published' },
  counts: { all: 2, submitted: 1, interview: 1, withdrawn: 0 },
  statuses: STATUSES,
  jobs: [{ id: 101, title: 'Senior React Developer' }],
};

function setup(extra = {}) {
  mockApi({
    'GET auth/me': [200, { data: EMPLOYER }],
    'GET reference-data': [200, { data: REFERENCE_DATA }],
    'GET employer/company': [200, { data: COMPANY }],
    'GET employer/jobs/101/applications': [200, { data: [live, trace], meta }],
    'GET employer/applications': [200, { data: [live, trace], meta }],
    'GET employer/applications/601': [200, { data: trace }],
    ...extra,
  });
}

describe('an applicant who deleted their account', () => {
  it('stays on the board as a card that can’t be moved', async () => {
    setup();
    renderApp('/employer/jobs/101/applicants');
    const card = (await screen.findByRole('link', { name: 'Deleted applicant' })).closest('li');
    expect(card).toHaveAttribute('data-deleted', 'true');
    expect(card).toHaveAttribute('draggable', 'false');
    expect(within(card).queryByRole('button', { name: /Move/ })).not.toBeInTheDocument();
  });

  it('has a detail page that explains, with nothing to download or change', async () => {
    setup();
    renderApp('/employer/applicants/601');

    expect(await screen.findByRole('heading', { level: 1, name: 'Deleted applicant' })).toBeInTheDocument();
    expect(
      screen.getByText('This person deleted their Rolespire account, so their details, resume and cover letter are gone.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('main')).toHaveTextContent('Senior React Developer');
    expect(screen.queryByRole('button', { name: /Download/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /@/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  });

  it('shows no email or resume link in lists', async () => {
    setup();
    renderApp('/employer/applicants');

    const row = (await screen.findByRole('link', { name: 'Deleted applicant' })).closest('li');
    expect(row).not.toHaveTextContent('null');
    expect(row).toHaveTextContent('Applied');
    expect(within(row).queryByRole('button', { name: /Download resume/ })).not.toBeInTheDocument();
    expect(within(row).queryByRole('combobox')).not.toBeInTheDocument();
  });
});
