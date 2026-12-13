import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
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

function setUp(extra = {}) {
  return mockApi({
    'GET auth/me': UNAUTHENTICATED,
    'GET reference-data': [200, { data: REFERENCE_DATA }],
    'GET jobs': [200, searchPage([])],
    'GET search-suggestions': (_init, url) => [200, { data: SUGGESTIONS[url.searchParams.get('field') ?? 'what'] }],
    ...extra,
  });
}

afterEach(() => {
  delete Element.prototype.scrollIntoView;
});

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

  it('clears old suggestions when new ones fail, and typing drops the arrow-key choice', async () => {
    setUp({
      'GET search-suggestions': (_init, url) =>
        url.searchParams.get('q') === 'rea' ? [200, { data: SUGGESTIONS.what }] : [429, { message: 'Too many requests.' }],
    });
    const user = userEvent.setup();
    renderApp('/');

    const what = await screen.findByRole('combobox', { name: 'Job title, skill or company' });
    await user.type(what, 'rea');
    await screen.findByRole('listbox');
    await user.keyboard('{ArrowDown}');
    expect(what).toHaveAttribute('aria-activedescendant');

    await user.type(what, 'l');
    expect(what).not.toHaveAttribute('aria-activedescendant'); // Enter now searches what was typed
    await waitFor(() => expect(screen.queryByRole('listbox')).not.toBeInTheDocument());
    expect(screen.queryByText('React Developer')).not.toBeInTheDocument();
  });

  it('keeps the highlighted suggestion in view', async () => {
    const scrolled = vi.fn();
    Element.prototype.scrollIntoView = scrolled;
    setUp();
    const user = userEvent.setup();
    renderApp('/');

    const what = await screen.findByRole('combobox', { name: 'Job title, skill or company' });
    await user.type(what, 'rea');
    const options = within(await screen.findByRole('listbox')).getAllByRole('option');
    await user.keyboard('{ArrowUp}'); // to the last one

    expect(scrolled.mock.contexts.at(-1)).toBe(options.at(-1));
    expect(scrolled).toHaveBeenLastCalledWith({ block: 'nearest' });
  });

  it('leaves arrow keys and Enter to the keyboard while a word is being composed (Hindi, Japanese…)', async () => {
    setUp();
    const user = userEvent.setup();
    renderApp('/');

    const what = await screen.findByRole('combobox', { name: 'Job title, skill or company' });
    await user.type(what, 'rea');
    await screen.findByRole('listbox');
    fireEvent.keyDown(what, { key: 'ArrowDown', isComposing: true });

    expect(what).not.toHaveAttribute('aria-activedescendant');
  });
});
