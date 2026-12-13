import { Icon } from '@/components';
import { useInstallApp } from './useInstallApp';

/**
 * "Install app", where installing is possible (see useInstallApp); otherwise nothing.
 * `listItem` wraps it in an <li> for menus.
 *
 * @param {{ className?: string, icon?: boolean, listItem?: boolean }} props
 */
export function InstallAppButton({ className, icon = false, listItem = false }) {
  const { available, install, help } = useInstallApp();
  if (!available) return null;

  const button = (
    <button type="button" className={className} onClick={install}>
      {icon && <Icon name="download" size={18} />}
      Install app
    </button>
  );

  return (
    <>
      {listItem ? <li>{button}</li> : button}
      {help}
    </>
  );
}
