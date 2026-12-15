import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { COMPANY, jobsPage, makeJob, REFERENCE_DATA } from '@/test/fixtures';
import { EMPLOYER, mockApi, SEEKER, UNAUTHENTICATED } from '@/test/http';
import { renderApp } from '@/test/renderApp';
import { DESKTOP, setViewport } from '@/test/viewport';

const reference = [200, { data: { ...REFERENCE_DATA, support_email: 'support@rolespire.in' } }];
const asEmployer = { 'GET auth/me': [200, { data: EMPLOYER }], 'GET reference-data': reference, 'GET employer/company': [200, { data: COMPANY }] };

const REMOVED = makeJob({
  id: 51,
  title: 'Data Entry Operator',
  status: 'published',
  status_label: 'Published',
  allowed_transitions: ['archived'],
  can_delete: false,
  moderation: 'removed',
  moderation_label: 'Removed by Rolespire',
  moderation_reason: 'Asks applicants to pay a registration fee.',
  applications_count: 4,
});
const HELD = makeJob({
  id: 52,
  title: 'Back Office Executive',
  status: 'published',
  status_label: 'Published',
  allowed_transitions: [],
  can_delete: false,
  moderation: 'held',
  moderation_label: 'Under review',
  moderation_reason: null,
});

describe('moderation as employers see it', () => {
  it('shows removed and under-review listings, with the reason and where to write', async () => {
    setViewport(DESKTOP);
    mockApi({ ...asEmployer, 'GET employer/jobs': [200, jobsPage([REMOVED, HELD])] });
    renderApp('/employer/jobs');

    const removed = (await screen.findByText('Data Entry Operator')).closest('li');
    expect(within(removed).getByText('Removed by Rolespire')).toBeInTheDocument();
    expect(removed).toHaveTextContent('Rolespire removed this listing: “Asks applicants to pay a registration fee.”');
    expect(removed).toHaveTextContent('support@rolespire.in');
    expect(removed).not.toHaveTextContent('”.'); // the reason's own full stop ends the quote
    expect(removed).not.toHaveTextContent('Closes'); // not live, so no closing date
    // Its applicants are closed, and it can't be shared: there is no public page.
    expect(within(removed).queryByRole('link', { name: /applicants for/ })).not.toBeInTheDocument();
    expect(within(removed).queryByRole('button', { name: /Share/ })).not.toBeInTheDocument();

    const held = screen.getByText('Back Office Executive').closest('li');
    expect(within(held).getByText('Under review')).toBeInTheDocument();
  });

  it('offers only archiving for a removed listing, and nothing for a held one', async () => {
    const user = userEvent.setup();
    setViewport(DESKTOP);
    mockApi({ ...asEmployer, 'GET employer/jobs': [200, jobsPage([REMOVED, HELD])] });
    renderApp('/employer/jobs');

    await user.click(await screen.findByRole('button', { name: 'Actions for Data Entry Operator' }));
    const items = screen.getAllByRole('menuitem').map((item) => item.textContent);
    expect(items).toEqual(['Archive']);
    await user.keyboard('{Escape}');

    expect(screen.queryByRole('button', { name: 'Actions for Back Office Executive' })).not.toBeInTheDocument();
  });

  it('locks the editor of a held or removed listing', async () => {
    setViewport(DESKTOP);
    mockApi({ ...asEmployer, 'GET employer/jobs/52': [200, { data: HELD }] });
    renderApp('/employer/jobs/52/edit');

    expect(await screen.findByText('Rolespire is checking this listing after reports. You can’t change it until then.')).toBeInTheDocument();
    expect(screen.getByLabelText(/Job title/)).toBeDisabled();
    expect(screen.queryByRole('button', { name: /Save/ })).not.toBeInTheDocument();
  });
});

describe('moderation as applicants see it', () => {
  it('warns the applicants of a removed listing never to pay', async () => {
    mockApi({
      'GET auth/me': [200, { data: SEEKER }],
      'GET reference-data': reference,
      'GET seeker/applications/501': [
        200,
        {
          data: {
            id: 501,
            status: 'submitted',
            status_label: 'Applied',
            can_withdraw: true,
            job: { id: 51, slug: 'data-entry', title: 'Data Entry Operator', company_name: 'QuickHire', is_open: false },
            job_removed: true,
            resume_original_name: 'asha.pdf',
            cover_letter: null,
            events: [{ id: 1, status: 'submitted', status_label: 'Applied', note: null, created_at: '2026-12-01T10:00:00Z' }],
            applied_at: '2026-12-01T10:00:00Z',
            updated_at: '2026-12-01T10:00:00Z',
          },
        },
      ],
    });
    renderApp('/seeker/applications/501');

    expect(await screen.findByText('Rolespire removed this listing.')).toBeInTheDocument();
    expect(screen.getByText(/Never pay to apply for a job\. If you paid anyone, contact your bank and report it at cybercrime\.gov\.in\./)).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'View job' })).not.toBeInTheDocument();
  });
});

describe('a suspended account', () => {
  it('sees why it can’t sign in', async () => {
    const user = userEvent.setup();
    const message = 'This account is suspended. If you think this is a mistake, write to support@rolespire.in.';
    mockApi({
      'GET auth/me': UNAUTHENTICATED,
      'GET reference-data': reference,
      'POST auth/login': [422, { message, errors: { account: [message] } }],
    });
    renderApp('/login');

    await user.type(await screen.findByLabelText('Email'), 'ravi@quickhire.example');
    await user.type(screen.getByLabelText('Password'), 'Password1');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(message);
  });
});
