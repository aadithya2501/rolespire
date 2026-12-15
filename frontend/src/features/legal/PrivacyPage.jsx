import { Link } from 'react-router';
import { APP_NAME } from '@/config';
import { usePageTitle } from '@/hooks/usePageTitle';
import { useReferenceData } from '@/hooks/useReferenceData';
import { LegalDetail, LegalEmail } from './LegalDetail';
import styles from './LegalPage.module.scss';

export const POLICY_UPDATED = 'Last updated 15 December 2026';

const CAPTCHA_NAMES = { turnstile: 'Cloudflare Turnstile', recaptcha: 'Google reCAPTCHA' };

/** The robot check switched on for this site (Laravel's meta tag), by name, or null when it is off. */
function captchaProvider() {
  const provider = document.querySelector('meta[name="captcha-provider"]')?.content;
  return CAPTCHA_NAMES[provider] ?? null;
}

/**
 * The privacy policy (privacy spec §5.1): what the site actually keeps, why, who
 * sees it, for how long, and what people can do. A plain-language draft; the
 * operator's details come from settings and show as blanks until set.
 */
export function PrivacyPage() {
  usePageTitle('Privacy policy');
  const { data } = useReferenceData();
  const legal = data?.legal ?? {};
  const known = Boolean(data);
  const detail = (key) => <LegalDetail value={known ? legal[key] : undefined} />;
  const captcha = captchaProvider();

  return (
    <article className={`container ${styles.page}`}>
      <h1>Privacy policy</h1>
      <p className={styles.updated}>{POLICY_UPDATED}</p>

      <div className={styles.prose}>
        <p>
          {APP_NAME} is run by {detail('name')}, {detail('address')}. This page says what we keep about you, why, who
          sees it, how long we keep it, and what you can do about it. We wrote it in plain language; if anything is
          unclear, write to us (see the end of this page).
        </p>

        <h2>What we keep</h2>
        <ul>
          <li>
            <strong>Your account:</strong> your name, email address and password (stored scrambled, so nobody can read
            it), whether you look for work or hire, when you joined, when you agreed to this policy, and which emails
            you want from us.
          </li>
          <li>
            <strong>If you look for work:</strong> your profile (headline, about you, phone number, city, experience,
            the work and pay you want, your links and skills), the resumes you upload, the jobs you save, the
            applications you send (with a copy of the resume and the cover letter you sent) and the jobs you report.
          </li>
          <li>
            <strong>If you hire:</strong> your company profile and logo, the jobs you post, and the notes you keep
            about applicants.
          </li>
          <li>
            <strong>Technical details:</strong> your IP address and browser, used to keep you signed in, to stop
            abuse (limits on how often things can be done) and in our server logs.
          </li>
        </ul>

        <h2>Why we keep it</h2>
        <p>
          To run {APP_NAME}: to show jobs, to let you apply and employers reply, to send the emails you chose, and to
          keep the site safe from scams and abuse. We don’t sell your data and we don’t show advertising.
        </p>

        <h2>Who sees it</h2>
        <ul>
          <li>
            An employer sees your profile, the resume and cover letter you sent only when you apply to one of their
            jobs.
          </li>
          <li>Anyone can see published jobs and company pages.</li>
          <li>Nobody but our moderators sees reports, and they never see who sent one.</li>
          <li>
            Our hosting provider ({detail('hosting')}) stores the data, and our email provider ({detail('email_provider')})
            sends our emails. They act only on our instructions.
          </li>
          {captcha && (
            <li>
              To stop robots signing up, the sign-up and password reset pages use {captcha}, which sees your IP
              address and browser.
            </li>
          )}
        </ul>

        <h2>How long we keep it</h2>
        <ul>
          <li>Until you delete your account. Then your personal details are erased straight away.</li>
          <li>
            If you hire: your company’s description, website and logo, and your notes about applicants, are erased.
            The company’s name, your job titles and the messages you sent applicants stay in the records of people who
            applied, and the text of your listings is kept for our moderators, to fight scams.
          </li>
          <li>
            Employers you applied to keep only an entry that says “Deleted applicant”, with the stage it reached and
            the dates. Your name, contact details, resume and cover letter are erased.
          </li>
          <li>Our backups are kept for 30 days, so erased data leaves them within 30 days.</li>
          <li>Server logs are kept for 14 days.</li>
          <li>
            Reports and the record of our moderators’ decisions are kept, to fight scams. They don’t say who reported
            anything.
          </li>
        </ul>

        <h2>Your choices</h2>
        <ul>
          <li>
            <strong>See and download your data:</strong> “Download your data” on your <Link to="/account">Account</Link>{' '}
            page gives you a file with everything above that is about you.
          </li>
          <li>
            <strong>Correct it:</strong> change your profile, company, jobs and name at any time. To change your email
            address, write to us.
          </li>
          <li>
            <strong>Delete it:</strong> “Delete account” on your Account page. This also withdraws your agreement to
            this policy.
          </li>
          <li>
            <strong>Choose your emails:</strong> on your Account page, or from the link in any optional email.
          </li>
        </ul>
        <p>
          If your account is suspended and you can’t sign in, write to us and we’ll help.
        </p>

        <h2>Cookies</h2>
        <p>
          We use only the cookies the site needs to work: one that keeps you signed in and one that protects forms
          from forgery (and, if you ask us to, one that keeps you signed in for longer). No tracking or advertising
          cookies from us.
        </p>

        {captcha && (
          <p>On the sign-up and password reset pages, {captcha} may set its own cookies to tell people from robots.</p>
        )}

        <h2>Who can use {APP_NAME}</h2>
        <p>You must be 18 or older to create an account.</p>

        <h2>Changes to this policy</h2>
        <p>
          If we change this policy, we’ll update the date at the top and, for important changes, tell you by email or
          when you next sign in.
        </p>

        <h2>Questions and complaints</h2>
        <p>
          Write to our grievance officer, {detail('grievance_name')}, at{' '}
          <LegalEmail value={known ? legal.grievance_email : undefined} />. We’ll reply as quickly as we can. If you’re not
          satisfied with our answer, you can complain to the Data Protection Board of India.
        </p>
      </div>
    </article>
  );
}
