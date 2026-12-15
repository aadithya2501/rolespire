import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { dashboardPath } from '@/features/auth/roles';
import { REFERENCE_DATA } from '@/test/fixtures';
import { mockApi, requestsTo, SEEKER, sentBody } from '@/test/http';
import { renderApp } from '@/test/renderApp';
import { DESKTOP, PHONE, setViewport } from '@/test/viewport';

const ADMIN = { ...SEEKER, id: 9, name: 'Aadi', email: 'aadi@example.com', role: 'admin', role_label: 'Admin' };
const HOUR_AGO = new Date(Date.now() - 3600_000).toISOString();

const row = (id, title, overrides = {}) => ({
  job: { id, title, slug: `job-${id}`, company_name: 'QuickHire Solutions', location: 'Remote' },
  status: 'published',
  moderation: null,
  moderated_at: null,
  open_reports: 1,
  reasons: [{ reason: 'spam', label: 'Spam or duplicate', count: 1 }],
  latest_report_at: HOUR_AGO,
  ...overrides,
});

const QUEUE = {
  data: [
    row(7, 'Data Entry Operator', {
      moderation: 'held',
      open_reports: 3,
      reasons: [{ reason: 'asks_money', label: 'Asks for money or fees', count: 3 }],
    }),
    row(8, 'Senior Accountant', { open_reports: 2 }),
  ],
  meta: { current_page: 1, last_page: 1, total: 2, open_jobs: 2, held_jobs: 1 },
};

const review = (overrides = {}) => ({
  data: {
    job: {
      id: 7,
      slug: 'job-7',
      title: 'Data Entry Operator',
      company: { name: 'QuickHire Solutions', slug: 'quickhire' },
      salary: { min: 45000, max: 45000, currency: 'INR', period: 'month' },
      description: '<p>Pay a one-time registration fee of ₹1,999 to start.</p>',
      work_mode_label: 'Remote',
      status: 'published',
      status_label: 'Published',
      moderation: 'held',
      moderation_label: 'Under review',
      moderation_reason: null,
      applications_count: 4,
      ...overrides,
    },
    employer: {
      id: 21,
      name: 'Ravi K.',
      email: 'ravi@quickhire.example',
      joined_at: HOUR_AGO,
      email_confirmed: true,
      suspended: false,
      company: { id: 5, name: 'QuickHire Solutions', slug: 'quickhire' },
      other_listings: [{ id: 9, title: 'Back Office Executive', status: 'published', moderation: null }],
    },
    reports: [
      { id: 1, reason: 'asks_money', label: 'Asks for money or fees', note: 'They asked me to pay ₹1,999.', status: 'open', created_at: HOUR_AGO },
      { id: 2, reason: 'asks_money', label: 'Asks for money or fees', note: null, status: 'open', created_at: HOUR_AGO },
    ],
    history: [
      {
        id: 3,
        action: 'held',
        action_label: 'Held',
        admin: null,
        subject: { type: 'job', id: 7, label: 'Data Entry Operator', detail: 'QuickHire Solutions' },
        reason: 'Held after 3 reports',
        created_at: HOUR_AGO,
      },
    ],
  },
});

const ACCOUNTS = {
  data: [
    {
      id: 21,
      name: 'Ravi K.',
      email: 'ravi@quickhire.example',
      role: 'employer',
      role_label: 'Employer',
      joined_at: HOUR_AGO,
      email_confirmed: true,
      suspended: false,
      company: { id: 5, name: 'QuickHire Solutions', slug: 'quickhire' },
      listings: { total: 3, live: 1 },
    },
    {
      id: 9,
      name: 'Aadi',
      email: 'aadi@example.com',
      role: 'admin',
      role_label: 'Admin',
      joined_at: HOUR_AGO,
      email_confirmed: true,
      suspended: false,
      company: null,
      listings: null,
    },
  ],
  meta: { current_page: 1, last_page: 1, total: 2 },
};

const ACTIVITY = {
  data: [
    {
      id: 2,
      action: 'suspended',
      action_label: 'Suspended',
      admin: { id: 9, name: 'Aadi' },
      subject: { type: 'account', id: 21, label: 'Ravi K.', detail: 'QuickHire Solutions' },
      reason: 'Posts fee-taking listings.',
      created_at: HOUR_AGO,
    },
    {
      id: 1,
      action: 'held',
      action_label: 'Held',
      admin: null,
      subject: { type: 'job', id: 7, label: 'Data Entry Operator', detail: 'QuickHire Solutions' },
      reason: 'Held after 3 reports',
      created_at: HOUR_AGO,
    },
  ],
  meta: {
    current_page: 1,
    last_page: 1,
    total: 2,
    actions: [
      { value: 'held', label: 'Held' },
      { value: 'suspended', label: 'Suspended' },
    ],
    admins: [{ id: 9, name: 'Aadi' }],
  },
};

function setup(handlers = {}, { me = ADMIN, width = DESKTOP } = {}) {
  setViewport(width);
  return mockApi({
    'GET auth/me': [200, { data: me }],
    'GET reference-data': [200, { data: REFERENCE_DATA }],
    'GET admin/reports': [200, QUEUE],
    'GET admin/jobs/7': [200, review()],
    'GET admin/accounts': [200, ACCOUNTS],
    'GET admin/activity': [200, ACTIVITY],
    ...handlers,
  });
}

describe('admin area', () => {
  it('is an admin’s home', () => {
    expect(dashboardPath('admin')).toBe('/admin');
  });

  it('is only for admins', async () => {
    setup({ 'GET seeker/overview': [200, { data: {} }] }, { me: SEEKER });
    const router = renderApp('/admin');

    await waitFor(() => expect(router.state.location.pathname).toBe('/seeker'));
    expect(screen.queryByRole('heading', { name: 'Reports' })).not.toBeInTheDocument();
  });

  it('lists reported jobs, held first, with counts, reasons and state', async () => {
    setup();
    renderApp('/admin');

    expect(await screen.findByRole('heading', { level: 1, name: 'Reports' })).toBeInTheDocument();
    await screen.findByText('Asks for money or fees ×3');
    const rows = screen.getAllByRole('listitem').filter((item) => item.textContent.includes('Review'));
    expect(rows[0]).toHaveTextContent('Data Entry Operator');
    expect(rows[0]).toHaveTextContent('3 reports');
    expect(rows[0]).toHaveTextContent('Asks for money or fees ×3');
    expect(rows[0]).toHaveTextContent('Held · hidden');
    expect(rows[1]).toHaveTextContent('Senior Accountant');
    expect(rows[1]).toHaveTextContent('Live');
    expect(within(rows[0]).getByRole('link', { name: /Review/ })).toHaveAttribute('href', '/admin/jobs/7');

    // The rail says how many jobs are waiting.
    const nav = screen.getByRole('navigation', { name: 'Main' });
    expect(await within(nav).findByRole('link', { name: /Reports.*2 waiting/ })).toBeInTheDocument();
    expect(within(nav).getByRole('link', { name: 'Accounts' })).toHaveAttribute('href', '/admin/accounts');
    expect(within(nav).getByRole('link', { name: 'Activity' })).toHaveAttribute('href', '/admin/activity');
  });

  it('switches to dismissed and removed jobs', async () => {
    const user = userEvent.setup();
    const fetchMock = setup();
    renderApp('/admin');

    await user.click(await screen.findByRole('tab', { name: 'Removed' }));
    await waitFor(() =>
      expect(requestsTo(fetchMock, 'GET', 'admin/reports').at(-1).searchParams.get('state')).toBe('removed'),
    );
  });

  it('shows the listing, who posted it and the reports, without who sent them', async () => {
    setup();
    renderApp('/admin/jobs/7');

    expect(await screen.findByRole('heading', { level: 1, name: 'Data Entry Operator' })).toBeInTheDocument();
    expect(screen.getByText('Held · hidden from job seekers')).toBeInTheDocument();
    expect(screen.getByText(/Pay a one-time registration fee/)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: '2 open reports' })).toBeInTheDocument();
    expect(screen.getByText('“They asked me to pay ₹1,999.”')).toBeInTheDocument();
    expect(screen.getByText('Ravi K.')).toBeInTheDocument();
    expect(screen.getByText('Held after 3 reports')).toBeInTheDocument();
    expect(screen.getByText(/Automatic/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Dismiss reports' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Remove listing' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Suspend employer' })).toBeInTheDocument();
  });

  it('asks for a reason before removing, then shows the job as removed', async () => {
    const user = userEvent.setup();
    const fetchMock = setup({
      'POST admin/jobs/7/remove': [200, review({ moderation: 'removed', moderation_label: 'Removed by Rolespire', moderation_reason: 'Asks applicants to pay a registration fee.' })],
    });
    renderApp('/admin/jobs/7');

    await user.click(await screen.findByRole('button', { name: 'Remove listing' }));
    let dialog = await screen.findByRole('dialog', { name: 'Remove this listing?' });
    expect(dialog).toHaveTextContent('Its 4 applicants see a warning');
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(screen.getByRole('button', { name: 'Remove listing' })).toHaveFocus();
    await user.click(screen.getByRole('button', { name: 'Remove listing' }));
    dialog = await screen.findByRole('dialog', { name: 'Remove this listing?' });
    await user.type(within(dialog).getByLabelText(/Reason/), 'Too short');
    await user.click(within(dialog).getByRole('button', { name: 'Remove listing' }));
    expect(within(dialog).getByText('Give a reason of at least 10 characters.')).toBeInTheDocument();
    expect(requestsTo(fetchMock, 'POST', 'admin/jobs/7/remove')).toHaveLength(0);

    await user.clear(within(dialog).getByLabelText(/Reason/));
    await user.type(within(dialog).getByLabelText(/Reason/), 'Asks applicants to pay a registration fee.');
    await user.click(within(dialog).getByRole('button', { name: 'Remove listing' }));

    expect(await screen.findByText('Removed by Rolespire')).toBeInTheDocument();
    // Its button went away with the dialog, so focus goes to the page heading, not the top of the page.
    expect(screen.getByRole('heading', { level: 1, name: 'Data Entry Operator' })).toHaveFocus();
    expect(sentBody(fetchMock, 'POST', 'admin/jobs/7/remove')).toEqual({ reason: 'Asks applicants to pay a registration fee.' });
    expect(screen.getByRole('button', { name: 'Restore listing' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Remove listing' })).not.toBeInTheDocument();
  });

  it('suspends the employer from the review page', async () => {
    const user = userEvent.setup();
    let suspended = false;
    const fetchMock = setup({
      'GET admin/jobs/7': () => {
        const page = review();
        page.data.employer.suspended = suspended;
        return [200, page];
      },
      'POST admin/accounts/21/suspend': () => {
        suspended = true;
        return [200, { data: { ...ACCOUNTS.data[0], suspended: true } }];
      },
    });
    renderApp('/admin/jobs/7');

    await user.click(await screen.findByRole('button', { name: 'Suspend employer' }));
    const dialog = await screen.findByRole('dialog', { name: 'Suspend Ravi K.?' });
    await user.type(within(dialog).getByLabelText(/Reason/), 'Posts fee-taking listings.');
    await user.click(within(dialog).getByRole('button', { name: 'Suspend' }));

    await waitFor(() => expect(sentBody(fetchMock, 'POST', 'admin/accounts/21/suspend')).toEqual({ reason: 'Posts fee-taking listings.' }));
    expect(await screen.findByText('Suspended')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Restore employer' })).toBeInTheDocument();
  });

  it('finds accounts and suspends or restores them, but never an admin', async () => {
    const user = userEvent.setup();
    const fetchMock = setup({ 'POST admin/accounts/21/suspend': [200, { data: { ...ACCOUNTS.data[0], suspended: true } }] });
    renderApp('/admin/accounts');

    expect(await screen.findByRole('heading', { level: 1, name: 'Accounts' })).toBeInTheDocument();
    await user.type(screen.getByRole('searchbox', { name: 'Search accounts' }), 'ravi');
    await waitFor(() => expect(requestsTo(fetchMock, 'GET', 'admin/accounts').at(-1).searchParams.get('q')).toBe('ravi'));

    const ravi = screen.getByRole('row', { name: /Ravi K\./ });
    expect(ravi).toHaveTextContent('QuickHire Solutions');
    expect(within(screen.getByRole('row', { name: /Aadi/ })).queryByRole('button')).not.toBeInTheDocument();

    await user.click(within(ravi).getByRole('button', { name: 'Suspend' }));
    const dialog = await screen.findByRole('dialog', { name: 'Suspend Ravi K.?' });
    await user.type(within(dialog).getByLabelText(/Reason/), 'Posts fee-taking listings.');
    await user.click(within(dialog).getByRole('button', { name: 'Suspend' }));

    await waitFor(() => expect(within(screen.getByRole('row', { name: /Ravi K\./ })).getByText('Suspended')).toBeInTheDocument());
    expect(within(screen.getByRole('row', { name: /Ravi K\./ })).getByRole('button', { name: 'Restore' })).toBeInTheDocument();
  });

  it('lists the activity, newest first, and filters it', async () => {
    const user = userEvent.setup();
    const fetchMock = setup();
    renderApp('/admin/activity');

    expect(await screen.findByRole('heading', { level: 1, name: 'Activity' })).toBeInTheDocument();
    await screen.findByText('“Posts fee-taking listings.”');
    const rows = screen.getAllByRole('row').slice(1);
    expect(rows[0]).toHaveTextContent('Suspended');
    expect(rows[0]).toHaveTextContent('Ravi K.');
    expect(rows[0]).toHaveTextContent('“Posts fee-taking listings.”');
    expect(rows[0]).toHaveTextContent('Aadi');
    expect(rows[1]).toHaveTextContent('Automatic');
    expect(within(rows[1]).getByRole('link', { name: 'Data Entry Operator' })).toHaveAttribute('href', '/admin/jobs/7');

    await user.selectOptions(screen.getByLabelText('Action'), 'suspended');
    await waitFor(() => expect(requestsTo(fetchMock, 'GET', 'admin/activity').at(-1).searchParams.get('action')).toBe('suspended'));
  });

  it('gives admins their own tabs on phones', async () => {
    setup({}, { width: PHONE });
    renderApp('/admin');

    const tabs = await screen.findByRole('navigation', { name: 'Main' });
    expect(within(tabs).getByRole('link', { name: /Reports/ })).toBeInTheDocument();
    expect(within(tabs).getByRole('link', { name: 'Accounts' })).toBeInTheDocument();
    expect(within(tabs).getByRole('link', { name: 'Activity' })).toBeInTheDocument();
  });
});
