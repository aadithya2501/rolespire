import { screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { mockApi, UNAUTHENTICATED } from '@/test/http';
import { renderApp } from '@/test/renderApp';

const shell = vi.hoisted(() => ({ loads: 0 }));
vi.mock('./SignedInShell', async (importOriginal) => {
  shell.loads += 1;
  return importOriginal();
});

// Order matters: the layout's module loads once per file.
describe('fetching the signed-in layout early', () => {
  it('leaves it alone in a browser that was never signed in', async () => {
    mockApi({
      'GET auth/me': UNAUTHENTICATED,
      'GET jobs': [200, { data: [], meta: { total: 0, last_page: 1, current_page: 1 } }],
    });
    renderApp('/');

    expect(await screen.findByRole('heading', { level: 1 })).toBeInTheDocument();
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(shell.loads).toBe(0);
  });

  it('starts at start-up, on any page, in a browser that was signed in', async () => {
    localStorage.setItem('rolespire.session', '1');
    mockApi({
      'GET auth/me': UNAUTHENTICATED,
      'GET jobs': [200, { data: [], meta: { total: 0, last_page: 1, current_page: 1 } }],
    });
    renderApp('/'); // the home page sits outside the signed-in switch

    await vi.waitFor(() => expect(shell.loads).toBe(1));
  });
});
