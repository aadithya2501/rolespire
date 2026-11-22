import { useId, useState } from 'react';
import { PASSWORD_RULES } from '@/lib/validation';
import { Icon } from '../Icon/Icon';
import { TextField } from './TextField';
import styles from './Field.module.scss';

/**
 * Password input with a show/hide toggle and, optionally, a live checklist of
 * the password rules (for "create password" fields).
 */
export function PasswordField({ showRules = false, value = '', ...props }) {
  const [isVisible, setIsVisible] = useState(false);
  const rulesId = useId();

  return (
    <div className={styles.passwordField}>
      <TextField
        {...props}
        value={value}
        type={isVisible ? 'text' : 'password'}
        describedBy={showRules ? rulesId : undefined}
        trailing={
          <button
            type="button"
            className={styles.reveal}
            onClick={() => setIsVisible((visible) => !visible)}
            aria-label={isVisible ? 'Hide password' : 'Show password'}
            aria-pressed={isVisible}
          >
            <Icon name={isVisible ? 'eyeOff' : 'eye'} size={18} />
          </button>
        }
      />

      {showRules && (
        <ul id={rulesId} className={styles.rules} role="list" aria-label="Password requirements">
          {PASSWORD_RULES.map((rule) => {
            const met = rule.test(value);
            return (
              <li key={rule.id} className={met ? styles.ruleMet : undefined}>
                <Icon name={met ? 'check' : 'dot'} size={14} />
                {rule.label}
                <span className="visually-hidden">{met ? ' (met)' : ' (not met)'}</span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
