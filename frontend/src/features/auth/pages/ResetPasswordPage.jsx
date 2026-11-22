import { Link, useNavigate, useSearchParams } from 'react-router';
import { resetPassword } from '@/api/auth';
import { Alert, Button, PasswordField } from '@/components';
import { useForm } from '@/hooks/useForm';
import { isStrongPassword } from '@/lib/validation';
import styles from './AuthPage.module.scss';
import { usePageTitle } from '@/hooks/usePageTitle';

function validate(values) {
  const errors = {};
  if (!isStrongPassword(values.password)) errors.password = 'Your password does not meet all the requirements yet.';
  if (values.password_confirmation !== values.password) errors.password_confirmation = 'Passwords do not match.';
  return errors;
}

/** Landing page for the emailed reset link: /reset-password?token=…&email=… */
export function ResetPasswordPage() {
  usePageTitle('Choose a new password');
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const token = params.get('token');
  const email = params.get('email');

  const { values, errors, formError, isSubmitting, handleChange, handleSubmit } = useForm(
    { password: '', password_confirmation: '' },
    {
      validate,
      onSubmit: async (data) => {
        await resetPassword({ ...data, token, email });
        navigate('/login', {
          replace: true,
          state: { notice: 'Your password has been updated. Sign in with your new password.' },
        });
      },
    },
  );

  if (!token || !email) {
    return (
      <>
        <header className={styles.header}>
          <h1>Link not valid</h1>
        </header>
        <Alert tone="danger">This password reset link is incomplete or has been altered.</Alert>
        <p className={styles.footer}>
          <Link to="/forgot-password">Request a new link</Link>
        </p>
      </>
    );
  }

  // The API reports bad/expired tokens against the email field.
  const linkError = errors.email || errors.token;

  return (
    <>
      <header className={styles.header}>
        <h1>Choose a new password</h1>
        <p>
          For <strong>{email}</strong>
        </p>
      </header>

      <form className={styles.form} onSubmit={handleSubmit} noValidate>
        {formError && <Alert tone="danger">{formError}</Alert>}
        {linkError && (
          <Alert tone="danger">
            {linkError} <Link to="/forgot-password">Request a new link</Link>
          </Alert>
        )}

        <PasswordField
          label="New password"
          name="password"
          autoComplete="new-password"
          value={values.password}
          onChange={handleChange}
          error={errors.password}
          showRules
          required
        />

        <PasswordField
          label="Confirm new password"
          name="password_confirmation"
          autoComplete="new-password"
          value={values.password_confirmation}
          onChange={handleChange}
          error={errors.password_confirmation}
          required
        />

        <Button type="submit" size="lg" block isLoading={isSubmitting}>
          Update password
        </Button>
      </form>
    </>
  );
}
