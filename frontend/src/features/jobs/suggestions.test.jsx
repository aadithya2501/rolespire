import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { REFERENCE_DATA, searchPage } from '@/test/fixtures';
import { mockApi, requestsTo, UNAUTHENTICATED } from '@/test/http';
import { renderApp } from '@/test/renderApp';

// Suggestions while typing in the search boxes (phase 9 design §3).
const SUGGESTIONS = {
  what: [
    { kind: 'title', label: 'React Developer' },
    { kind: 'skill', label: 'React' },
    { kind: 'company', label: 'Reactive Labs' },
  ],
  where: [{ kind: 'place', label: 'Bengaluru' }],
};

function setUp() {
  return mockApi({
    'GET auth/me': UNAUTHENTICATED,
    'GET reference-data': [200, { data: REFERENCE_DATA }],
    'GET jobs': [200, searchPage([])],
    'GET search-suggestions': (_init, url) => [200, { data: SUGGESTIONS[url.searchParams.get('field') ?? 'what'] }],
  });
}

describe('search suggestions', () => {
  it('suggests as you type, from two characters, and searches the one you choose with the keyboard', async () => {
    const api = setUp();
    const user = userEvent.setup();
    const router = renderApp('/');

    const what = await screen.findByRole('combobox', { name: 'Job title, skill or company' });
    await user.type(what, 'r');
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(requestsTo(api, 'GET', 'search-suggestions')).toHaveLength(0);
    expect(what).toHaveAttribute('aria-expanded', 'false');

    await user.type(what, 'ea');
    const list = await screen.findByRole('listbox');
    expect(what).toHaveAttribute('aria-expanded', 'true');
    expect(what).toHaveAttribute('aria-controls', list.id);
    const options = within(list).getAllByRole('option');
    expect(options.map((option) => option.textContent)).toEqual(['React DeveloperJob title', 'ReactSkill', 'Reactive LabsCompany']);
    expect(requestsTo(api, 'GET', 'search-suggestions').at(-1).searchParams.get('q')).toBe('rea');

    await user.keyboard('{ArrowDown}{ArrowDown}');
    expect(what).toHaveAttribute('aria-activedescendant', options[1].id);
    expect(options[1]).toHaveAttribute('aria-selected', 'true');

    await user.keyboard('{Enter}');
    await waitFor(() => expect(router.state.location.pathname).toBe('/jobs'));
    expect(new URLSearchParams(router.state.location.search).get('q')).toBe('React');
  });

  it('closes on Escape and keeps what you typed', async () => {
    setUp();
    const user = userEvent.setup();
    renderApp('/');

    const what = await screen.findByRole('combobox', { name: 'Job title, skill or company' });
    await user.type(what, 'rea');
    await screen.findByRole('listbox');
    await user.keyboard('{Escape}');

    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(what).toHaveAttribute('aria-expanded', 'false');
    expect(what).toHaveValue('rea');
  });

  it('suggests places in the location box; a tap chooses one and searches', async () => {
    setUp();
    const user = userEvent.setup();
    const router = renderApp('/');

    const where = await screen.findByRole('combobox', { name: 'Location' });
    await user.type(where, 'ben');
    await user.click(await screen.findByRole('option', { name: /Bengaluru/ }));

    expect(where).toHaveValue('Bengaluru');
    await waitFor(() => expect(new URLSearchParams(router.state.location.search).get('location')).toBe('Bengaluru'));
  });
});
