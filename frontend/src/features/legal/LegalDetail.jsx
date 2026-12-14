import styles from './LegalPage.module.scss';

/** One of the operator's details from settings, or a marked blank until it is set. */
export function LegalDetail({ value }) {
  if (value === undefined) return <span className={styles.loading}>…</span>;
  if (!value) return <mark className={styles.blank}>[to be added]</mark>;
  return value;
}

/** An email address as a mail link (or a blank). */
export function LegalEmail({ value }) {
  if (!value) return <LegalDetail value={value} />;
  return <a href={`mailto:${value}`}>{value}</a>;
}
