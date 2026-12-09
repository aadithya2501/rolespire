import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { resendVerification, verifyEmail } from '@/api/auth';
import { Alert, Button, Skeleton, useToast } from '@/components';
import { useAuth } from '@/features/auth/AuthProvider';
import { dashboardPath } from '@/features/auth/roles';
import { usePageTitle } from '@/hooks/usePageTitle';
import styles from './AccountPage.module.scss';

/** Opened from the "Confirm your email" link: sends its signed parameters to the API. */
export function VerifyEmailPage() {
  usePageTitle('Confirm your email');
  const [params] = useSearchParams();
  const { user, updateUser } = useAuth();
  const toast = useToast();
  const [result, setResult] = useState({ key: null, status: 'pending', message: null });
  const key = params.toString();

  useEffect(() => {
    let cancelled = false;
    verifyEmail({
      id: params.get('id') ?? '',
      hash: params.get('hash') ?? '',
      expires: params.get('expires') ?? '',
      signature: params.get('signature') ?? '',
    }).then(
      (response) => {
        if (cancelled) return;
        setResult({ key, status: 'done', message: null });
        // Signed in as this person: show the banner gone straight away.
        if (user && user.id === response.data.id) updateUser(response.data);
      },
      (error) => !cancelled && setResult({ key, status: 'failed', message: error.message }),
    );
    return () => {
      cancelled = true;
    };
    // Runs once per link; `user` changes after updateUser and must not re-run it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  async function resend() {
    try {
      toast.success((await resendVerification()).message);
    } catch (error) {
      toast.error(error.message);
    }
  }

  const status = result.key === key ? result.status : 'pending';

  return (
    <div className={`container ${styles.page}`}>
      <header className={styles.header}>
        <h1>Confirm your email</h1>
      </header>
      {status === 'pending' && <Skeleton height="4rem" radius="12px" />}
      {status === 'done' && (
        <>
          <Alert tone="success" title="Email confirmed">
            You can now apply for jobs and publish job listings.
          </Alert>
          <Button to={user ? dashboardPath(user.role) : '/login'} iconEnd="arrowRight">
            {user ? 'Go to your dashboard' : 'Sign in'}
          </Button>
        </>
      )}
      {status === 'failed' && (
        <>
          <Alert tone="danger" title="We couldn’t confirm your email">
            {result.message}
          </Alert>
          {user && !user.email_verified ? (
            <Button onClick={resend}>Send a new link</Button>
          ) : (
            !user && <Button to="/login">Sign in to get a new link</Button>
          )}
        </>
      )}
    </div>
  );
}
