import { useRef } from 'react';
import styles from './Tabs.module.scss';

/**
 * Filter tabs with optional counts (WAI-ARIA tabs pattern with roving
 * tabindex: arrow keys move between tabs, Home/End jump to the ends).
 *
 * @param {{ items: { value: string, label: string, count?: number }[], value: string,
 *           onChange: (value: string) => void, label: string }} props
 */
export function Tabs({ items, value, onChange, label }) {
  const refs = useRef([]);

  function handleKeyDown(event, index) {
    const last = items.length - 1;
    const next = {
      ArrowRight: index === last ? 0 : index + 1,
      ArrowLeft: index === 0 ? last : index - 1,
      Home: 0,
      End: last,
    }[event.key];

    if (next === undefined) return;
    event.preventDefault();
    refs.current[next]?.focus();
    onChange(items[next].value);
  }

  return (
    <div className={styles.tabs} role="tablist" aria-label={label}>
      {items.map((item, index) => {
        const selected = item.value === value;
        return (
          <button
            key={item.value}
            ref={(element) => {
              refs.current[index] = element;
            }}
            type="button"
            role="tab"
            aria-selected={selected}
            tabIndex={selected ? 0 : -1}
            className={styles.tab}
            onClick={() => onChange(item.value)}
            onKeyDown={(event) => handleKeyDown(event, index)}
          >
            {item.label}
            {/* The space (outside the span) keeps the accessible name readable: "Drafts 2", not "Drafts2". */}
            {item.count !== undefined && (
              <>
                {' '}
                <span className={styles.count}>{item.count}</span>
              </>
            )}
          </button>
        );
      })}
    </div>
  );
}
