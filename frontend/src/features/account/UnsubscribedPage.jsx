import { useSearchParams } from 'react-router';
import { Alert, Button } from '@/components';
import { usePageTitle } from '@/hooks/usePageTitle';
import styles from './AccountPage.module.scss';

/** Where the "Stop these emails" link lands after switching the email off. */
export function UnsubscribedPage() {
  usePageTitle('Emails turned off');
  const [params] = useSearchParams();
  const type = params.get('type');

  return (
    <div className={`container ${styles.page}`}>
      <header className={styles.header}>
        <h1>Emails turned off</h1>
      </header>
      <Alert tone="success">
        {type ? `You won’t get emails about ${type.toLowerCase()} any more.` : 'You won’t get these emails any more.'} Account emails, like
        password resets, still arrive.
      </Alert>
      <Button to="/account" variant="secondary">
        Change email settings
      </Button>
    </div>
  );
}
