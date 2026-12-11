import { Suspense } from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { lazyComponent } from './lazyRoute';

const gone = () => Promise.reject(new TypeError('Failed to fetch dynamically imported module'));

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
    const Gone = lazyComponent(gone, 'Gone', { reload });

    render(
      <Suspense fallback={<p>Loading…</p>}>
        <Gone />
      </Suspense>,
    );

    await waitFor(() => expect(reload).toHaveBeenCalledTimes(1));
    expect(screen.getByText('Loading…')).toBeInTheDocument();
  });

  it('a preload never reloads the page and is never an unhandled error', async () => {
    const reload = vi.fn();
    const Later = lazyComponent(gone, 'Later', { reload });

    expect(() => Later.preload()).not.toThrow();
    await new Promise((resolve) => setTimeout(resolve, 0)); // an unhandled rejection would fail the run
    expect(reload).not.toHaveBeenCalled();
  });

  it('an optional part never reloads the page: its failure goes to the nearest error boundary', async () => {
    const reload = vi.fn();
    const Extra = lazyComponent(gone, 'Extra', { reload, optional: true });
    const onError = vi.spyOn(console, 'error').mockImplementation(() => {});

    const { OptionalBoundary } = await import('./OptionalBoundary');
    render(
      <>
        <p>The page</p>
        <OptionalBoundary fallback={<p>Without the extra</p>}>
          <Suspense fallback={<p>Loading…</p>}>
            <Extra />
          </Suspense>
        </OptionalBoundary>
      </>,
    );

    expect(await screen.findByText('Without the extra')).toBeInTheDocument();
    expect(screen.getByText('The page')).toBeInTheDocument();
    expect(reload).not.toHaveBeenCalled();
    onError.mockRestore();
  });
});
