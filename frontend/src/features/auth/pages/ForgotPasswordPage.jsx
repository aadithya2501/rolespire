import { useState } from 'react';
import { Link } from 'react-router';
import { requestPasswordReset } from '@/api/auth';
import { HoneypotField, useCaptcha } from '../components/BotChecks';
import { Alert, Button, TextField } from '@/components';
import { useForm } from '@/hooks/useForm';
import { isEmail } from '@/lib/validation';
import styles from './AuthPage.module.scss';
import { usePageTitle } from '@/hooks/usePageTitle';

export function ForgotPasswordPage() {
  usePageTitle('Reset your password');
  const [sentMessage, setSentMessage] = useState(null);

  const captcha = useCaptcha();
  const { values, errors, formError, isSubmitting, handleChange, handleSubmit, setValue } = useForm(
    { email: '', website: '' },
    {
      validate: ({ email }) => (isEmail(email) ? {} : { email: 'Enter a valid email address.' }),
      onSubmit: async ({ email, website }) => {
        try {
          const { message } = await requestPasswordReset(email, {
            website,
            ...(captcha.enabled ? { captcha_token: captcha.token } : {}),
          });
          setSentMessage(message);
        } catch (error) {
          captcha.reset(); // tokens work once
          // Refused for the hidden field (only bots fill it, but autofill might): empty it for the next try.
          if (error?.fieldError?.('website')) setValue('website', '');
          throw error;
        }
      },
    },
  );

  return (
    <>
      <header className={styles.header}>
        <h1>Reset your password</h1>
        <p>Enter the email you signed up with and we’ll send you a reset link.</p>
      </header>

      {sentMessage ? (
        <Alert tone="success" title="Check your inbox">
          {sentMessage}
        </Alert>
      ) : (
        <form className={styles.form} onSubmit={handleSubmit} noValidate>
          {(formError || errors.website) && <Alert tone="danger">{formError ?? errors.website}</Alert>}

          <TextField
            label="Email"
            name="email"
            type="email"
            icon="mail"
            autoComplete="email"
            value={values.email}
            onChange={handleChange}
            error={errors.email}
            required
          />

          <HoneypotField value={values.website} onChange={handleChange} />
          {captcha.widget}
          {errors.captcha_token && (
            <p className={styles.fieldError} role="alert">
              {errors.captcha_token}
            </p>
          )}

          <Button type="submit" size="lg" block isLoading={isSubmitting}>
            Send reset link
          </Button>
        </form>
      )}

      <p className={styles.footer}>
        Remembered it? <Link to="/login">Back to sign in</Link>
      </p>
    </>
  );
}
