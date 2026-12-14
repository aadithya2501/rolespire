import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mockApi, SEEKER, sentBody, UNAUTHENTICATED } from '@/test/http';
import { renderApp } from '@/test/renderApp';

// Bot protection on sign-up and password reset (phase 9 design §5).
async function fillSignUp(user) {
  await user.type(await screen.findByLabelText('Full name'), 'Asha Verma');
  await user.type(screen.getByLabelText('Email'), 'asha@example.com');
  await user.type(screen.getByLabelText('Password'), 'Secret123');
  await user.type(screen.getByLabelText('Confirm password'), 'Secret123');
  await user.click(screen.getByRole('checkbox', { name: /I agree to the Terms of use/ }));
}

/** What Laravel adds to the page when the captcha is switched on. */
function switchCaptchaOn() {
  for (const [name, content] of [['captcha-provider', 'turnstile'], ['captcha-site-key', 'site-key-1']]) {
    const meta = document.createElement('meta');
    meta.name = name;
    meta.content = content;
    document.head.append(meta);
  }
  // The provider's script, as if already loaded: it calls back with a token.
  const widget = { render: vi.fn((element, options) => (options.callback('token-1'), 'widget-1')), reset: vi.fn(), remove: vi.fn() };
  window.turnstile = widget;
  return widget;
}

afterEach(() => {
  document.head.querySelectorAll('meta[name^="captcha-"]').forEach((meta) => meta.remove());
  delete window.turnstile;
});

describe('bot protection', () => {
  it('sends the hidden field empty; people never reach it', async () => {
    const api = mockApi({ 'GET auth/me': UNAUTHENTICATED, 'POST auth/register': [201, { data: SEEKER }] });
    const user = userEvent.setup();
    renderApp('/register?role=seeker');
    await fillSignUp(user);

    const trap = document.querySelector('input[name="website"]');
    expect(trap).toHaveAttribute('tabindex', '-1');
    expect(trap.closest('[aria-hidden="true"]')).not.toBeNull();

    await user.click(screen.getByRole('button', { name: 'Create account' }));
    await waitFor(() => expect(sentBody(api, 'POST', 'auth/register')).toMatchObject({ website: '' }));
    expect(sentBody(api, 'POST', 'auth/register')).not.toHaveProperty('captcha_token'); // off by default
  });

  it('tells password managers to skip the hidden field', async () => {
    mockApi({ 'GET auth/me': UNAUTHENTICATED });
    renderApp('/register?role=seeker');
    await screen.findByLabelText('Full name');

    const trap = document.querySelector('input[name="website"]');
    expect(trap).toHaveAttribute('data-1p-ignore');
    expect(trap).toHaveAttribute('data-lpignore', 'true');
    expect(trap).toHaveAttribute('data-bwignore');
    expect(trap).toHaveAttribute('data-form-type', 'other');
  });

  it('if something filled the hidden field anyway, says so and clears it so the next try works', async () => {
    const api = mockApi({
      'GET auth/me': UNAUTHENTICATED,
      'POST auth/register': (init) =>
        JSON.parse(init.body).website ? [422, { message: 'Something went wrong. Please try again.', errors: { website: ['Something went wrong. Please try again.'] } }] : [201, { data: SEEKER }],
    });
    const user = userEvent.setup();
    renderApp('/register?role=seeker');
    await fillSignUp(user);
    fireEvent.change(document.querySelector('input[name="website"]'), { target: { value: 'https://autofilled.example' } });

    await user.click(screen.getByRole('button', { name: 'Create account' }));
    expect(await screen.findByText('Something went wrong. Please try again.')).toBeInTheDocument();
    expect(document.querySelector('input[name="website"]')).toHaveValue('');

    await user.click(screen.getByRole('button', { name: 'Create account' }));
    await waitFor(() => expect(sentBody(api, 'POST', 'auth/register')).toMatchObject({ website: '' }));
  });

  it('shows Turnstile even though its ready() refuses scripts loaded this way', async () => {
    const widget = switchCaptchaOn();
    // What Turnstile's api.js does when its script tag is async, as ours is.
    widget.ready = () => {
      throw new Error('Remove async/defer from the Turnstile api.js script tag before using turnstile.ready().');
    };
    mockApi({ 'GET auth/me': UNAUTHENTICATED });
    renderApp('/register?role=seeker');

    await waitFor(() => expect(widget.render).toHaveBeenCalled());
  });

  it('with the captcha on, sends its token with the sign-up', async () => {
    const widget = switchCaptchaOn();
    const api = mockApi({ 'GET auth/me': UNAUTHENTICATED, 'POST auth/register': [201, { data: SEEKER }] });
    const user = userEvent.setup();
    renderApp('/register?role=seeker');
    await fillSignUp(user);

    await waitFor(() => expect(widget.render).toHaveBeenCalledWith(expect.any(HTMLElement), expect.objectContaining({ sitekey: 'site-key-1' })));
    await user.click(screen.getByRole('button', { name: 'Create account' }));
    await waitFor(() => expect(sentBody(api, 'POST', 'auth/register')).toMatchObject({ captcha_token: 'token-1' }));
  });

  it('when the token is refused, says so and gives a fresh check', async () => {
    const widget = switchCaptchaOn();
    mockApi({
      'GET auth/me': UNAUTHENTICATED,
      'POST auth/register': [422, { message: 'Please confirm you’re not a robot, then try again.', errors: { captcha_token: ['Please confirm you’re not a robot, then try again.'] } }],
    });
    const user = userEvent.setup();
    renderApp('/register?role=seeker');
    await fillSignUp(user);
    await waitFor(() => expect(widget.render).toHaveBeenCalled());

    await user.click(screen.getByRole('button', { name: 'Create account' }));
    expect(await screen.findByText('Please confirm you’re not a robot, then try again.')).toBeInTheDocument();
    expect(widget.reset).toHaveBeenCalledWith('widget-1');
  });

  it('protects the password reset form the same way', async () => {
    switchCaptchaOn();
    const api = mockApi({ 'GET auth/me': UNAUTHENTICATED, 'POST auth/forgot-password': [200, { message: 'If an account exists, we sent a link.' }] });
    const user = userEvent.setup();
    renderApp('/forgot-password');

    await user.type(await screen.findByLabelText('Email'), 'asha@example.com');
    await waitFor(() => expect(window.turnstile.render).toHaveBeenCalled());
    await user.click(screen.getByRole('button', { name: 'Send reset link' }));

    await waitFor(() => expect(sentBody(api, 'POST', 'auth/forgot-password')).toEqual({ email: 'asha@example.com', website: '', captcha_token: 'token-1' }));
  });
});
