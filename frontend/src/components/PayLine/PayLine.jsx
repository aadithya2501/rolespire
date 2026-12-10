import { payParts } from '@/lib/pay';
import styles from './PayLine.module.scss';

/**
 * The pay, first and large (the Pay-first signature), or "Pay not shown".
 * @param {{ job: { salary: object|null }, size?: 'md'|'lg', className?: string }} props
 */
export function PayLine({ job, size = 'md', className = '' }) {
  const pay = payParts(job.salary, { compact: size !== 'lg' });
  const classes = [styles.pay, styles[size], !pay && styles.hidden, className].filter(Boolean).join(' ');

  if (!pay) return <p className={classes}>Pay not shown</p>;

  return (
    <p className={classes}>
      <span className={styles.figure}>{pay.figure}</span>
      {pay.unit && <span className={styles.unit}>{pay.unit}</span>}
    </p>
  );
}
