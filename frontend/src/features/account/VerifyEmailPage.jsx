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
  const [result, setResult] = useState({ key: null, status: 'pending', message: null, confirmed: null });
  const key = params.toString();
  // A link cut short (copied in part, or opened without its details) can't be
  // confirmed; say so instead of asking the server.
  const incomplete = !params.get('id') || !params.get('hash');

  useEffect(() => {
    if (incomplete) return undefined;
    let cancelled = false;
    const link = new URLSearchParams(key);
    verifyEmail({
      id: link.get('id') ?? '',
      hash: link.get('hash') ?? '',
      expires: link.get('expires') ?? '',
      signature: link.get('signature') ?? '',
    }).then(
      (response) => !cancelled && setResult({ key, status: 'done', message: null, confirmed: response.data }),
      (error) => !cancelled && setResult({ key, status: 'failed', message: error.message, confirmed: null }),
    );
    return () => {
      cancelled = true;
    };
  }, [key, incomplete]);

  // Signed in as the confirmed person: drop the reminder straight away. The
  // account often loads after the confirmation (this page is a fresh load).
  const confirmed = result.confirmed;
  useEffect(() => {
    if (confirmed && user && user.id === confirmed.id && !user.email_verified) updateUser(confirmed);
  }, [confirmed, user, updateUser]);

  async function resend() {
    try {
      toast.success((await resendVerification()).message);
    } catch (error) {
      toast.error(error.message);
    }
  }

  const status = incomplete ? 'failed' : result.key === key ? result.status : 'pending';
  const message = incomplete
    ? 'This link is incomplete. Open the newest confirmation email we sent, or ask for a new link.'
    : result.message;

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
            {message}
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
