import styles from './Skeleton.module.scss';

/** Shimmering placeholder shown while content loads. */
export function Skeleton({ width = '100%', height = '1rem', radius, className = '' }) {
  return (
    <span
      className={[styles.skeleton, className].filter(Boolean).join(' ')}
      style={{ width, height, borderRadius: radius }}
      aria-hidden="true"
    />
  );
}
