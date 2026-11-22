import styles from './CompanyMark.module.scss';

/** Company logo, or its initial on a quiet tile when there is no logo. */
export function CompanyMark({ company, size = 'md' }) {
  return (
    <span className={`${styles.mark} ${styles[size]}`} aria-hidden="true">
      {company.logo_url ? <img src={company.logo_url} alt="" loading="lazy" /> : company.name.trim().charAt(0).toUpperCase()}
    </span>
  );
}
