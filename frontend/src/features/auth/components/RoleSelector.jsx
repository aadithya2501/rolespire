import { Icon } from '@/components';
import { ROLES } from '../roles';
import styles from './RoleSelector.module.scss';

const OPTIONS = [
  {
    value: ROLES.SEEKER,
    icon: 'user',
    title: "I'm looking for work",
    description: 'Build a profile, upload your resume and track applications.',
  },
  {
    value: ROLES.EMPLOYER,
    icon: 'building',
    title: "I'm hiring",
    description: 'Post jobs and review applicants in one pipeline.',
  },
];

/** Accessible radio group rendered as two selectable cards. */
export function RoleSelector({ name = 'role', value, onChange, error }) {
  const errorId = error ? `${name}-error` : undefined;

  return (
    <fieldset className={styles.fieldset} aria-describedby={errorId} aria-invalid={error ? true : undefined}>
      <legend className={styles.legend}>How will you use the site?</legend>
      <div className={styles.options}>
        {OPTIONS.map((option) => (
          <label key={option.value} className={styles.option}>
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={value === option.value}
              onChange={onChange}
              className={styles.input}
            />
            <span className={styles.card}>
              <span className={styles.icon}>
                <Icon name={option.icon} />
              </span>
              <span className={styles.title}>{option.title}</span>
              <span className={styles.description}>{option.description}</span>
              <span className={styles.check} aria-hidden="true">
                <Icon name="check" size={14} strokeWidth={2.5} />
              </span>
            </span>
          </label>
        ))}
      </div>
      {error && (
        <p id={errorId} className={styles.error} role="alert">
          {error}
        </p>
      )}
    </fieldset>
  );
}
