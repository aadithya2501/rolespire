import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { COMPANY, REFERENCE_DATA } from '@/test/fixtures';
import { EMPLOYER, mockApi, requestsTo } from '@/test/http';
import { renderApp } from '@/test/renderApp';

const row = (id) => ({
  id, status: 'submitted', status_label: 'Applied', can_change_status: true,
  applicant: { name: `Applicant ${id}`, email: `a${id}@example.com` },
  resume_original_name: 'cv.pdf', has_cover_letter: false, cover_letter: null, employer_notes: null,
  applied_at: '2026-12-08T10:00:00Z', updated_at: '2026-12-08T10:00:00Z',
});

describe('applicants for one job', () => {
  it('pages through a long list', async () => {
    const api = mockApi({
      'GET auth/me': [200, { data: EMPLOYER }],
      'GET reference-data': [200, { data: REFERENCE_DATA }],
      'GET employer/company': [200, { data: COMPANY }],
      'GET employer/jobs/41/applications': (init, url) => [200, {
        data: [row(url.searchParams.get('page') === '2' ? 21 : 1)],
        meta: {
          job: { id: 41, title: 'Senior React Developer', status: 'published' },
          counts: { all: 25, submitted: 25 },
          statuses: REFERENCE_DATA.application_statuses,
          current_page: Number(url.searchParams.get('page') ?? 1),
          last_page: 2,
        },
      }],
    });
    const user = userEvent.setup();
    localStorage.setItem('rolespire.applicants.view', 'list'); // paging is a List feature
    const router = renderApp('/employer/jobs/41/applicants');

    expect(await screen.findByRole('link', { name: 'Applicant 1' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /next/i }));

    expect(await screen.findByRole('link', { name: 'Applicant 21' })).toBeInTheDocument();
    expect(router.state.location.search).toBe('?page=2');
    await waitFor(() => expect(requestsTo(api, 'GET', 'employer/jobs/41/applications').at(-1).searchParams.get('page')).toBe('2'));
  });
});
