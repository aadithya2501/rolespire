import { useSearchParams } from 'react-router';
import { fetchActivity } from '@/api/admin';
import { Alert, Pagination, RetryButton, SelectField, Skeleton } from '@/components';
import { useFetch } from '@/hooks/useFetch';
import { usePageTitle } from '@/hooks/usePageTitle';
import { formatRelativeTime } from '@/lib/format';
import { SubjectLink } from '../components/History';
import styles from '../Admin.module.scss';

/** Every moderation action, newest first; it can't be edited (moderation spec §5.2). */
export function ActivityPage() {
  usePageTitle('Activity');
  const [params, setParams] = useSearchParams();
  const query = { action: params.get('action') ?? '', admin_id: params.get('admin') ?? '', page: Number(params.get('page')) || 1 };
  const { data, error, reload } = useFetch((signal) => fetchActivity(query, { signal }), JSON.stringify(query));

  function set(name, value) {
    setParams((current) => {
      const next = new URLSearchParams(current);
      if (value) next.set(name, value);
      else next.delete(name);
      if (name !== 'page') next.delete('page');
      return next;
    });
  }

  let body;
  if (error) {
    body = (
      <Alert tone="danger" title="We couldn’t load the activity">
        {error.message} <RetryButton onRetry={reload} />
      </Alert>
    );
  } else if (!data) {
    body = <Skeleton height="12rem" />;
  } else if (data.data.length === 0) {
    body = <p className={styles.empty}>Nothing recorded yet.</p>;
  } else {
    body = (
      <>
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th scope="col">When</th>
                <th scope="col">What</th>
                <th scope="col">Who</th>
              </tr>
            </thead>
            <tbody>
              {data.data.map((entry) => (
                <tr key={entry.id}>
                  <td>
                    <time dateTime={entry.created_at}>{formatRelativeTime(entry.created_at)}</time>
                  </td>
                  <td>
                    <strong>{entry.action_label}</strong> <SubjectLink subject={entry.subject} />
                    {entry.subject.detail && <span className={styles.muted}> ({entry.subject.detail})</span>}
                    <span className={styles.muted}>“{entry.reason}”</span>
                  </td>
                  <td>{entry.admin ? entry.admin.name : 'Automatic'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pagination page={data.meta.current_page} lastPage={data.meta.last_page} onChange={(next) => set('page', String(next))} />
      </>
    );
  }

  return (
    <div className={styles.page}>
      <header>
        <h1>Activity</h1>
        <p className={styles.sub}>Every moderation action, newest first. It can’t be edited.</p>
      </header>
      <div className={styles.filters}>
        <SelectField
          label="Action"
          value={query.action}
          onChange={(event) => set('action', event.target.value)}
          placeholder="All actions"
          options={data?.meta?.actions ?? []}
        />
        <SelectField
          label="Admin"
          value={query.admin_id}
          onChange={(event) => set('admin', event.target.value)}
          placeholder="Everyone"
          options={(data?.meta?.admins ?? []).map((admin) => ({ value: String(admin.id), label: admin.name }))}
        />
      </div>
      {body}
    </div>
  );
}
