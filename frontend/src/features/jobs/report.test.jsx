import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { makePublicJob, REFERENCE_DATA, searchPage } from '@/test/fixtures';
import { EMPLOYER, mockApi, requestsTo, SEEKER, sentBody, UNAUTHENTICATED } from '@/test/http';
import { renderApp } from '@/test/renderApp';
import { DESKTOP, setViewport } from '@/test/viewport';

const job = makePublicJob();

function setup({ me = [200, { data: SEEKER }], viewer = {}, report = [201, { data: { reported: true } }] } = {}) {
  setViewport(DESKTOP);
  return mockApi({
    'GET auth/me': me,
    'GET reference-data': [200, { data: REFERENCE_DATA }],
    'GET jobs': [200, searchPage([])],
    [`GET jobs/${job.slug}`]: [200, { data: job, more_from_company: [], viewer_reported: false, viewer_is_owner: false, ...viewer }],
    [`POST jobs/${job.slug}/reports`]: report,
  });
}

async function openDialog(user) {
  await user.click(await screen.findByRole('button', { name: 'Report this job' }));
  return screen.findByRole('dialog', { name: 'Report this job' });
}

describe('reporting a job', () => {
  it('sends visitors to sign in and back', async () => {
    setup({ me: UNAUTHENTICATED });
    renderApp(`/jobs/${job.slug}`);

    expect(await screen.findByRole('link', { name: 'Report this job' })).toHaveAttribute(
      'href',
      `/login?next=${encodeURIComponent(`/jobs/${job.slug}`)}`,
    );
  });

  it('sends a reason and a note, thanks the person and shows Reported', async () => {
    const user = userEvent.setup();
    const fetchMock = setup();
    renderApp(`/jobs/${job.slug}`);

    const dialog = await openDialog(user);
    expect(within(dialog).getByText('What’s wrong with it? The employer won’t see who reported it.')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('radio', { name: 'Asks for money or fees' }));
    await user.type(within(dialog).getByLabelText('More details (optional)'), 'They asked me to pay ₹1,999.');
    await user.click(within(dialog).getByRole('button', { name: 'Send report' }));

    expect(await screen.findByText('Thanks. We’ll review this job.')).toBeInTheDocument();
    expect(sentBody(fetchMock, 'POST', `jobs/${job.slug}/reports`)).toEqual({
      reason: 'asks_money',
      note: 'They asked me to pay ₹1,999.',
    });
    expect(screen.queryByRole('dialog', { name: 'Report this job' })).not.toBeInTheDocument();
    expect(screen.getByText('Reported')).toBeInTheDocument();
    expect(screen.getByText('Reported')).toHaveFocus(); // the link it replaced had focus
    expect(screen.queryByRole('button', { name: 'Report this job' })).not.toBeInTheDocument();
  });

  it('gives focus back to the link when the dialog is closed', async () => {
    const user = userEvent.setup();
    setup();
    renderApp(`/jobs/${job.slug}`);

    const dialog = await openDialog(user);
    await user.click(within(dialog).getByRole('button', { name: 'Close' }));

    expect(screen.queryByRole('dialog', { name: 'Report this job' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Report this job' })).toHaveFocus();
  });

  it('needs a reason, and a note for "Something else"', async () => {
    const user = userEvent.setup();
    const fetchMock = setup();
    renderApp(`/jobs/${job.slug}`);

    const dialog = await openDialog(user);
    await user.click(within(dialog).getByRole('button', { name: 'Send report' }));
    // Announced, and tied to the reasons, so screen-reader users hear why nothing was sent.
    expect(within(dialog).getByRole('alert')).toHaveTextContent('Choose what’s wrong with this job.');
    expect(within(dialog).getByRole('radiogroup', { name: 'Reason' })).toHaveAccessibleDescription('Choose what’s wrong with this job.');

    await user.click(within(dialog).getByRole('radio', { name: 'Something else' }));
    await user.click(within(dialog).getByRole('button', { name: 'Send report' }));
    expect(within(dialog).getByText('Tell us what’s wrong with this job.')).toBeInTheDocument();
    expect(within(dialog).getByLabelText(/What’s wrong\?/)).toBeRequired();
    expect(requestsTo(fetchMock, 'POST', `jobs/${job.slug}/reports`)).toHaveLength(0);
  });

  it('shows Reported to someone who already reported it', async () => {
    setup({ viewer: { viewer_reported: true } });
    renderApp(`/jobs/${job.slug}`);

    expect(await screen.findByText('Reported')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Report this job' })).not.toBeInTheDocument();
  });

  it('treats "already reported" from the server as reported', async () => {
    const user = userEvent.setup();
    setup({ report: [409, { message: 'You’ve already reported this job.' }] });
    renderApp(`/jobs/${job.slug}`);

    const dialog = await openDialog(user);
    await user.click(within(dialog).getByRole('radio', { name: 'Spam or duplicate' }));
    await user.click(within(dialog).getByRole('button', { name: 'Send report' }));

    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Report this job' })).not.toBeInTheDocument());
    expect(screen.getByText('Reported')).toBeInTheDocument();
  });

  it('shows other errors in the dialog', async () => {
    const user = userEvent.setup();
    setup({ report: [429, { message: 'You can send up to 10 reports a day. Please try again tomorrow.' }] });
    renderApp(`/jobs/${job.slug}`);

    const dialog = await openDialog(user);
    await user.click(within(dialog).getByRole('radio', { name: 'Spam or duplicate' }));
    await user.click(within(dialog).getByRole('button', { name: 'Send report' }));

    expect(await within(dialog).findByText('You can send up to 10 reports a day. Please try again tomorrow.')).toBeInTheDocument();
  });

  it('gives the job’s own employer no link', async () => {
    setup({ me: [200, { data: EMPLOYER }], viewer: { viewer_is_owner: true } });
    renderApp(`/jobs/${job.slug}`);

    // Signed in, the page moves into the employer's layout: wait for it, then for the job.
    await screen.findByRole('link', { name: 'Overview' });
    expect(await screen.findByRole('heading', { level: 1, name: job.title })).toBeInTheDocument();
    expect(screen.queryByText('Report this job')).not.toBeInTheDocument();
  });

  it('has no link on a job that has closed', async () => {
    setup({ me: UNAUTHENTICATED });
    mockApi({
      'GET auth/me': UNAUTHENTICATED,
      'GET reference-data': [200, { data: REFERENCE_DATA }],
      [`GET jobs/${job.slug}`]: [200, { data: { ...job, is_open: false }, more_from_company: [] }],
    });
    renderApp(`/jobs/${job.slug}`);

    expect(await screen.findByRole('heading', { level: 1, name: job.title })).toBeInTheDocument();
    expect(screen.queryByText('Report this job')).not.toBeInTheDocument();
  });
});
