import { useEffect, useState } from 'react';
import { fetchSearchSuggestions } from '@/api/jobs';
import { Icon } from '@/components';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import styles from './SearchBox.module.scss';

const KIND_LABELS = { title: 'Job title', skill: 'Skill', company: 'Company', place: 'Place' };
const MIN_LENGTH = 2;
const MAX_LENGTH = 60; // as the API accepts

/**
 * One field of the search box with suggestions as you type (phase 9 design §3): a WAI-ARIA 1.2
 * combobox with a listbox popup. Arrow keys move through the suggestions, Enter or a tap
 * chooses one (`onPick`), Escape closes the list. Suggestions are a help: if they fail to load,
 * the field works as before.
 *
 * @param {{ id: string, field: 'what'|'where', label: string, icon: string, placeholder: string,
 *   value: string, onChange: (value: string) => void, onPick: (label: string) => void }} props
 */
export function SuggestInput({ id, field, label, icon, placeholder, value, onChange, onPick }) {
  const listId = `${id}-list`;
  const typed = value.trim();
  const term = useDebouncedValue(typed, 200);
  // Suggestions and the words they are for: shown only for those words, never for others.
  const [found, setFound] = useState({ term: '', options: [] });
  const [active, setActive] = useState(-1);
  const [dismissed, setDismissed] = useState(false);
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!focused || term.length < MIN_LENGTH || term.length > MAX_LENGTH) return undefined;
    const controller = new AbortController();
    fetchSearchSuggestions(term, field, { signal: controller.signal }).then(
      (options) => {
        setFound({ term, options });
        setActive(-1);
      },
      (error) => {
        // Failed (too many requests, offline): none, rather than the last word's. Aborted: a newer one is coming.
        if (error?.name !== 'AbortError') setFound({ term, options: [] });
      },
    );
    return () => controller.abort();
  }, [term, field, focused]);

  const options = typed.length >= MIN_LENGTH && found.term === term ? found.options : [];
  const open = focused && !dismissed && options.length > 0;

  function pick(option) {
    onChange(option.label);
    setDismissed(true);
    setActive(-1);
    onPick(option.label);
  }

  // The highlighted option stays in view (focus stays in the field, so the browser won't scroll it).
  useEffect(() => {
    if (open && active >= 0) document.getElementById(`${listId}-${active}`)?.scrollIntoView?.({ block: 'nearest' });
  }, [open, active, listId]);

  function handleKeyDown(event) {
    // While an input method is composing a word (Hindi, Japanese…), its keys are its own.
    if (event.nativeEvent.isComposing || event.keyCode === 229) return;
    if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && options.length > 0) {
      event.preventDefault();
      setDismissed(false);
      setActive((index) => {
        if (event.key === 'ArrowDown') return (index + 1) % options.length;
        return index <= 0 ? options.length - 1 : index - 1;
      });
    } else if (event.key === 'Enter' && open && active >= 0) {
      event.preventDefault(); // choose the suggestion instead of submitting what was typed
      pick(options[active]);
    } else if (event.key === 'Escape' && open) {
      event.preventDefault();
      setDismissed(true);
      setActive(-1);
    }
  }

  return (
    <div className={styles.field}>
      <label htmlFor={id} className="visually-hidden">
        {label}
      </label>
      <Icon name={icon} className={styles.icon} />
      <input
        id={id}
        className={styles.input}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={open && active >= 0 ? `${listId}-${active}` : undefined}
        placeholder={placeholder}
        value={value}
        onChange={(event) => {
          onChange(event.target.value);
          setDismissed(false);
          setActive(-1); // Enter searches what was typed until an arrow key picks a suggestion
        }}
        onKeyDown={handleKeyDown}
        onFocus={() => setFocused(true)}
        onBlur={() => {
          setFocused(false);
          setActive(-1);
        }}
        enterKeyHint="search"
        autoComplete="off"
        maxLength={MAX_LENGTH}
      />
      {open && (
        <ul
          id={listId}
          role="listbox"
          aria-label={`${label} suggestions`}
          className={styles.suggestions}
          // Keep focus in the field, so the list doesn't close before a tap or a scrollbar drag lands.
          onMouseDown={(event) => event.preventDefault()}
        >
          {options.map((option, index) => (
            <li
              key={`${option.kind}:${option.label}`}
              id={`${listId}-${index}`}
              role="option"
              aria-selected={index === active}
              className={styles.suggestion}
              onClick={() => pick(option)}
            >
              <span>{option.label}</span>
              <span className={styles.kind}>{KIND_LABELS[option.kind]}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
