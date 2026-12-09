import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { makePublicJob, REFERENCE_DATA, searchPage } from '@/test/fixtures';
import { EMPLOYER, mockApi, requestsTo, SEEKER } from '@/test/http';
import { renderApp } from '@/test/renderApp';
import { filenameFrom } from '@/lib/download';

const reference = { 'GET reference-data': [200, { data: REFERENCE_DATA }] };
const JOB = makePublicJob();

/** Holds back responses matching `match(url, init)` (or containing a string) until release() is called. */
function holdBack(match) {
  const matches = typeof match === 'function' ? match : (url) => url.includes(match);
  const inner = globalThis.fetch;
  let release;
  const gate = new Promise((resolve) => {
    release = resolve;
  });
  vi.stubGlobal('fetch', async (input, init) => {
    const response = await inner(input, init);
    if (matches(String(input), init ?? {})) await gate;
    return response;
  });
  return () => release();
}

describe('phase 6 review fixes', () => {
  it('keeps a click made while saved jobs are still loading', async () => {
    mockApi({
      ...reference,
      'GET auth/me': [200, { data: SEEKER }],
      'GET jobs': [200, searchPage([JOB], { total: 1 })],
      'GET seeker/saved-jobs': [200, { data: [] }],
      [`PUT seeker/saved-jobs/${JOB.id}`]: [204, null],
    });
    const release = holdBack((url, init) => url.includes('/seeker/saved-jobs') && (init.method ?? 'GET') === 'GET');
    const user = userEvent.setup();
    renderApp('/jobs');

    const button = await screen.findByRole('button', { name: `Save ${JOB.title}` });
    await user.click(button);
    release(); // the (older) list arrives after the click
    await new Promise((resolve) => setTimeout(resolve, 50));

    expect(screen.getByRole('button', { name: `Save ${JOB.title}` })).toHaveAttribute('aria-pressed', 'true');
  });

  it('ignores clicks while a save is still in flight', async () => {
    const api = mockApi({
      ...reference,
      'GET auth/me': [200, { data: SEEKER }],
      'GET jobs': [200, searchPage([JOB], { total: 1 })],
      'GET seeker/saved-jobs': [200, { data: [] }],
      [`PUT seeker/saved-jobs/${JOB.id}`]: [204, null],
      [`DELETE seeker/saved-jobs/${JOB.id}`]: [204, null],
    });
    const release = holdBack(`saved-jobs/${JOB.id}`);
    const user = userEvent.setup();
    renderApp('/jobs');

    const button = await screen.findByRole('button', { name: `Save ${JOB.title}` });
    await waitFor(() => expect(requestsTo(api, 'GET', 'seeker/saved-jobs')).toHaveLength(1));
    await user.click(button);
    await user.click(button); // double click
    release();

    await waitFor(() => expect(requestsTo(api, 'PUT', `seeker/saved-jobs/${JOB.id}`)).toHaveLength(1));
    expect(requestsTo(api, 'DELETE', `seeker/saved-jobs/${JOB.id}`)).toHaveLength(0);
    expect(button).toHaveAttribute('aria-pressed', 'true');
  });

  it('signs the user out when a download finds the session expired', async () => {
    mockApi({
      ...reference,
      'GET auth/me': [200, { data: EMPLOYER }],
      'GET employer/company': [200, { data: { id: 9, name: 'Kaveri Labs' } }],
      'GET employer/applications/501': [200, { data: {
        id: 501, status: 'submitted', status_label: 'Applied', can_change_status: true,
        job: { id: 41, title: 'Senior React Developer' }, applicant: { name: 'Asha Verma', email: 'asha@example.com' },
        profile: null, resume_original_name: 'cv.pdf', has_cover_letter: false, cover_letter: null, employer_notes: null,
        events: [], applied_at: '2026-12-08T10:00:00Z', updated_at: '2026-12-08T10:00:00Z',
      } }],
      'GET employer/applications/501/resume': [401, { message: 'Unauthenticated.' }],
    });
    const user = userEvent.setup();
    const router = renderApp('/employer/applicants/501');

    await user.click(await screen.findByRole('button', { name: 'Download' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/login'));
  });

  it('reads the UTF-8 file name when the server sends one', () => {
    expect(filenameFrom(`attachment; filename=Asha_CV.pdf; filename*=utf-8''Asha%20CV%20%E2%80%94%202026.pdf`, 'x')).toBe('Asha CV — 2026.pdf');
    expect(filenameFrom('attachment; filename="50%.pdf"', 'x')).toBe('50%.pdf');
    expect(filenameFrom(null, 'fallback.pdf')).toBe('fallback.pdf');
  });

  it('moves focus to the next job after removing one from the saved list', async () => {
    const OTHER = makePublicJob({ id: 102, slug: 'other-102', title: 'Data Analyst' });
    const item = (job) => ({ job, is_available: true, saved_at: '2026-12-09T10:00:00Z', application: null });
    mockApi({
      ...reference,
      'GET auth/me': [200, { data: SEEKER }],
      'GET seeker/saved-jobs': (init, url) => [200, url.searchParams.get('ids') ? { data: [JOB.id, OTHER.id] } : { data: [item(JOB), item(OTHER)], meta: { max: 200 } }],
      [`DELETE seeker/saved-jobs/${JOB.id}`]: [204, null],
    });
    const user = userEvent.setup();
    renderApp('/seeker/saved');

    await user.click(await screen.findByRole('button', { name: `Remove ${JOB.title} from saved jobs` }));

    await waitFor(() => expect(screen.getByRole('button', { name: 'Remove Data Analyst from saved jobs' })).toHaveFocus());
    expect(await screen.findByText(`Removed ${JOB.title} from saved jobs.`)).toBeInTheDocument();
  });
});
