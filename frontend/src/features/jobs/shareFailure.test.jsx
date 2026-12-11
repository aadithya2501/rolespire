import { screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { makePublicJob, REFERENCE_DATA } from '@/test/fixtures';
import { mockApi, UNAUTHENTICATED } from '@/test/http';
import { renderApp } from '@/test/renderApp';
import { DESKTOP, setViewport } from '@/test/viewport';

// The share menu's code cannot load (a proxy, a content blocker, a half-finished deploy).
vi.mock('./components/ShareMenu', () => {
  throw new TypeError('Failed to fetch dynamically imported module');
});

describe('when the share menu cannot load', () => {
  it('drops the Share button and keeps the job page', async () => {
    setViewport(DESKTOP);
    const job = makePublicJob();
    mockApi({
      'GET auth/me': UNAUTHENTICATED,
      'GET reference-data': [200, { data: REFERENCE_DATA }],
      [`GET jobs/${job.slug}`]: [200, { data: job, more_from_company: [], viewer_application: null }],
    });
    vi.spyOn(console, 'error').mockImplementation(() => {});
    renderApp(`/jobs/${job.slug}`);

    expect(await screen.findByRole('heading', { level: 1, name: job.title })).toBeInTheDocument();
    // No stand-in left behind that looks like a button but does nothing.
    await waitFor(() => expect(screen.queryByText('Share')).not.toBeInTheDocument());
    expect(screen.getByRole('link', { name: 'Sign in to save' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: job.title })).toBeInTheDocument();
  });
});
