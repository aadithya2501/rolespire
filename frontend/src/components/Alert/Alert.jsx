import { Icon } from '../Icon/Icon';
import styles from './Alert.module.scss';

const ICONS = { info: 'alert', success: 'check', danger: 'alert', warning: 'alert' };

/**
 * Inline message for form- or page-level feedback. Danger alerts use
 * role="alert" (announced immediately); others use role="status".
 * @param {{ tone?: 'info'|'success'|'warning'|'danger', title?: string, children: React.ReactNode }} props
 */
export function Alert({ tone = 'info', title, children, className = '' }) {
  return (
    <div
      className={[styles.alert, styles[tone], className].filter(Boolean).join(' ')}
      role={tone === 'danger' ? 'alert' : 'status'}
    >
      <Icon name={ICONS[tone]} size={18} className={styles.icon} />
      <div className={styles.body}>
        {title && <p className={styles.title}>{title}</p>}
        <div>{children}</div>
      </div>
    </div>
  );
}
