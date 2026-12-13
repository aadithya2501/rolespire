import { Link } from 'react-router';
import styles from './ProfileStrength.module.scss';

/** The score as a ring, 0–100 (spec: phase 9 design §2). */
export function StrengthRing({ score }) {
  return (
    <div
      className={styles.ring}
      style={{ '--percent': `${score}%` }}
      role="progressbar"
      aria-label="Profile strength"
      aria-valuenow={score}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <span>{score}</span>
    </div>
  );
}

/** Which form field each tip is about (by its `name`). */
const TIP_FIELDS = {
  headline: 'headline',
  headline_detail: 'headline',
  skills: 'skills',
  skills_five: 'skills',
  location: 'location_city',
  experience: 'years_experience',
  summary: 'bio',
  summary_detail: 'bio',
  preferences: 'desired_employment_type',
  links: 'linkedin_url',
};

const TIPS_SHOWN = 3;

function TipText({ tip }) {
  return (
    <>
      <span className={styles.tipText}>
        <strong>{tip.label}</strong>
        <span>{tip.hint}</span>
      </span>
      <span className={styles.points}>+{tip.points}</span>
    </>
  );
}

/**
 * On the profile page: the score, the level and the three tips worth most. A tip about a field
 * moves focus to it in `formId`; a resume tip leads to the resumes page.
 *
 * @param {{ strength: { score: number, level: string, tips: object[] }, formId: string }} props
 */
export function StrengthPanel({ strength, formId }) {
  const focusField = (key) => {
    const field = document.querySelector(`#${formId} [name="${TIP_FIELDS[key]}"]`);
    field?.focus();
    field?.scrollIntoView?.({ block: 'center' });
  };

  return (
    <section className={styles.panel} aria-labelledby="strength-title">
      <div className={styles.head}>
        <StrengthRing score={strength.score} />
        <div>
          <h2 id="strength-title">Profile strength</h2>
          <p className={styles.level}>{strength.level}</p>
        </div>
      </div>

      {strength.tips.length > 0 ? (
        <ul role="list" className={styles.tips}>
          {strength.tips.slice(0, TIPS_SHOWN).map((tip) => (
            <li key={tip.key}>
              {tip.target === 'resumes' ? (
                <Link to="/seeker/resumes" className={styles.tip}>
                  <TipText tip={tip} />
                </Link>
              ) : (
                <button type="button" className={styles.tip} onClick={() => focusField(tip.key)}>
                  <TipText tip={tip} />
                </button>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className={styles.muted}>Nothing left to add. Employers you apply to see a complete profile.</p>
      )}
    </section>
  );
}
