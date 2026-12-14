import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { EMPLOYER, mockApi, SEEKER, sentBody, UNAUTHENTICATED } from '@/test/http';
import { renderApp } from '@/test/renderApp';
import { DESKTOP, PHONE, setViewport } from '@/test/viewport';

describe('session restore', () => {
  it('shows the account menu when a session exists', async () => {
    mockApi({ 'GET auth/me': [200, { data: SEEKER }] });

    // On a public page signed-in people stay on ("/" sends them to their own area, which has
    // the rail instead; the menu only flashed there before the redirect).
    renderApp('/employers');

    expect(await screen.findByRole('button', { name: 'Account menu for Asha Verma' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Sign in' })).not.toBeInTheDocument();
  });

  it('shows sign-in links for guests', async () => {
    mockApi({ 'GET auth/me': UNAUTHENTICATED });

    renderApp('/');

    expect(await screen.findByRole('link', { name: 'Sign in' })).toBeInTheDocument();
  });
});

describe('route guards', () => {
  it('sends guests to login with a return path', async () => {
    mockApi({ 'GET auth/me': UNAUTHENTICATED });

    const router = renderApp('/employer');

    await waitFor(() => expect(router.state.location.pathname).toBe('/login'));
    expect(router.state.location.search).toBe('?next=%2Femployer');
  });

  it('sends users with the wrong role to their own dashboard', async () => {
    mockApi({ 'GET auth/me': [200, { data: SEEKER }], 'GET seeker/overview': [500, { message: 'down' }] });

    const router = renderApp('/employer');

    await waitFor(() => expect(router.state.location.pathname).toBe('/seeker'));
    expect(await screen.findByRole('heading', { level: 1, name: /^Good (morning|afternoon|evening), Asha$/ })).toBeInTheDocument();
  });

  it('keeps signed-in users away from the login page', async () => {
    mockApi({ 'GET auth/me': [200, { data: EMPLOYER }] });

    const router = renderApp('/login');

    await waitFor(() => expect(router.state.location.pathname).toBe('/employer'));
  });

  it('ignores unsafe "next" targets', async () => {
    mockApi({ 'GET auth/me': [200, { data: EMPLOYER }] });

    const router = renderApp('/login?next=//evil.example');

    await waitFor(() => expect(router.state.location.pathname).toBe('/employer'));
  });
});

describe('login', () => {
  it('signs in and returns to the requested page', async () => {
    const api = mockApi({
      'GET auth/me': UNAUTHENTICATED,
      'POST auth/login': [200, { data: EMPLOYER }],
      'GET employer/company': [200, { data: null }],
    });
    const user = userEvent.setup();
    const router = renderApp('/employer');

    await user.type(await screen.findByLabelText('Email'), 'rohan@example.com');
    await user.type(screen.getByLabelText('Password'), 'Secret123');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/employer'));
    expect(await screen.findByRole('heading', { name: 'Overview' })).toBeInTheDocument();
    expect(screen.getByText(/Signed in as Rohan/)).toBeInTheDocument();
    expect(sentBody(api, 'POST', 'auth/login')).toEqual({
      email: 'rohan@example.com',
      password: 'Secret123',
      // Off by default: on a shared or cyber-café computer the next person
      // must not inherit the session.
      remember: false,
    });
  });

  it('validates on the client before calling the API', async () => {
    const api = mockApi({ 'GET auth/me': UNAUTHENTICATED });
    const user = userEvent.setup();
    renderApp('/login');

    await user.click(await screen.findByRole('button', { name: 'Sign in' }));

    expect(screen.getByText('Enter a valid email address.')).toBeInTheDocument();
    expect(screen.getByText('Enter your password.')).toBeInTheDocument();
    expect(sentBody(api, 'POST', 'auth/login')).toBeUndefined();
  });

  it('shows server errors on the matching field', async () => {
    mockApi({
      'GET auth/me': UNAUTHENTICATED,
      'POST auth/login': [
        422,
        { message: 'Invalid.', errors: { email: ['These credentials do not match our records.'] } },
      ],
    });
    const user = userEvent.setup();
    renderApp('/login');

    await user.type(await screen.findByLabelText('Email'), 'asha@example.com');
    await user.type(screen.getByLabelText('Password'), 'Wrong123');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByText('These credentials do not match our records.')).toBeInTheDocument();
    expect(screen.getByLabelText('Email')).toHaveAttribute('aria-invalid', 'true');
  });
});

describe('register', () => {
  it('pre-selects the role from the query string', async () => {
    mockApi({ 'GET auth/me': UNAUTHENTICATED });

    renderApp('/register?role=employer');

    expect(await screen.findByRole('radio', { name: /I'm hiring/ })).toBeChecked();
    expect(screen.getByRole('radio', { name: /looking for work/ })).not.toBeChecked();
  });

  it('never pre-selects the admin role', async () => {
    mockApi({ 'GET auth/me': UNAUTHENTICATED });

    renderApp('/register?role=admin');

    const radios = await screen.findAllByRole('radio');
    radios.forEach((radio) => expect(radio).not.toBeChecked());
  });

  it('catches mismatched passwords and missing role locally', async () => {
    const api = mockApi({ 'GET auth/me': UNAUTHENTICATED });
    const user = userEvent.setup();
    renderApp('/register');

    await user.type(await screen.findByLabelText('Full name'), 'Asha Verma');
    await user.type(screen.getByLabelText('Email'), 'asha@example.com');
    await user.type(screen.getByLabelText('Password'), 'Secret123');
    await user.type(screen.getByLabelText('Confirm password'), 'Secret124');
    await user.click(screen.getByRole('button', { name: 'Create account' }));

    expect(screen.getByText('Passwords do not match.')).toBeInTheDocument();
    expect(screen.getByText('Choose whether you are looking for work or hiring.')).toBeInTheDocument();
    expect(sentBody(api, 'POST', 'auth/register')).toBeUndefined();
  });

  it('creates the account and opens the matching dashboard', async () => {
    const api = mockApi({
      'GET auth/me': UNAUTHENTICATED,
      'POST auth/register': [201, { data: SEEKER }],
    });
    const user = userEvent.setup();
    const router = renderApp('/register?role=seeker');

    await user.type(await screen.findByLabelText('Full name'), 'Asha Verma');
    await user.type(screen.getByLabelText('Email'), 'asha@example.com');
    await user.type(screen.getByLabelText('Password'), 'Secret123');
    await user.type(screen.getByLabelText('Confirm password'), 'Secret123');
    await user.click(screen.getByRole('checkbox', { name: /I agree to the Terms of use/ }));
    await user.click(screen.getByRole('button', { name: 'Create account' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/seeker'));
    expect(sentBody(api, 'POST', 'auth/register')).toMatchObject({ role: 'seeker', email: 'asha@example.com' });
  });
});

describe('password reset', () => {
  it('confirms a reset link was requested', async () => {
    mockApi({
      'GET auth/me': UNAUTHENTICATED,
      'POST auth/forgot-password': [200, { message: 'If an account exists, we sent a link.' }],
    });
    const user = userEvent.setup();
    renderApp('/forgot-password');

    await user.type(await screen.findByLabelText('Email'), 'asha@example.com');
    await user.click(screen.getByRole('button', { name: 'Send reset link' }));

    expect(await screen.findByText('If an account exists, we sent a link.')).toBeInTheDocument();
  });

  it('rejects an incomplete reset link', async () => {
    mockApi({ 'GET auth/me': UNAUTHENTICATED });

    renderApp('/reset-password?email=asha@example.com');

    expect(await screen.findByRole('heading', { name: 'Link not valid' })).toBeInTheDocument();
  });

  it('resets the password and returns to login with a notice', async () => {
    const api = mockApi({
      'GET auth/me': UNAUTHENTICATED,
      'POST auth/reset-password': [200, { message: 'Your password has been reset.' }],
    });
    const user = userEvent.setup();
    const router = renderApp('/reset-password?token=abc&email=asha%40example.com');

    await user.type(await screen.findByLabelText('New password'), 'NewSecret1');
    await user.type(screen.getByLabelText('Confirm new password'), 'NewSecret1');
    await user.click(screen.getByRole('button', { name: 'Update password' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/login'));
    expect(await screen.findByText(/Your password has been updated/)).toBeInTheDocument();
    expect(sentBody(api, 'POST', 'auth/reset-password')).toMatchObject({
      token: 'abc',
      email: 'asha@example.com',
      password: 'NewSecret1',
    });
  });
});

describe('user menu', () => {
  it('signs the user out', async () => {
    mockApi({
      'GET auth/me': [200, { data: SEEKER }],
      'POST auth/logout': [204, null],
    });
    const user = userEvent.setup();
    // The avatar menu is in the public header (signed-in pages use the shell's own Sign out).
    const router = renderApp('/employers');

    await user.click(await screen.findByRole('button', { name: 'Account menu for Asha Verma' }));
    const menu = screen.getByRole('menu');
    expect(within(menu).getByText('Job seeker')).toBeInTheDocument();

    await user.click(within(menu).getByRole('menuitem', { name: 'Sign out' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
    expect(await screen.findByRole('link', { name: 'Sign in' })).toBeInTheDocument();
  });

  it('closes with Escape and returns focus to the trigger', async () => {
    mockApi({ 'GET auth/me': [200, { data: SEEKER }] });
    const user = userEvent.setup();
    renderApp('/employers');

    const trigger = await screen.findByRole('button', { name: 'Account menu for Asha Verma' });
    await user.click(trigger);
    expect(screen.getByRole('menuitem', { name: 'Dashboard' })).toHaveFocus();

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });
});

describe('sign-in layout', () => {
  it('shows the pay promise beside the form on desktop', async () => {
    setViewport(DESKTOP);
    mockApi({ 'GET auth/me': UNAUTHENTICATED });
    renderApp('/login');

    expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeInTheDocument();
    expect(screen.getByText(/The salary is on the card/)).toBeInTheDocument();
  });

  it('shows only the form on phones', async () => {
    setViewport(PHONE);
    mockApi({ 'GET auth/me': UNAUTHENTICATED });
    renderApp('/login');

    expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeInTheDocument();
    expect(screen.queryByText(/The salary is on the card/)).not.toBeInTheDocument();
  });
});
