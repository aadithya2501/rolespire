import { useEffect, useId, useRef, useState } from 'react';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { Icon } from '../Icon/Icon';
import styles from './TagInput.module.scss';

const sameTag = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();

/**
 * Tag input with async suggestions (WAI-ARIA combobox + listbox pattern).
 * Enter or comma adds the typed text or highlighted suggestion; Backspace in
 * an empty input removes the last tag.
 *
 * @param {{ value: string[], onChange: (tags: string[]) => void,
 *           fetchSuggestions?: (query: string, signal: AbortSignal) => Promise<string[]>, max?: number }} props
 */
export function TagInput({ label, name, value = [], onChange, fetchSuggestions, max = 15, hint, error, placeholder }) {
  const id = useId();
  const listId = `${id}-list`;
  const hintId = `${id}-hint`;
  const inputRef = useRef(null);
  const [input, setInput] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [isOpen, setIsOpen] = useState(false);
  const query = useDebouncedValue(input.trim(), 200);
  const isFull = value.length >= max;

  useEffect(() => {
    if (!fetchSuggestions || query === '') return undefined;

    const controller = new AbortController();
    fetchSuggestions(query, controller.signal).then(
      (names) => {
        setSuggestions(names.filter((name) => !value.some((tag) => sameTag(tag, name))));
        setActiveIndex(-1);
      },
      () => setSuggestions([]),
    );
    return () => controller.abort();
  }, [query, fetchSuggestions, value]);

  const visibleSuggestions = input.trim() === '' ? [] : suggestions;
  const showList = isOpen && visibleSuggestions.length > 0;

  function addTag(raw) {
    const tag = raw.replace(/,/g, ' ').replace(/\s+/g, ' ').trim();
    setInput('');
    setSuggestions([]);
    setActiveIndex(-1);

    if (tag === '' || isFull || value.some((existing) => sameTag(existing, tag))) return;
    onChange([...value, tag]);
  }

  function removeTag(index) {
    onChange(value.filter((_, i) => i !== index));
    inputRef.current?.focus();
  }

  function handleKeyDown(event) {
    switch (event.key) {
      case 'Enter':
      case ',':
        if (input.trim() !== '' || activeIndex >= 0) {
          event.preventDefault();
          addTag(activeIndex >= 0 ? visibleSuggestions[activeIndex] : input);
        }
        break;
      case 'ArrowDown':
        if (visibleSuggestions.length) {
          event.preventDefault();
          setIsOpen(true);
          setActiveIndex((index) => (index + 1) % visibleSuggestions.length);
        }
        break;
      case 'ArrowUp':
        if (visibleSuggestions.length) {
          event.preventDefault();
          setActiveIndex((index) => (index <= 0 ? visibleSuggestions.length - 1 : index - 1));
        }
        break;
      case 'Escape':
        setIsOpen(false);
        setActiveIndex(-1);
        break;
      case 'Backspace':
        if (input === '' && value.length) removeTag(value.length - 1);
        break;
      default:
    }
  }

  return (
    <div className={[styles.field, error && styles.hasError].filter(Boolean).join(' ')}>
      <label htmlFor={id} className={styles.label}>
        {label}
      </label>

      <div className={styles.control} onClick={() => inputRef.current?.focus()}>
        <ul className={styles.tags} role="list" aria-label={`Selected ${label.toLowerCase()}`}>
          {value.map((tag, index) => (
            <li key={tag} className={styles.tag}>
              {tag}
              <button
                type="button"
                className={styles.remove}
                aria-label={`Remove ${tag}`}
                onClick={(event) => {
                  event.stopPropagation();
                  removeTag(index);
                }}
              >
                <Icon name="x" size={12} strokeWidth={2.5} />
              </button>
            </li>
          ))}
        </ul>

        <input
          ref={inputRef}
          id={id}
          name={name}
          className={styles.input}
          value={input}
          disabled={isFull}
          placeholder={isFull ? `Maximum of ${max} reached` : placeholder}
          onChange={(event) => {
            setInput(event.target.value);
            setIsOpen(true);
          }}
          onKeyDown={handleKeyDown}
          onBlur={() => setIsOpen(false)}
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={showList}
          aria-controls={listId}
          aria-activedescendant={showList && activeIndex >= 0 ? `${listId}-${activeIndex}` : undefined}
          aria-describedby={hintId}
          aria-invalid={error ? true : undefined}
        />

        {showList && (
          <ul id={listId} className={styles.suggestions} role="listbox" aria-label={`${label} suggestions`}>
            {visibleSuggestions.map((name, index) => (
              <li
                key={name}
                id={`${listId}-${index}`}
                role="option"
                aria-selected={index === activeIndex}
                className={styles.option}
                // mousedown (not click) so the input doesn't blur first.
                onMouseDown={(event) => {
                  event.preventDefault();
                  addTag(name);
                }}
              >
                {name}
              </li>
            ))}
          </ul>
        )}
      </div>

      <p id={hintId} className={error ? styles.error : styles.hint} role={error ? 'alert' : undefined}>
        {error ?? hint ?? `Press Enter to add. ${value.length}/${max}`}
      </p>
    </div>
  );
}
