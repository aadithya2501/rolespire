import { useId, useState } from 'react';
import { Button, Icon } from '@/components';
import styles from './SearchBox.module.scss';

/**
 * The Pay-first search box (spec 6.1a): role and place in one inked box with
 * the marigold Search button. Values are trimmed; empty ones are left out.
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

  function handleSubmit(event) {
    event.preventDefault();
    const search = {};
    if (query.trim()) search.q = query.trim();
    if (location.trim()) search.location = location.trim();
    onSearch(search);
  }

  return (
    <form role="search" className={[styles.box, styles[size], className].filter(Boolean).join(' ')} onSubmit={handleSubmit}>
      <div className={styles.field}>
        <label htmlFor={`${id}-q`} className="visually-hidden">
          Job title, skill or company
        </label>
        <Icon name="search" className={styles.icon} />
        <input
          id={`${id}-q`}
          className={styles.input}
          placeholder="Job title, skill or company"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          enterKeyHint="search"
          autoComplete="off"
          maxLength={100}
        />
      </div>
      <div className={styles.field}>
        <label htmlFor={`${id}-location`} className="visually-hidden">
          Location
        </label>
        <Icon name="mapPin" className={styles.icon} />
        <input
          id={`${id}-location`}
          className={styles.input}
          placeholder="City, state or Remote"
          value={location}
          onChange={(event) => setLocation(event.target.value)}
          enterKeyHint="search"
          autoComplete="off"
          maxLength={100}
        />
      </div>
      <Button type="submit" variant="signature" size={size} className={styles.submit}>
        Search
      </Button>
    </form>
  );
}
