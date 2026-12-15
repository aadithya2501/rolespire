import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { REFERENCE_DATA } from '@/test/fixtures';
import { mockApi, requestsTo, SEEKER, sentBody, UNAUTHENTICATED } from '@/test/http';
import { renderApp } from '@/test/renderApp';
import { DESKTOP, PHONE, setViewport } from '@/test/viewport';

const BLANK_LEGAL = {
  name: null,
  address: null,
  grievance_name: null,
  grievance_email: 'support@rolespire.in',
  hosting: null,
  email_provider: null,
};

function setup(legal = BLANK_LEGAL, extra = {}) {
  return mockApi({
    'GET auth/me': UNAUTHENTICATED,
    'GET reference-data': [200, { data: { ...REFERENCE_DATA, policy_version: '2026-12-15', legal } }],
    'GET jobs': [200, { data: [], meta: { total: 0, current_page: 1, last_page: 1 } }],
    ...extra,
  });
}

describe('privacy policy and terms', () => {
  it('shows the privacy policy, with blanks for details not set yet', async () => {
    setup();
    renderApp('/privacy');

    expect(await screen.findByRole('heading', { level: 1, name: 'Privacy policy' })).toBeInTheDocument();
    expect(screen.getByText('Last updated 15 December 2026')).toBeInTheDocument();
    expect((await screen.findAllByText('[to be added]')).length).toBeGreaterThanOrEqual(3);
    for (const link of screen.getAllByRole('link', { name: 'support@rolespire.in' })) {
      expect(link).toHaveAttribute('href', 'mailto:support@rolespire.in');
    }
    const page = screen.getByRole('main');
    expect(page).toHaveTextContent('Data Protection Board of India');
    expect(page).toHaveTextContent('30 days'); // backups
    expect(page).toHaveTextContent('14 days'); // logs
    expect(page).toHaveTextContent('Deleted applicant');
    expect(document.title).toBe('Privacy policy · Rolespire');
  });

  it('fills in the operator’s details once they are set', async () => {
    setup({
      name: 'Rolespire Technologies Pvt Ltd',
      address: '12 MG Road, Bengaluru 560001',
      grievance_name: 'Meera Rao',
      grievance_email: 'grievance@rolespire.in',
      hosting: 'DigitalOcean, Bengaluru, India',
      email_provider: 'Amazon SES',
    });
    renderApp('/privacy');

    expect(await screen.findByText(/Rolespire Technologies Pvt Ltd/)).toBeInTheDocument();
    expect(screen.getByRole('main')).toHaveTextContent('DigitalOcean, Bengaluru, India');
    expect(screen.getByRole('main')).toHaveTextContent('Amazon SES');
    expect(screen.getByRole('main')).toHaveTextContent('Meera Rao');
    expect(screen.queryByText('[to be added]')).not.toBeInTheDocument();
  });

  it('says what stays after an employer deletes, and how to change an email address', async () => {
    setup();
    renderApp('/privacy');

    const page = await screen.findByRole('main');
    await screen.findByRole('heading', { level: 1, name: 'Privacy policy' });
    expect(page).toHaveTextContent('your company’s description, website and logo, and your notes about applicants, are erased');
    expect(page).toHaveTextContent('your job titles and the messages you sent applicants stay in the records of people who applied');
    expect(page).toHaveTextContent('the text of your listings is kept for our moderators');
    expect(page).toHaveTextContent('To change your email address, write to us.');
    expect(page).not.toHaveTextContent('reCAPTCHA'); // the robot check is off
  });

  it('names the robot check’s provider when it is on', async () => {
    const meta = document.createElement('meta');
    meta.name = 'captcha-provider';
    meta.content = 'recaptcha';
    document.head.append(meta);
    try {
      setup();
      renderApp('/privacy');

      const page = await screen.findByRole('main');
      await screen.findByRole('heading', { level: 1, name: 'Privacy policy' });
      expect(page).toHaveTextContent('Google reCAPTCHA');
      expect(page).toHaveTextContent('may set its own cookies');
    } finally {
      meta.remove();
    }
  });

  it('shows the terms of use', async () => {
    setup();
    renderApp('/terms');

    expect(await screen.findByRole('heading', { level: 1, name: 'Terms of use' })).toBeInTheDocument();
    expect(screen.getByText('Last updated 15 December 2026')).toBeInTheDocument();
    expect(screen.getByRole('main')).toHaveTextContent('never ask job seekers for money');
  });

  it('links to both from the site footer', async () => {
    setup();
    renderApp('/');

    const footer = await screen.findByRole('contentinfo');
    expect(within(footer).getByRole('link', { name: 'Privacy policy' })).toHaveAttribute('href', '/privacy');
    expect(within(footer).getByRole('link', { name: 'Terms of use' })).toHaveAttribute('href', '/terms');
  });
});

describe('signed in', () => {
  const signedIn = (width) => {
    setViewport(width);
    mockApi({
      'GET auth/me': [200, { data: SEEKER }],
      'GET reference-data': [200, { data: { ...REFERENCE_DATA, legal: BLANK_LEGAL } }],
      'GET seeker/overview': [200, { data: {} }],
    });
  };

  it('finds both pages beside Account and Sign out on a computer', async () => {
    signedIn(DESKTOP);
    renderApp('/account');

    const nav = await screen.findByRole('navigation', { name: 'Legal' });
    expect(within(nav).getByRole('link', { name: 'Privacy policy' })).toHaveAttribute('href', '/privacy');
    expect(within(nav).getByRole('link', { name: 'Terms of use' })).toHaveAttribute('href', '/terms');
  });

  it('finds both pages in the phone menu', async () => {
    const user = userEvent.setup();
    signedIn(PHONE);
    renderApp('/account');

    await user.click(await screen.findByRole('button', { name: 'Me' }));
    const sheet = await screen.findByRole('dialog', { name: SEEKER.name });
    expect(within(sheet).getByRole('link', { name: 'Privacy policy' })).toHaveAttribute('href', '/privacy');
    expect(within(sheet).getByRole('link', { name: 'Terms of use' })).toHaveAttribute('href', '/terms');
  });
});

describe('agreeing at sign-up', () => {
  async function fillIn(user) {
    await user.type(await screen.findByLabelText('Full name'), 'Asha Verma');
    await user.type(screen.getByLabelText('Email'), 'asha@example.com');
    await user.type(screen.getByLabelText('Password'), 'Secret123');
    await user.type(screen.getByLabelText('Confirm password'), 'Secret123');
  }

  it('needs the box ticked, and sends it', async () => {
    const user = userEvent.setup();
    const api = setup(BLANK_LEGAL, { 'POST auth/register': [201, { data: SEEKER }], 'GET seeker/overview': [200, { data: {} }] });
    renderApp('/register?role=seeker');

    await fillIn(user);
    const box = screen.getByRole('checkbox', { name: /I agree to the Terms of use and the Privacy policy/ });
    expect(box).not.toBeChecked();
    for (const name of ['Terms of use', 'Privacy policy']) {
      const link = within(box.closest('label')).getByRole('link', { name });
      expect(link).toHaveAttribute('target', '_blank');
      expect(link).toHaveAttribute('rel', expect.stringContaining('noopener'));
    }

    await user.click(screen.getByRole('button', { name: 'Create account' }));
    expect(screen.getByText('Please agree to the Terms of use and the Privacy policy to create an account.')).toBeInTheDocument();
    expect(box).toHaveAttribute('aria-invalid', 'true');
    expect(requestsTo(api, 'POST', 'auth/register')).toHaveLength(0);

    await user.click(box);
    await user.click(screen.getByRole('button', { name: 'Create account' }));
    await screen.findByText(/./, { selector: 'h1' });
    expect(sentBody(api, 'POST', 'auth/register')).toMatchObject({ accept_terms: true, email: 'asha@example.com' });
  });
});
