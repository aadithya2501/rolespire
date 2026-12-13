import { useId, useState } from 'react';
import { Button } from '@/components';
import styles from './SearchBox.module.scss';
import { SuggestInput } from './SuggestInput';

/**
 * The Pay-first search box (spec 6.1a): role and place in one inked box with
 * the marigold Search button. Values are trimmed; empty ones are left out. Both fields
 * suggest as you type (SuggestInput); choosing a suggestion searches straight away.
 *
 * @param {{
 *   initialQuery?: string, initialLocation?: string,
 *   onSearch: (search: { q?: string, location?: string }) => void,
 *   size?: 'md'|'lg', className?: string,
 * }} props
 */
export function SearchBox({ initialQuery = '', initialLocation = '', onSearch, size = 'md', className = '' }) {
  const id = useId();
  const [query, setQuery] = useState(initialQuery);
  const [location, setLocation] = useState(initialLocation);

  function search(what, where) {
    const found = {};
    if (what.trim()) found.q = what.trim();
    if (where.trim()) found.location = where.trim();
    onSearch(found);
  }

  function handleSubmit(event) {
    event.preventDefault();
    search(query, location);
  }

  return (
    <form role="search" className={[styles.box, styles[size], className].filter(Boolean).join(' ')} onSubmit={handleSubmit}>
      <SuggestInput
        id={`${id}-q`}
        field="what"
        label="Job title, skill or company"
        icon="search"
        placeholder="Job title, skill or company"
        value={query}
        onChange={setQuery}
        onPick={(label) => search(label, location)}
      />
      <SuggestInput
        id={`${id}-location`}
        field="where"
        label="Location"
        icon="mapPin"
        placeholder="City, state or Remote"
        value={location}
        onChange={setLocation}
        onPick={(label) => search(query, label)}
      />
      <Button type="submit" variant="signature" size={size} className={styles.submit}>
        Search
      </Button>
    </form>
  );
}
