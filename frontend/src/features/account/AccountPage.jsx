import { changePassword, updateAccount } from '@/api/account';
import { Alert, Button, PasswordField, TextField, useToast } from '@/components';
import { useAuth } from '@/features/auth/AuthProvider';
import formStyles from '@/features/employer/pages/FormPage.module.scss';
import { useForm } from '@/hooks/useForm';
import { usePageTitle } from '@/hooks/usePageTitle';
import { isStrongPassword } from '@/lib/validation';
import { NotificationSettings } from './NotificationSettings';
import { YourData } from './YourData';
import styles from './AccountPage.module.scss';

function NameForm() {
  const toast = useToast();
  const { user, updateUser } = useAuth();
  const { values, errors, formError, isSubmitting, handleChange, handleSubmit } = useForm(
    { name: user.name },
    {
      validate: ({ name }) => (name.trim().length < 2 ? { name: 'Enter your name.' } : {}),
      onSubmit: async ({ name }) => {
        updateUser(await updateAccount({ name: name.trim() }));
        toast.success('Name updated.');
      },
    },
  );

  return (
    <form className={formStyles.card} onSubmit={handleSubmit} noValidate aria-labelledby="name-title">
      <h2 id="name-title" className={formStyles.cardTitle}>
        Your details
      </h2>
      {formError && <Alert tone="danger">{formError}</Alert>}
      <TextField label="Name" name="name" value={values.name} onChange={handleChange} error={errors.name} maxLength={120} required autoComplete="name" />
      <TextField label="Email" value={user.email} readOnly hint="Your sign-in email can’t be changed yet." />
      <div className={formStyles.actions}>
        <Button type="submit" variant="secondary" isLoading={isSubmitting}>
          Save name
        </Button>
      </div>
    </form>
  );
}

const EMPTY_PASSWORDS = { current_password: '', password: '', password_confirmation: '' };

function validatePasswords(values) {
  const errors = {};
  if (!values.current_password) errors.current_password = 'Enter your current password.';
  if (!isStrongPassword(values.password)) errors.password = 'Use at least 8 characters with upper and lower case letters and a number.';
  if (values.password !== values.password_confirmation) errors.password_confirmation = 'The passwords don’t match.';
  return errors;
}

function PasswordForm() {
  const toast = useToast();
  const { values, errors, formError, isSubmitting, handleChange, setValue, handleSubmit } = useForm(EMPTY_PASSWORDS, {
    validate: validatePasswords,
    onSubmit: async (data) => {
      await changePassword(data);
      Object.keys(EMPTY_PASSWORDS).forEach((key) => setValue(key, ''));
      toast.success('Password changed. Other devices were signed out.');
    },
  });

  return (
    <form className={formStyles.card} onSubmit={handleSubmit} noValidate aria-labelledby="password-title">
      <h2 id="password-title" className={formStyles.cardTitle}>
        Password
      </h2>
      {formError && <Alert tone="danger">{formError}</Alert>}
      <PasswordField
        label="Current password"
        name="current_password"
        autoComplete="current-password"
        value={values.current_password}
        onChange={handleChange}
        error={errors.current_password}
        required
      />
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
      <p className={formStyles.muted}>Changing it signs you out on your other devices.</p>
      <div className={formStyles.actions}>
        <Button type="submit" variant="secondary" isLoading={isSubmitting}>
          Change password
        </Button>
      </div>
    </form>
  );
}

export function AccountPage() {
  usePageTitle('Account');

  return (
    <div className={`container ${styles.page}`}>
      <header className={styles.header}>
        <h1>Account</h1>
      </header>
      <NameForm />
      <NotificationSettings />
      <PasswordForm />
      <YourData />
    </div>
  );
}
