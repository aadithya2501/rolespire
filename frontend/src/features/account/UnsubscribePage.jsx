import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { unsubscribe } from '@/api/account';
import { Alert, Button } from '@/components';
import { usePageTitle } from '@/hooks/usePageTitle';
import styles from './AccountPage.module.scss';

/**
 * Opened from "Stop these emails". The link itself changes nothing (corporate
 * link scanners open every link); this page asks, then turns the email off.
 */
export function UnsubscribePage() {
  usePageTitle('Stop these emails');
  const [params] = useSearchParams();
  const label = (params.get('label') ?? 'these').toLowerCase();
  const [state, setState] = useState({ status: 'asking', message: null });

  async function confirm() {
    setState({ status: 'working', message: null });
    try {
      await unsubscribe({ user: params.get('user') ?? '', type: params.get('type') ?? '', signature: params.get('signature') ?? '' });
      setState({ status: 'done', message: null });
    } catch (error) {
      setState({
        status: 'failed',
        message: error.status === 403 ? 'This link doesn’t work any more. You can change your emails on the Account page.' : error.message,
      });
    }
  }

  return (
    <div className={`container ${styles.page}`}>
      <header className={styles.header}>
        <h1>{state.status === 'done' ? 'Emails turned off' : 'Stop these emails?'}</h1>
      </header>

      {state.status === 'done' ? (
        <Alert tone="success">
          You won’t get emails about {label} any more. Account emails, like password resets, still arrive.
        </Alert>
      ) : (
        <>
          <p>You’ll stop getting emails about {label}. You can turn them back on from the Account page.</p>
          {state.status === 'failed' && <Alert tone="danger">{state.message}</Alert>}
          <div>
            <Button onClick={confirm} isLoading={state.status === 'working'}>
              Stop emails about {label}
            </Button>
          </div>
        </>
      )}

      <Button to="/account" variant="secondary">
        Change email settings
      </Button>
    </div>
  );
}
