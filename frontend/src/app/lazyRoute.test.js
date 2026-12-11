import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { lazyRoute } from './lazyRoute';

const gone = () => Promise.reject(new TypeError('Failed to fetch dynamically imported module'));

describe('lazyRoute', () => {
  beforeEach(() => sessionStorage.clear());
  afterEach(() => vi.useRealTimers());

  it('loads the named component from the chunk', async () => {
    const Page = () => null;
    const route = lazyRoute(() => Promise.resolve({ Page }), 'Page');

    await expect(route()).resolves.toEqual({ Component: Page });
  });

  it('reloads once when a chunk is gone after a deploy', async () => {
    const reload = vi.fn();

    const result = lazyRoute(gone, 'Page', reload)();
    await Promise.resolve();
    expect(reload).toHaveBeenCalledTimes(1);
    void result;

    // A second failure right after the reload is a real error, not a stale chunk.
    await expect(lazyRoute(gone, 'Page', reload)()).rejects.toThrow('Failed to fetch');
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('never reloads in a loop: another chunk loading fine does not allow a second reload', async () => {
    const reload = vi.fn();

    lazyRoute(gone, 'Page', reload)();
    await Promise.resolve();
    await lazyRoute(() => Promise.resolve({ Page: 1 }), 'Page', reload)();
    await expect(lazyRoute(gone, 'Page', reload)()).rejects.toThrow();

    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('reloads again for a later deploy, once a while has passed', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const reload = vi.fn();

    lazyRoute(gone, 'Page', reload)();
    await Promise.resolve();
    vi.setSystemTime(Date.now() + 10 * 60 * 1000);
    lazyRoute(gone, 'Page', reload)();
    await Promise.resolve();

    expect(reload).toHaveBeenCalledTimes(2);
  });

  it('does not reload while offline (the page would only become the browser’s offline error)', async () => {
    const reload = vi.fn();
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);

    await expect(lazyRoute(gone, 'Page', reload)()).rejects.toThrow();
    expect(reload).not.toHaveBeenCalled();
  });
});
