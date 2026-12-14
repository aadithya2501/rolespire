import { Link, useLocation, useNavigate, useSearchParams } from 'react-router';
import { Alert, Button, Checkbox, PasswordField, TextField } from '@/components';
import { useForm } from '@/hooks/useForm';
import { isEmail, safeRedirect } from '@/lib/validation';
import { useAuth } from '../AuthProvider';
import { dashboardPath } from '../roles';
import styles from './AuthPage.module.scss';
import { usePageTitle } from '@/hooks/usePageTitle';

function validate({ email, password }) {
  const errors = {};
  if (!isEmail(email)) errors.email = 'Enter a valid email address.';
  if (!password) errors.password = 'Enter your password.';
  return errors;
}

export function LoginPage() {
  usePageTitle('Sign in');
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const notice = location.state?.notice;

  const { values, errors, formError, isSubmitting, handleChange, handleSubmit } = useForm(
    // "Keep me signed in" is opt-in: shared and cyber-café computers are common.
    { email: '', password: '', remember: false },
    {
      validate,
      onSubmit: async (data) => {
        const user = await login(data);
        navigate(safeRedirect(params.get('next'), dashboardPath(user.role)), { replace: true });
      },
    },
  );

  return (
    <>
      <header className={styles.header}>
        <h1>Welcome back</h1>
        <p>Sign in to pick up where you left off.</p>
      </header>

      <form className={styles.form} onSubmit={handleSubmit} noValidate>
        {notice && <Alert tone="success">{notice}</Alert>}
        {formError && <Alert tone="danger">{formError}</Alert>}
        {/* A suspended account (right password): about the account, not a field. */}
        {errors.account && <Alert tone="danger">{errors.account}</Alert>}

        <TextField
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          value={values.email}
          onChange={handleChange}
          error={errors.email}
          required
        />

        <PasswordField
          label="Password"
          name="password"
          autoComplete="current-password"
          value={values.password}
          onChange={handleChange}
          error={errors.password}
          required
        />

        <div className={styles.row}>
          <Checkbox label="Keep me signed in" name="remember" checked={values.remember} onChange={handleChange} />
          <Link to="/forgot-password" className={styles.smallLink}>
            Forgot password?
          </Link>
        </div>

        <Button type="submit" size="lg" block isLoading={isSubmitting}>
          Sign in
        </Button>
      </form>

      <p className={styles.footer}>
        New here? <Link to="/register">Create an account</Link>
      </p>
    </>
  );
}
