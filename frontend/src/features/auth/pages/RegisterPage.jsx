import { Link, useNavigate, useSearchParams } from 'react-router';
import { Alert, Button, Checkbox, PasswordField, TextField } from '@/components';
import { useForm } from '@/hooks/useForm';
import { isEmail, isStrongPassword, safeRedirect } from '@/lib/validation';
import { HoneypotField, useCaptcha } from '../components/BotChecks';
import { RoleSelector } from '../components/RoleSelector';
import { useAuth } from '../AuthProvider';
import { dashboardPath, ROLES } from '../roles';
import styles from './AuthPage.module.scss';
import { usePageTitle } from '@/hooks/usePageTitle';

const CONSENT_MESSAGE = 'Please agree to the Terms of use and the Privacy policy to create an account.';

function validate(values) {
  const errors = {};
  if (!values.role) errors.role = 'Choose whether you are looking for work or hiring.';
  if (values.name.trim().length < 2) errors.name = 'Enter your full name.';
  if (!isEmail(values.email)) errors.email = 'Enter a valid email address.';
  if (!isStrongPassword(values.password)) errors.password = 'Your password does not meet all the requirements yet.';
  if (values.password_confirmation !== values.password) errors.password_confirmation = 'Passwords do not match.';
  if (!values.accept_terms) errors.accept_terms = CONSENT_MESSAGE;
  return errors;
}

export function RegisterPage() {
  usePageTitle('Create an account');
  const { register } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const presetRole = Object.values(ROLES).includes(params.get('role')) && params.get('role') !== ROLES.ADMIN
    ? params.get('role')
    : '';

  const captcha = useCaptcha();
  const { values, errors, formError, isSubmitting, handleChange, handleSubmit, setValue } = useForm(
    { role: presetRole, name: '', email: '', password: '', password_confirmation: '', accept_terms: false, website: '' },
    {
      validate,
      onSubmit: async (data) => {
        let user;
        try {
          user = await register(captcha.enabled ? { ...data, captcha_token: captcha.token } : data);
        } catch (error) {
          captcha.reset(); // tokens work once
          // Refused for the hidden field (only bots fill it, but autofill might): empty it for the next try.
          if (error?.fieldError?.('website')) setValue('website', '');
          throw error;
        }
        // A job seeker who signed up from a job page goes back to apply.
        const home = dashboardPath(user.role);
        navigate(user.role === ROLES.SEEKER ? safeRedirect(params.get('next'), home) : home, { replace: true });
      },
    },
  );

  return (
    <>
      <header className={styles.header}>
        <h1>Create your account</h1>
        <p>It takes less than a minute. No credit card, no spam.</p>
      </header>

      <form className={styles.form} onSubmit={handleSubmit} noValidate>
        {(formError || errors.website) && <Alert tone="danger">{formError ?? errors.website}</Alert>}

        <RoleSelector value={values.role} onChange={handleChange} error={errors.role} />

        <TextField
          label="Full name"
          name="name"
          autoComplete="name"
          value={values.name}
          onChange={handleChange}
          error={errors.name}
          required
        />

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
          autoComplete="new-password"
          value={values.password}
          onChange={handleChange}
          error={errors.password}
          showRules
          required
        />

        <PasswordField
          label="Confirm password"
          name="password_confirmation"
          autoComplete="new-password"
          value={values.password_confirmation}
          onChange={handleChange}
          error={errors.password_confirmation}
          required
        />

        {/* The record of consent (privacy spec §5.2): unticked, required. The pages open in a new tab. */}
        <div>
          <Checkbox
            name="accept_terms"
            checked={values.accept_terms}
            onChange={handleChange}
            aria-invalid={errors.accept_terms ? true : undefined}
            aria-describedby={errors.accept_terms ? 'accept-terms-error' : undefined}
            label={
              <>
                I agree to the{' '}
                <a href="/terms" target="_blank" rel="noopener noreferrer">
                  Terms of use
                </a>{' '}
                and the{' '}
                <a href="/privacy" target="_blank" rel="noopener noreferrer">
                  Privacy policy
                </a>
                .
              </>
            }
          />
          {errors.accept_terms && (
            <p id="accept-terms-error" className={styles.fieldError} role="alert">
              {errors.accept_terms}
            </p>
          )}
        </div>
        <HoneypotField value={values.website} onChange={handleChange} />
        {captcha.widget}
        {errors.captcha_token && (
          <p className={styles.fieldError} role="alert">
            {errors.captcha_token}
          </p>
        )}

        <Button type="submit" size="lg" block isLoading={isSubmitting}>
          Create account
        </Button>
      </form>

      <p className={styles.footer}>
        Already have an account? <Link to="/login">Sign in</Link>
      </p>
    </>
  );
}
