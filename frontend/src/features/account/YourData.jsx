import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { deleteAccount, MY_DATA_URL } from '@/api/account';
import { fetchEmployerJobs } from '@/api/employer';
import { Button, ConfirmDialog, PasswordField, useToast } from '@/components';
import { useAuth } from '@/features/auth/AuthProvider';
import { ROLES } from '@/features/auth/roles';
import formStyles from '@/features/employer/pages/FormPage.module.scss';
import { useDownload } from '@/hooks/useDownload';
import { useFetch } from '@/hooks/useFetch';
import styles from './AccountPage.module.scss';

function fileName() {
  return `rolespire-data-${new Date().toISOString().slice(0, 10)}.zip`;
}

/** What deleting does, for this person's role (privacy spec §5.4). */
function consequences(role, listings) {
  if (role === ROLES.EMPLOYER) {
    let what = 'any listings are';
    if (listings === 1) what = 'your listing is';
    if (listings > 1) what = `all ${listings} listings are`;
    return `Your company page and ${what} taken down for good, and the resumes people sent you are erased. People who applied keep their own record of having applied.`;
  }
  return 'Your profile, resumes, saved jobs and settings are erased. Employers you applied to keep only a “Deleted applicant” entry with the stage and dates.';
}

function EmployerListingCount({ children }) {
  const { data } = useFetch((signal) => fetchEmployerJobs({}, { signal }), 'employer-jobs-count');
  return children(data?.meta?.counts?.all ?? null);
}

/** "Your data": download a copy, or delete the account (privacy spec §5.3–5.4). */
export function YourData() {
  const { user, forget } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const { download, isDownloading } = useDownload();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);
  const [isBusy, setIsBusy] = useState(false);
  const deleted = useRef(false);

  // Forget the deleted account only once this page has left the screen: forgetting
  // it while the page is still showing would make its guard send a guest to sign in.
  useEffect(
    () => () => {
      if (deleted.current) forget();
    },
    [forget],
  );

  function close() {
    setOpen(false);
    setPassword('');
    setError(null);
  }

  async function confirm() {
    if (!password) {
      setError('Enter your password.');
      return;
    }
    setIsBusy(true);
    setError(null);
    try {
      await deleteAccount(password);
    } catch (err) {
      setError(err.fieldError?.('password') ?? err.message);
      setIsBusy(false);
      return;
    }
    // The server ended the session: go home (the user is forgotten as this page unmounts).
    deleted.current = true;
    navigate('/', { replace: true, state: { signingOut: true } });
    toast.success('Your account has been deleted. We’ve emailed you a confirmation.');
  }

  const describe = (listings) => (
    <>
      <p>{consequences(user.role, listings)}</p>
      <p>This can’t be undone. Download your data first if you want a copy.</p>
    </>
  );

  return (
    <section className={formStyles.card} aria-labelledby="your-data-title">
      <h2 id="your-data-title" className={formStyles.cardTitle}>
        Your data
      </h2>
      <p className={styles.muted}>
        See what Rolespire keeps and why in the <Link to="/privacy">Privacy policy</Link>.
      </p>
      <div className={styles.dataRow}>
        <Button variant="secondary" iconStart="download" isLoading={isDownloading} onClick={() => download(MY_DATA_URL, fileName())}>
          Download your data
        </Button>
        <p className={styles.muted}>
          A ZIP file with your details{user.role === ROLES.SEEKER ? ', applications and resumes' : ''}.
        </p>
      </div>

      <hr className={formStyles.divider} />

      <h3 className={styles.subTitle}>Delete account</h3>
      {user.role === ROLES.ADMIN ? (
        <p className={styles.muted}>Admin accounts can’t be deleted here.</p>
      ) : (
        <>
          <p className={styles.muted}>Erases your account and everything about you. This can’t be undone.</p>
          <div className={styles.dataRow}>
            <Button variant="secondary" className={styles.dangerButton} onClick={() => setOpen(true)}>
              Delete account
            </Button>
          </div>
        </>
      )}

      <ConfirmDialog
        open={open}
        title="Delete your account?"
        confirmLabel="Delete my account"
        tone="danger"
        isBusy={isBusy}
        onConfirm={confirm}
        onCancel={close}
      >
        {user.role === ROLES.EMPLOYER ? <EmployerListingCount>{describe}</EmployerListingCount> : describe(null)}
        <PasswordField
          label="Your password"
          name="password"
          autoComplete="current-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          error={error ?? undefined}
          required
        />
      </ConfirmDialog>
    </section>
  );
}
