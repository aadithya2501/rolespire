import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import process from 'node:process';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { registerServiceWorker } from '@/app/install/serviceWorker';
import { mockApi, UNAUTHENTICATED } from '@/test/http';
import { renderApp } from '@/test/renderApp';
import { PHONE, setViewport } from '@/test/viewport';

// Install as an app (phase 9 design §4).
const publicFile = (name) => readFileSync(resolve(process.cwd(), 'public', name));
const pngSize = (name) => {
  const png = publicFile(name);
  return [png.readUInt32BE(16), png.readUInt32BE(20)];
};

describe('the app definition', () => {
  const manifest = JSON.parse(publicFile('manifest.webmanifest').toString());

  it('describes an installable app that opens at the home page', () => {
    expect(manifest).toMatchObject({ name: 'Rolespire', short_name: 'Rolespire', id: '/', start_url: '/', scope: '/', display: 'standalone' });
    expect(manifest.theme_color).toMatch(/^#[0-9A-F]{6}$/i);
    expect(manifest.background_color).toMatch(/^#[0-9A-F]{6}$/i);
  });

  it('has PNG icons of the sizes it claims, including a maskable one', () => {
    const sizes = manifest.icons.map((icon) => `${icon.sizes} ${icon.purpose ?? 'any'}`);
    expect(sizes).toEqual(expect.arrayContaining(['192x192 any', '512x512 any', '512x512 maskable']));
    for (const icon of manifest.icons) {
      const [width, height] = icon.sizes.split('x').map(Number);
      expect(pngSize(icon.src)).toEqual([width, height]);
    }
    expect(pngSize('apple-touch-icon.png')).toEqual([180, 180]);
  });

  it('is linked from the page with the iPhone icon and theme colours for light and dark', () => {
    const html = readFileSync(resolve(process.cwd(), 'index.html'), 'utf8');
    expect(html).toContain('<link rel="manifest" href="/manifest.webmanifest" />');
    expect(html).toContain('<link rel="apple-touch-icon" href="/apple-touch-icon.png" />');
    expect(html).toMatch(/<meta name="theme-color" content="#[0-9A-Fa-f]{6}" media="\(prefers-color-scheme: light\)" \/>/);
    expect(html).toMatch(/<meta name="theme-color" content="#[0-9A-Fa-f]{6}" media="\(prefers-color-scheme: dark\)" \/>/);
  });

  it('uses the peacock logo mark, also for the favicon', () => {
    const favicon = publicFile('favicon.svg').toString();
    expect(favicon).toContain('#0B6B6F');
    expect(favicon).not.toMatch(/#2E3A8C/i);
  });
});

describe('the offline page and service worker', () => {
  it('has an offline page whose Try again reloads the same address, query included, with no script', () => {
    const page = publicFile('offline.html').toString();
    expect(page).toContain('You’re offline');
    // An empty link is the current address (a GET form would drop the query: ?token=… on a reset link).
    expect(page).toMatch(/<a href=""[^>]*>Try again<\/a>/);
    expect(page).not.toMatch(/<form/i);
    expect(page).not.toMatch(/<script|onclick=/i);
  });

  it('only steps in when a page itself fails to load: everything else goes to the network', async () => {
    const handlers = {};
    const cached = new Response('offline page');
    const cache = { add: vi.fn(() => Promise.resolve()) };
    const sw = {
      self: {
        addEventListener: (type, handler) => (handlers[type] = handler),
        skipWaiting: vi.fn(),
        clients: { claim: vi.fn() },
        registration: { navigationPreload: { enable: vi.fn(() => Promise.resolve()) } },
      },
      caches: { open: vi.fn(() => Promise.resolve(cache)), match: vi.fn(() => Promise.resolve(cached)), keys: vi.fn(() => Promise.resolve(['old'])), delete: vi.fn() },
      fetch: vi.fn(() => Promise.reject(new TypeError('offline'))),
    };
    new Function('self', 'caches', 'fetch', publicFile('sw.js').toString())(sw.self, sw.caches, sw.fetch);

    const waits = [];
    handlers.install({ waitUntil: (promise) => waits.push(promise) });
    await Promise.all(waits);
    expect(cache.add).toHaveBeenCalledWith('/spa/offline.html'); // the only thing it keeps

    // Pages don't wait for the worker to start: the browser fetches them alongside (navigation preload).
    const activating = [];
    handlers.activate({ waitUntil: (promise) => activating.push(promise) });
    await Promise.all(activating);
    expect(sw.self.registration.navigationPreload.enable).toHaveBeenCalled();

    const preloaded = new Response('the page');
    let page;
    handlers.fetch({ request: { mode: 'navigate' }, preloadResponse: Promise.resolve(preloaded), respondWith: (response) => (page = response) });
    expect(await page).toBe(preloaded);
    expect(sw.fetch).not.toHaveBeenCalled();

    handlers.fetch({ request: { mode: 'navigate' }, preloadResponse: Promise.resolve(undefined), respondWith: (response) => (page = response) });
    expect(await page).toBe(cached); // offline: no preload, the network fails, the offline page

    const apiCall = { request: { mode: 'cors' }, respondWith: vi.fn() };
    handlers.fetch(apiCall);
    expect(apiCall.respondWith).not.toHaveBeenCalled();
  });

  it('is registered for the whole site in production only', () => {
    const register = vi.fn(() => Promise.resolve());
    registerServiceWorker({ production: false, container: { register } });
    expect(register).not.toHaveBeenCalled();

    registerServiceWorker({ production: true, container: { register } });
    expect(register).toHaveBeenCalledWith('/sw.js', { scope: '/' });
  });
});

describe('the Install app button', () => {
  afterEach(() => vi.restoreAllMocks());

  it('is hidden where the browser offers no way to install', async () => {
    mockApi({ 'GET auth/me': UNAUTHENTICATED });
    renderApp('/employers');

    expect(await screen.findByRole('contentinfo')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Install app' })).not.toBeInTheDocument();
  });

  it('appears when the browser offers it, and opens the browser’s own install prompt', async () => {
    mockApi({ 'GET auth/me': UNAUTHENTICATED });
    const user = userEvent.setup();
    renderApp('/employers');
    const footer = await screen.findByRole('contentinfo');

    const offer = new Event('beforeinstallprompt', { cancelable: true });
    offer.prompt = vi.fn();
    offer.userChoice = Promise.resolve({ outcome: 'accepted' });
    act(() => window.dispatchEvent(offer));

    await user.click(within(footer).getByRole('button', { name: 'Install app' }));
    expect(offer.prompt).toHaveBeenCalled();
    await waitFor(() => expect(within(footer).queryByRole('button', { name: 'Install app' })).not.toBeInTheDocument());
  });

  it('on iPhone, explains Add to Home Screen (Safari has no install prompt)', async () => {
    setViewport(PHONE);
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1');
    mockApi({ 'GET auth/me': UNAUTHENTICATED });
    const user = userEvent.setup();
    renderApp('/employers');

    await user.click(within(await screen.findByRole('contentinfo')).getByRole('button', { name: 'Install app' }));
    const help = screen.getByRole('dialog', { name: 'Install Rolespire' });
    expect(within(help).getByText(/Add to Home Screen/)).toBeInTheDocument();
  });

  it.each([
    ['WhatsApp', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 WhatsApp/2.24.20'],
    ['LinkedIn', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [LinkedInApp]/9.30.120'],
    ['Instagram', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 350.0.0.19.97'],
    ['Facebook', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [FBAN/FBIOS;FBAV/480.0.0.40.104]'],
  ])('is hidden in the %s in-app browser on iPhone (no Add to Home Screen there)', async (_app, agent) => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(agent);
    mockApi({ 'GET auth/me': UNAUTHENTICATED });
    renderApp('/employers');

    expect(await screen.findByRole('contentinfo')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Install app' })).not.toBeInTheDocument();
  });

  it('is hidden once running as the installed app', async () => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Safari/604.1');
    vi.stubGlobal('matchMedia', (query) => ({ matches: query.includes('display-mode: standalone'), media: query, addEventListener() {}, removeEventListener() {} }));
    mockApi({ 'GET auth/me': UNAUTHENTICATED });
    renderApp('/employers');

    expect(await screen.findByRole('contentinfo')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Install app' })).not.toBeInTheDocument();
  });
});
