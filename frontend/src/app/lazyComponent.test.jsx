import { Suspense } from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { lazyComponent } from './lazyRoute';

describe('lazyComponent', () => {
  beforeEach(() => sessionStorage.clear());

  it('renders the named export once its chunk arrives; preloading shares the one request', async () => {
    const chunk = vi.fn(() => Promise.resolve({ Greeting: ({ name }) => <p>Hello {name}</p> }));
    const Greeting = lazyComponent(chunk, 'Greeting');

    Greeting.preload(); // e.g. when a pointer reaches the button that needs it
    render(
      <Suspense fallback={<p>Loading…</p>}>
        <Greeting name="Asha" />
      </Suspense>,
    );

    expect(await screen.findByText('Hello Asha')).toBeInTheDocument();
    expect(chunk).toHaveBeenCalledTimes(1);
  });

  it('reloads the page once when its chunk is gone after a deploy', async () => {
    const reload = vi.fn();
    const Gone = lazyComponent(
      () => Promise.reject(new TypeError('Failed to fetch dynamically imported module')),
      'Gone',
      reload,
    );

    render(
      <Suspense fallback={<p>Loading…</p>}>
        <Gone />
      </Suspense>,
    );

    await waitFor(() => expect(reload).toHaveBeenCalledTimes(1));
    expect(screen.getByText('Loading…')).toBeInTheDocument();
  });

  it('a failed preload is not an unhandled error', async () => {
    sessionStorage.setItem('lazy-route-reloaded', '1'); // already reloaded once: failures are real
    const Broken = lazyComponent(() => Promise.reject(new Error('gone')), 'Broken', vi.fn());

    expect(() => Broken.preload()).not.toThrow();
    await new Promise((resolve) => setTimeout(resolve, 0)); // an unhandled rejection would fail the run
  });
});
