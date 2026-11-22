import { beforeEach, describe, expect, it, vi } from 'vitest';
import { lazyRoute } from './lazyRoute';

describe('lazyRoute', () => {
  beforeEach(() => sessionStorage.clear());

  it('loads the named component from the chunk', async () => {
    const Page = () => null;
    const route = lazyRoute(() => Promise.resolve({ Page }), 'Page');

    await expect(route()).resolves.toEqual({ Component: Page });
  });

  it('reloads once when a chunk is gone after a deploy', async () => {
    const reload = vi.fn();
    const failing = () => Promise.reject(new TypeError('Failed to fetch dynamically imported module'));

    const result = lazyRoute(failing, 'Page', reload)();
    await Promise.resolve();
    expect(reload).toHaveBeenCalledTimes(1);
    void result;

    // A second failure in the same session is a real error, not a stale chunk.
    await expect(lazyRoute(failing, 'Page', reload)()).rejects.toThrow('Failed to fetch');
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('allows another automatic reload after a successful load', async () => {
    const reload = vi.fn();
    const failing = () => Promise.reject(new Error('gone'));

    lazyRoute(failing, 'Page', reload)();
    await Promise.resolve();
    await lazyRoute(() => Promise.resolve({ Page: 1 }), 'Page', reload)();
    lazyRoute(failing, 'Page', reload)();
    await Promise.resolve();

    expect(reload).toHaveBeenCalledTimes(2);
  });
});
