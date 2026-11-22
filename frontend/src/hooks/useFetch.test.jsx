import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useFetch } from './useFetch';

describe('useFetch', () => {
  it('starts loading, then exposes data', async () => {
    const loader = vi.fn().mockResolvedValue('ok');
    const { result } = renderHook(() => useFetch(loader, 'a'));

    expect(result.current.isLoading).toBe(true);
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.data).toBe('ok');
    expect(result.current.error).toBeNull();
  });

  it('exposes errors', async () => {
    const failure = new Error('boom');
    const { result } = renderHook(() => useFetch(() => Promise.reject(failure), 'a'));

    await waitFor(() => expect(result.current.error).toBe(failure));
    expect(result.current.isLoading).toBe(false);
  });

  it('refetches when the key changes and aborts the previous request', async () => {
    const signals = [];
    const loader = vi.fn((signal) => {
      signals.push(signal);
      return Promise.resolve(signals.length);
    });

    const { result, rerender } = renderHook(({ key }) => useFetch(loader, key), {
      initialProps: { key: 'q=react' },
    });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    rerender({ key: 'q=laravel' });
    expect(result.current.isLoading).toBe(true);
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(signals[0].aborted).toBe(true);
    expect(result.current.data).toBe(signals.length);
  });

  it('reload() runs the loader again for the same key', async () => {
    const loader = vi.fn().mockResolvedValue('ok');
    const { result } = renderHook(() => useFetch(loader, 'a'));
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    const callsBefore = loader.mock.calls.length;

    act(() => result.current.reload());

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(loader.mock.calls.length).toBe(callsBefore + 1);
  });
});
