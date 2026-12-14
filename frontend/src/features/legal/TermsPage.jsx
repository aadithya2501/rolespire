import { Link } from 'react-router';
import { APP_NAME } from '@/config';
import { usePageTitle } from '@/hooks/usePageTitle';
import { useReferenceData } from '@/hooks/useReferenceData';
import { LegalDetail, LegalEmail } from './LegalDetail';
import { POLICY_UPDATED } from './PrivacyPage';
import styles from './LegalPage.module.scss';

/** The terms of use (privacy spec §5.1): a plain-language draft for a lawyer to check. */
export function TermsPage() {
  usePageTitle('Terms of use');
  const { data } = useReferenceData();
  const legal = data?.legal ?? {};
  const known = Boolean(data);

  return (
    <article className={`container ${styles.page}`}>
      <h1>Terms of use</h1>
      <p className={styles.updated}>{POLICY_UPDATED}</p>

      <div className={styles.prose}>
        <p>
          These terms are the rules for using {APP_NAME}, run by <LegalDetail value={known ? legal.name : undefined} />.
          By creating an account you agree to them and to our <Link to="/privacy">Privacy policy</Link>.
        </p>

        <h2>Who can use it</h2>
        <p>You must be 18 or older. One account per person, with your real name and an email address you use.</p>

        <h2>Your account</h2>
        <p>
          Keep your password to yourself. You’re responsible for what is done with your account. You can delete it at
          any time from your Account page.
        </p>

        <h2>If you look for work</h2>
        <p>Keep your profile and resumes honest and your own.</p>

        <h2>If you hire</h2>
        <ul>
          <li>Post only real jobs at your own company, with honest pay and details.</li>
          <li>
            You must never ask job seekers for money: no registration, training or “security” fees, for any reason.
          </li>
          <li>Don’t discriminate, and use applicants’ details only to consider them for the job they applied to.</li>
        </ul>

        <h2>Reports and moderation</h2>
        <p>
          Anyone can report a job. A job reported by several people is hidden until our moderators look at it. We may
          remove listings and suspend accounts that break these terms, and we’ll tell you why by email.
        </p>

        <h2>Your content</h2>
        <p>
          What you post stays yours. You let us store it and show it to the people it’s meant for (for example, your
          job to job seekers, your application to that employer), so the site can work.
        </p>

        <h2>No guarantees</h2>
        <p>
          We help people find each other; we don’t promise any job, hire or result, and we don’t check every listing
          before it goes live. As far as the law allows, we aren’t responsible for what employers and job seekers do.
        </p>

        <h2>Changes</h2>
        <p>
          If we change these terms, we’ll update the date at the top and, for important changes, tell you before they
          apply.
        </p>

        <h2>Contact</h2>
        <p>
          Questions or complaints: <LegalEmail value={known ? legal.grievance_email : undefined} />. Indian law
          applies to these terms.
        </p>
      </div>
    </article>
  );
}
