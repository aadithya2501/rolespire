import { useSyncExternalStore } from 'react';
import { Icon } from '@/components';
import styles from './Essentials.module.scss';

function subscribe(onChange) {
  window.addEventListener('online', onChange);
  window.addEventListener('offline', onChange);
  return () => {
    window.removeEventListener('online', onChange);
    window.removeEventListener('offline', onChange);
  };
}

/** A notice while the device has no connection (common on the move). */
export function OfflineNotice() {
  const online = useSyncExternalStore(subscribe, () => navigator.onLine, () => true);
  if (online) return null;

  return (
    <div className={styles.offline} role="status">
      <Icon name="alert" size={18} />
      You’re offline. Searching and saving will work again when you’re back online.
    </div>
  );
}
