import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { COMPANY, jobsPage, REFERENCE_DATA } from '@/test/fixtures';
import { EMPLOYER, mockApi, requestsTo, SEEKER, sentBody } from '@/test/http';
import { renderApp } from '@/test/renderApp';

const ADMIN = { ...SEEKER, id: 9, name: 'Aadi', role: 'admin', role_label: 'Admin' };

function setup(me = SEEKER, extra = {}) {
  return mockApi({
    'GET auth/me': [200, { data: me }],
    'GET reference-data': [200, { data: REFERENCE_DATA }],
    'GET account/notifications': [200, { data: [] }],
    'GET employer/company': [200, { data: COMPANY }],
    'GET employer/jobs': [200, jobsPage([], { all: 4 })],
    'GET admin/reports': [200, { data: [], meta: { open_jobs: 0 } }],
    ...extra,
  });
}

describe('your data', () => {
  it('downloads the data as a file', async () => {
    const user = userEvent.setup();
    const fetchMock = setup(SEEKER, {
      'GET account/data': () => [200, { zip: true }],
    });
    URL.createObjectURL = vi.fn(() => 'blob:data');
    renderApp('/account');

    await user.click(await screen.findByRole('button', { name: 'Download your data' }));

    await waitFor(() => expect(requestsTo(fetchMock, 'GET', 'account/data')).toHaveLength(1));
  });

  it('asks for the password and says what will happen before deleting', async () => {
    const user = userEvent.setup();
    setup(SEEKER, {
      'DELETE account': [422, { message: 'That password isn’t right.', errors: { password: ['That password isn’t right.'] } }],
    });
    renderApp('/account');

    await user.click(await screen.findByRole('button', { name: 'Delete account' }));
    const dialog = await screen.findByRole('dialog', { name: 'Delete your account?' });
    expect(dialog).toHaveTextContent(
      'Your profile, resumes, saved jobs and settings are erased. Employers you applied to keep only a “Deleted applicant” entry with the stage and dates.',
    );
    expect(dialog).toHaveTextContent('This can’t be undone. Download your data first if you want a copy.');

    await user.click(within(dialog).getByRole('button', { name: 'Delete my account' }));
    expect(within(dialog).getByText('Enter your password.')).toBeInTheDocument();

    await user.type(within(dialog).getByLabelText('Your password'), 'Wrong123');
    await user.click(within(dialog).getByRole('button', { name: 'Delete my account' }));
    expect(await within(dialog).findByText('That password isn’t right.')).toBeInTheDocument();
  });

  it('tells an employer their company page and listings go too', async () => {
    const user = userEvent.setup();
    setup(EMPLOYER);
    renderApp('/account');

    await user.click(await screen.findByRole('button', { name: 'Delete account' }));
    const dialog = await screen.findByRole('dialog', { name: 'Delete your account?' });
    expect(await within(dialog).findByText(/Your company page and all 4 listings are taken down for good/)).toBeInTheDocument();
    expect(dialog).toHaveTextContent('the resumes people sent you are erased. People who applied keep their own record of having applied.');
  });

  it('after deleting, the person is signed out on the home page', async () => {
    const user = userEvent.setup();
    const fetchMock = setup(SEEKER, { 'DELETE account': [204, null], 'GET jobs': [200, { data: [], meta: { total: 0 } }] });
    const router = renderApp('/account');
    const visited = [];
    router.subscribe((state) => visited.push(state.location.pathname));

    await user.click(await screen.findByRole('button', { name: 'Delete account' }));
    const dialog = await screen.findByRole('dialog', { name: 'Delete your account?' });
    await user.type(within(dialog).getByLabelText('Your password'), 'Password1');
    await user.click(within(dialog).getByRole('button', { name: 'Delete my account' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
    expect(visited).not.toContain('/login'); // never bounced to sign in on the way out
    expect(sentBody(fetchMock, 'DELETE', 'account')).toEqual({ password: 'Password1' });
    expect(await screen.findByText('Your account has been deleted. We’ve emailed you a confirmation.')).toBeInTheDocument();
    expect(await screen.findByRole('link', { name: /Sign in/ })).toBeInTheDocument(); // a guest now
    expect(requestsTo(fetchMock, 'POST', 'auth/logout')).toHaveLength(0);
  });

  it('gives admins the download but not the delete button', async () => {
    setup(ADMIN);
    renderApp('/account');

    expect(await screen.findByRole('button', { name: 'Download your data' })).toBeInTheDocument();
    expect(screen.getByText('Admin accounts can’t be deleted here.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Delete account' })).not.toBeInTheDocument();
  });
});
