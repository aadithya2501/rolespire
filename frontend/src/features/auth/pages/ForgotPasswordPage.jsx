import { useState } from 'react';
import { Link } from 'react-router';
import { requestPasswordReset } from '@/api/auth';
import { Alert, Button, TextField } from '@/components';
import { useForm } from '@/hooks/useForm';
import { isEmail } from '@/lib/validation';
import styles from './AuthPage.module.scss';
import { usePageTitle } from '@/hooks/usePageTitle';

export function ForgotPasswordPage() {
  usePageTitle('Reset your password');
  const [sentMessage, setSentMessage] = useState(null);

  const { values, errors, formError, isSubmitting, handleChange, handleSubmit } = useForm(
    { email: '' },
    {
      validate: ({ email }) => (isEmail(email) ? {} : { email: 'Enter a valid email address.' }),
      onSubmit: async ({ email }) => {
        const { message } = await requestPasswordReset(email);
        setSentMessage(message);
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
          {formError && <Alert tone="danger">{formError}</Alert>}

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
