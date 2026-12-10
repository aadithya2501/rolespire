import { Link } from 'react-router';
import { Icon } from '../Icon/Icon';
import styles from './Button.module.scss';

/**
 * Primary action control.
 *
 * @param {object} props
 * @param {'primary'|'secondary'|'ghost'|'danger'|'signature'} [props.variant] signature = marigold, for search submit only
 * @param {'sm'|'md'|'lg'} [props.size]
 * @param {string} [props.to] Renders a router <Link> instead of a <button>
 * @param {string} [props.href] Renders a plain <a> (downloads, other sites)
 * @param {boolean} [props.isLoading] Shows a spinner and disables the button
 * @param {string} [props.iconStart] / [props.iconEnd] Icon names
 * @param {boolean} [props.block] Full-width
 */
export function Button({
  variant = 'primary',
  size = 'md',
  to,
  href,
  isLoading = false,
  iconStart,
  iconEnd,
  block = false,
  className = '',
  children,
  disabled,
  type = 'button',
  ...rest
}) {
  const classes = [
    styles.button,
    styles[variant],
    styles[size],
    block && styles.block,
    isLoading && styles.loading,
    className,
  ]
    .filter(Boolean)
    .join(' ');

  const iconSize = size === 'sm' ? 16 : 18;
  const content = (
    <>
      {isLoading && <span className={styles.spinner} aria-hidden="true" />}
      {!isLoading && iconStart && <Icon name={iconStart} size={iconSize} />}
      <span className={styles.label}>{children}</span>
      {iconEnd && <Icon name={iconEnd} size={iconSize} className={styles.iconEnd} />}
    </>
  );

  // A plain link outside the app (e.g. a file download).
  if (href) {
    return (
      <a href={href} className={classes} {...rest}>
        {content}
      </a>
    );
  }

  if (to) {
    return (
      <Link to={to} className={classes} {...rest}>
        {content}
      </Link>
    );
  }

  return (
    <button
      type={type}
      className={classes}
      disabled={disabled || isLoading}
      aria-busy={isLoading || undefined}
      {...rest}
    >
      {content}
    </button>
  );
}
