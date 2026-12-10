import styles from './Badge.module.scss';

/**
 * Compact status/metadata label.
 * @param {{ tone?: 'neutral'|'accent'|'success'|'warning'|'danger'|'signature', children: React.ReactNode }} props
 */
export function Badge({ tone = 'neutral', className = '', children }) {
  return <span className={[styles.badge, styles[tone], className].filter(Boolean).join(' ')}>{children}</span>;
}
