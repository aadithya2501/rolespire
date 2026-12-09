import { useState } from 'react';
import { resendVerification } from '@/api/auth';
import { useToast } from '@/components';
import { useAuth } from '../AuthProvider';
import { ROLES } from '../roles';
import styles from './VerifyEmailBanner.module.scss';

/** Shown to signed-in people who haven't confirmed their email yet. */
export function VerifyEmailBanner() {
  const { user } = useAuth();
  const toast = useToast();
  const [isSending, setIsSending] = useState(false);

  if (!user || user.email_verified) return null;

  const needed = user.role === ROLES.EMPLOYER ? 'to publish jobs' : 'to apply for jobs';

  async function resend() {
    setIsSending(true);
    try {
      toast.success((await resendVerification()).message);
    } catch (error) {
      toast.error(error.message);
    } finally {
      setIsSending(false);
    }
  }

  return (
    <div className={styles.banner} role="status">
      <div className={`container ${styles.inner}`}>
        <p>
          <strong>Confirm your email {needed}.</strong> We sent a link to {user.email}.
        </p>
        <button type="button" className={styles.button} onClick={resend} disabled={isSending}>
          {isSending ? 'Sending…' : 'Send it again'}
        </button>
      </div>
    </div>
  );
}
