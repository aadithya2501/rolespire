import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { makePublicJob, REFERENCE_DATA } from '@/test/fixtures';
import { failOnce, mockApi, requestsTo, SEEKER, sentBody, UNAUTHENTICATED } from '@/test/http';
import { renderApp } from '@/test/renderApp';
import { styleBlock } from '@/test/styles';
import { DESKTOP, setViewport } from '@/test/viewport';

const UNVERIFIED = { ...SEEKER, email_verified: false };
const reference = { 'GET reference-data': [200, { data: REFERENCE_DATA }] };
const SETTINGS = [
  { type: 'application_updates', label: 'Application updates', description: 'When an employer moves your application', enabled: true },
  { type: 'application_receipts', label: 'Application receipts', description: 'A copy of each application you send', enabled: false },
];

describe('confirming your email', () => {
  it('reminds unconfirmed accounts and sends the link again', async () => {
    const api = mockApi({
      ...reference,
      'GET auth/me': [200, { data: UNVERIFIED }],
      'GET jobs': [200, { data: [], meta: { total: 0, current_page: 1, last_page: 1 } }],
      'POST auth/email/verification-notification': [200, { message: 'We sent a new link to asha@example.com.' }],
    });
    const user = userEvent.setup();
    renderApp('/jobs');

    expect(await screen.findByText('Confirm your email to apply for jobs.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Send it again' }));

    expect(await screen.findByText('We sent a new link to asha@example.com.')).toBeInTheDocument();
    expect(requestsTo(api, 'POST', 'auth/email/verification-notification')).toHaveLength(1);
  });

  it('shows no reminder once the email is confirmed', async () => {
    mockApi({ ...reference, 'GET auth/me': [200, { data: SEEKER }], 'GET jobs': [200, { data: [], meta: { total: 0, current_page: 1, last_page: 1 } }] });
    renderApp('/jobs');

    await screen.findByRole('heading', { level: 1 });
    expect(screen.queryByText(/Confirm your email/)).not.toBeInTheDocument();
  });

  it('confirms from the emailed link and clears the reminder', async () => {
    const api = mockApi({
      ...reference,
      'GET auth/me': [200, { data: UNVERIFIED }],
      'POST auth/email/verify/1/abc123': [200, { message: 'Email confirmed.', data: SEEKER }],
    });
    renderApp('/verify-email?id=1&hash=abc123&expires=1999999999&signature=sig');

    expect(await screen.findByText('Email confirmed')).toBeInTheDocument();
    const [request] = requestsTo(api, 'POST', 'auth/email/verify/1/abc123');
    expect([request.searchParams.get('expires'), request.searchParams.get('signature')]).toEqual(['1999999999', 'sig']);
    await waitFor(() => expect(screen.queryByText(/Confirm your email to apply/)).not.toBeInTheDocument());
    expect(screen.getByRole('link', { name: 'Go to your dashboard' })).toHaveAttribute('href', '/seeker');
  });

  it('explains an expired link and offers a new one', async () => {
    mockApi({
      ...reference,
      'GET auth/me': [200, { data: UNVERIFIED }],
      'POST auth/email/verify/1/abc123': [403, { message: 'This link has expired or is not valid. Ask for a new one.' }],
    });
    renderApp('/verify-email?id=1&hash=abc123&expires=1&signature=sig');

    expect(await screen.findByText('This link has expired or is not valid. Ask for a new one.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Send a new link' })).toBeInTheDocument();
  });

  it('works for someone who is signed out', async () => {
    mockApi({ ...reference, 'GET auth/me': UNAUTHENTICATED, 'POST auth/email/verify/1/abc123': [200, { message: 'Email confirmed.', data: SEEKER }] });
    renderApp('/verify-email?id=1&hash=abc123&expires=1999999999&signature=sig');

    expect(await screen.findByText('Email confirmed')).toBeInTheDocument();
    expect(within(screen.getByRole('main')).getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/login');
  });

  it('keeps the phone bar note short, so it fits beside Save and Share at 320px', async () => {
    const job = makePublicJob();
    mockApi({ ...reference, 'GET auth/me': [200, { data: UNVERIFIED }], [`GET jobs/${job.slug}`]: [200, { data: job, more_from_company: [], viewer_application: null }] });
    renderApp(`/jobs/${job.slug}`);

    // The banner above explains where the link went; the bar only says what to do.
    expect(await screen.findByText('Confirm your email to apply.')).toBeInTheDocument();
    const bar = screen.getByRole('region', { name: 'Job actions' });
    expect(within(bar).queryByText(new RegExp(UNVERIFIED.email))).not.toBeInTheDocument();
    expect(styleBlock('../features/jobs/components/ApplyPanel.module.scss', '.barNote')).toMatch(/overflow-wrap:\s*anywhere/);
  });

  it('asks unconfirmed job seekers to confirm before applying', async () => {
    setViewport(DESKTOP);
    const job = makePublicJob();
    mockApi({ ...reference, 'GET auth/me': [200, { data: UNVERIFIED }], [`GET jobs/${job.slug}`]: [200, { data: job, more_from_company: [], viewer_application: null }] });
    renderApp(`/jobs/${job.slug}`);

    expect(await screen.findByText(/Confirm your email to apply\. We sent a link/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Apply in 1 minute' })).not.toBeInTheDocument();
  });
});

describe('an incomplete confirmation link', () => {
  it('says so in plain words and sends nothing', async () => {
    const api = mockApi({ 'GET auth/me': UNAUTHENTICATED });
    renderApp('/verify-email');

    expect(await screen.findByText(/This link is incomplete/)).toBeInTheDocument();
    expect(screen.queryByText(/could not be found/)).not.toBeInTheDocument();
    expect(api.mock.calls.some(([url]) => String(url).includes('email/verify'))).toBe(false);
  });
});

describe('email settings', () => {
  it('offers a retry when the email settings fail to load', async () => {
    mockApi({ 'GET auth/me': [200, { data: SEEKER }], 'GET account/notifications': failOnce([200, { data: SETTINGS }]) });
    const user = userEvent.setup();
    renderApp('/account');

    await user.click(await screen.findByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('switch', { name: 'Application receipts' })).toBeInTheDocument();
  });

  it('switches an email on and off, and keeps account emails always on', async () => {
    const api = mockApi({
      'GET auth/me': [200, { data: SEEKER }],
      'GET account/notifications': [200, { data: SETTINGS }],
      'PUT account/notifications': [200, { data: [SETTINGS[0], { ...SETTINGS[1], enabled: true }] }],
    });
    const user = userEvent.setup();
    renderApp('/account');

    // Named by its label alone; the description is read as a description, not twice.
    const receipts = await screen.findByRole('switch', { name: 'Application receipts' });
    expect(receipts).toHaveAccessibleDescription('A copy of each application you send');
    expect(receipts).not.toBeChecked();
    expect(screen.getByRole('switch', { name: /Account and security/ })).toBeDisabled();

    await user.click(receipts);

    await waitFor(() => expect(sentBody(api, 'PUT', 'account/notifications')).toEqual({ application_receipts: true }));
    expect(await screen.findByText('Email turned on.')).toBeInTheDocument();
    expect(screen.getByRole('switch', { name: /Application receipts/ })).toBeChecked();
  });

  it('asks before turning an email off from its link (link scanners open links too)', async () => {
    const api = mockApi({
      'GET auth/me': UNAUTHENTICATED,
      'POST email/unsubscribe/7/applicant_received': [204, null],
    });
    const user = userEvent.setup();
    renderApp('/email/unsubscribe?user=7&type=applicant_received&label=New%20applicants&signature=sig');

    await user.click(await screen.findByRole('button', { name: 'Stop emails about new applicants' }));
    expect(await screen.findByText(/You won’t get emails about new applicants any more\./)).toBeInTheDocument();

    const [request] = requestsTo(api, 'POST', 'email/unsubscribe/7/applicant_received');
    expect(request.searchParams.get('signature')).toBe('sig');
    expect(screen.getByRole('link', { name: 'Change email settings' })).toHaveAttribute('href', '/account');
  });

  it('explains an unsubscribe link that no longer works', async () => {
    mockApi({ 'GET auth/me': UNAUTHENTICATED, 'POST email/unsubscribe/7/applicant_received': [403, { message: 'Invalid signature.' }] });
    const user = userEvent.setup();
    renderApp('/email/unsubscribe?user=7&type=applicant_received&label=New%20applicants&signature=bad');

    await user.click(await screen.findByRole('button', { name: 'Stop emails about new applicants' }));
    expect(await screen.findByText(/This link doesn’t work any more/)).toBeInTheDocument();
  });
});

describe('confirming while the account is still loading', () => {
  it('clears the reminder even when the account loads after the confirmation', async () => {
    const inner = mockApi({
      ...reference,
      'GET auth/me': [200, { data: UNVERIFIED }],
      'POST auth/email/verify/1/abc123': [200, { message: 'Email confirmed.', data: SEEKER }],
    });
    // The confirmation answers first; the account arrives a moment later (unconfirmed, as fetched before).
    let releaseMe;
    const gate = new Promise((resolve) => {
      releaseMe = resolve;
    });
    vi.stubGlobal('fetch', async (input, init) => {
      const response = await inner(input, init);
      if (String(input).includes('/auth/me')) await gate;
      return response;
    });
    renderApp('/verify-email?id=1&hash=abc123&expires=1999999999&signature=sig');

    expect(await screen.findByText('Email confirmed')).toBeInTheDocument();
    releaseMe();

    expect(await screen.findByRole('link', { name: 'Go to your dashboard' })).toBeInTheDocument();
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(screen.queryByText(/Confirm your email to apply/)).not.toBeInTheDocument();
  });
});
