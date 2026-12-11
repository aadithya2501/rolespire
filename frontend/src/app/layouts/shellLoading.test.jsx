import { screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { makePublicJob, REFERENCE_DATA } from '@/test/fixtures';
import { mockApi, requestsTo, SEEKER } from '@/test/http';
import { renderApp } from '@/test/renderApp';

// The signed-in layout's code, held back until the test lets it through.
const shell = vi.hoisted(() => {
  let open;
  const gate = new Promise((resolve) => {
    open = resolve;
  });
  return { gate, open: () => open() };
});
vi.mock('./SignedInShell', async (importOriginal) => {
  await shell.gate;
  return importOriginal();
});

describe('switching to the signed-in layout', () => {
  it('keeps the page on screen until the signed-in layout has loaded (never a blank page)', async () => {
    const job = makePublicJob();
    const api = mockApi({
      'GET auth/me': [200, { data: SEEKER }],
      'GET reference-data': [200, { data: REFERENCE_DATA }],
      [`GET jobs/${job.slug}`]: [200, { data: job, more_from_company: [], viewer_application: null }],
    });
    renderApp(`/jobs/${job.slug}`);

    // The session check has answered; the layout's code is still on its way.
    await waitFor(() => expect(requestsTo(api, 'GET', 'auth/me')).toHaveLength(1));
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(screen.getByRole('main')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: job.title })).toBeInTheDocument();

    shell.open();
    await waitFor(() => expect(screen.queryByRole('navigation', { name: 'Primary' })).not.toBeInTheDocument());
    expect(await screen.findByRole('heading', { level: 1, name: job.title })).toBeInTheDocument();
  });
});
