import { Button } from '../Button/Button';
import styles from './Pagination.module.scss';

/** Previous / "Page x of y" / Next. Renders nothing for a single page. */
export function Pagination({ page, lastPage, onChange, label = 'Pagination' }) {
  if (lastPage <= 1) return null;

  return (
    <nav className={styles.pagination} aria-label={label}>
      <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => onChange(page - 1)}>
        Previous
      </Button>
      <span className={styles.status}>
        Page {page} of {lastPage}
      </span>
      <Button variant="secondary" size="sm" disabled={page >= lastPage} onClick={() => onChange(page + 1)}>
        Next
      </Button>
    </nav>
  );
}
