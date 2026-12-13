import { useEffect, useState } from 'react';
import { fetchSearchSuggestions } from '@/api/jobs';
import { Icon } from '@/components';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import styles from './SearchBox.module.scss';

const KIND_LABELS = { title: 'Job title', skill: 'Skill', company: 'Company', place: 'Place' };
const MIN_LENGTH = 2;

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
  const [found, setFound] = useState([]);
  const [active, setActive] = useState(-1);
  const [dismissed, setDismissed] = useState(false);
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!focused || term.length < MIN_LENGTH) return undefined;
    const controller = new AbortController();
    fetchSearchSuggestions(term, field, { signal: controller.signal }).then(
      (options) => {
        setFound(options);
        setActive(-1);
      },
      () => {}, // aborted or failed: no suggestions, nothing else changes
    );
    return () => controller.abort();
  }, [term, field, focused]);

  const options = typed.length >= MIN_LENGTH ? found : [];
  const open = focused && !dismissed && options.length > 0;

  function pick(option) {
    onChange(option.label);
    setDismissed(true);
    setActive(-1);
    onPick(option.label);
  }

  function handleKeyDown(event) {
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
        }}
        onKeyDown={handleKeyDown}
        onFocus={() => setFocused(true)}
        onBlur={() => {
          setFocused(false);
          setActive(-1);
        }}
        enterKeyHint="search"
        autoComplete="off"
        maxLength={100}
      />
      {open && (
        <ul id={listId} role="listbox" aria-label={`${label} suggestions`} className={styles.suggestions}>
          {options.map((option, index) => (
            <li
              key={`${option.kind}:${option.label}`}
              id={`${listId}-${index}`}
              role="option"
              aria-selected={index === active}
              className={styles.suggestion}
              // Keep focus in the field, so the list doesn't close before the tap lands.
              onMouseDown={(event) => event.preventDefault()}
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
