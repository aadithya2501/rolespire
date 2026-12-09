import styles from './Timeline.module.scss';

const dateFormat = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

/**
 * Vertical history, newest first. The first item is marked as the current one.
 * @param {{ items: { id: string|number, title: string, date: string, detail?: string }[], label: string }} props
 */
export function Timeline({ items, label }) {
  return (
    <ol className={styles.timeline} aria-label={label}>
      {items.map((item, index) => (
        <li key={item.id} className={index === 0 ? styles.current : undefined} aria-current={index === 0 ? 'step' : undefined}>
          <span className={styles.marker} aria-hidden="true" />
          <div className={styles.body}>
            <p className={styles.title}>{item.title}</p>
            <p className={styles.date}>
              <time dateTime={item.date}>{dateFormat.format(new Date(item.date))}</time>
            </p>
            {item.detail && <p className={styles.detail}>{item.detail}</p>}
          </div>
        </li>
      ))}
    </ol>
  );
}
