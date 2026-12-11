import { useState } from 'react';
import { fetchNotificationSettings, saveNotificationSettings } from '@/api/account';
import { Alert, Skeleton, Switch, useToast, RetryButton } from '@/components';
import formStyles from '@/features/employer/pages/FormPage.module.scss';
import { useFetch } from '@/hooks/useFetch';

/** Which optional emails this person gets. Each switch saves on its own. */
export function NotificationSettings() {
  const toast = useToast();
  const { data, error, reload } = useFetch((signal) => fetchNotificationSettings({ signal }), 'notification-settings');
  const [saved, setSaved] = useState(null); // the server's answer after a change
  const [busy, setBusy] = useState(null); // type being saved
  const settings = saved ?? data;

  async function change(type, enabled) {
    setBusy(type);
    try {
      setSaved(await saveNotificationSettings({ [type]: enabled }));
      toast.success(enabled ? 'Email turned on.' : 'Email turned off.');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className={formStyles.card} aria-labelledby="notifications-title">
      <h2 id="notifications-title" className={formStyles.cardTitle}>
        Email notifications
      </h2>
      {error ? (
        <Alert tone="danger">
          {error.message} <RetryButton onRetry={reload} />
        </Alert>
      ) : !settings ? (
        <Skeleton height="6rem" />
      ) : (
        <div>
          {settings.map((setting) => (
            <Switch
              key={setting.type}
              label={setting.label}
              description={setting.description}
              checked={setting.enabled}
              disabled={busy === setting.type}
              onChange={(enabled) => change(setting.type, enabled)}
            />
          ))}
          <Switch label="Account and security" description="Confirming your email, password resets and changes. Always on." checked disabled onChange={() => {}} />
        </div>
      )}
    </section>
  );
}
