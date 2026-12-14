import { Link } from 'react-router';
import { formatRelativeTime } from '@/lib/format';
import styles from '../Admin.module.scss';

/** Moderation record entries (newest first) as a short list. */
export function History({ entries }) {
  if (entries.length === 0) return <p className={styles.muted}>Nothing yet.</p>;

  return (
    <ul role="list" className={styles.history}>
      {entries.map((entry) => (
        <li key={entry.id}>
          <strong>{entry.action_label}</strong> · {entry.admin ? entry.admin.name : 'Automatic'} ·{' '}
          {formatRelativeTime(entry.created_at)}
          <span className={styles.muted}>{entry.reason}</span>
        </li>
      ))}
    </ul>
  );
}

/** A link to what an entry is about: the job's review page, or the account in Accounts. */
export function SubjectLink({ subject }) {
  if (!subject.label) return <span>{subject.type === 'job' ? 'A deleted job' : 'A deleted account'}</span>;
  const to =
    subject.type === 'job' ? `/admin/jobs/${subject.id}` : `/admin/accounts?q=${encodeURIComponent(subject.label)}`;
  return <Link to={to}>{subject.label}</Link>;
}
