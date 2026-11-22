import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { Icon } from '../Icon/Icon';
import styles from './Toast.module.scss';

const ToastContext = createContext(null);
const DURATION_MS = 5000;

/**
 * Lightweight toast notifications. Messages are announced through a polite
 * live region and dismissed automatically (or with the close button).
 */
export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const nextId = useRef(0);

  const dismiss = useCallback((id) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const show = useCallback(
    (message, tone = 'success') => {
      const id = ++nextId.current;
      setToasts((current) => [...current.slice(-3), { id, message, tone }]);
      setTimeout(() => dismiss(id), DURATION_MS);
    },
    [dismiss],
  );

  const api = useMemo(
    () => ({
      success: (message) => show(message, 'success'),
      error: (message) => show(message, 'danger'),
      info: (message) => show(message, 'info'),
    }),
    [show],
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className={styles.region} role="status" aria-live="polite">
        {toasts.map((toast) => (
          <div key={toast.id} className={`${styles.toast} ${styles[toast.tone]}`}>
            <Icon name={toast.tone === 'danger' ? 'alert' : 'check'} size={18} className={styles.icon} />
            <p>{toast.message}</p>
            <button type="button" className={styles.close} aria-label="Dismiss notification" onClick={() => dismiss(toast.id)}>
              <Icon name="x" size={14} />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

/** @returns {{ success: (msg: string) => void, error: (msg: string) => void, info: (msg: string) => void }} */
export function useToast() {
  const context = useContext(ToastContext);
  if (!context) throw new Error('useToast must be used inside <ToastProvider>.');
  return context;
}
