import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { fetchAccounts, moderateAccount } from '@/api/admin';
import { Alert, Badge, Button, Pagination, RetryButton, Skeleton, TextField, useToast } from '@/components';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { useFetch } from '@/hooks/useFetch';
import { usePageTitle } from '@/hooks/usePageTitle';
import { formatRelativeTime } from '@/lib/format';
import { ModerationDialog } from '../components/ModerationDialog';
import styles from '../Admin.module.scss';

const FILTERS = [
  { value: '', label: 'All' },
  { value: 'employer', label: 'Employers' },
  { value: 'seeker', label: 'Job seekers' },
  { value: 'suspended', label: 'Suspended' },
];

/** Find an account by name or email; suspend or restore it with a reason (moderation spec §5.2). */
export function AccountsPage() {
  usePageTitle('Accounts');
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState(params.get('q') ?? '');
  const q = useDebouncedValue(search.trim(), 300);
  const filter = FILTERS.some((item) => item.value === params.get('filter')) ? params.get('filter') : '';
  const page = Number(params.get('page')) || 1;
  const query = { q, role: filter === 'suspended' ? undefined : filter, state: filter === 'suspended' ? 'suspended' : undefined, page };
  const { data, error, reload } = useFetch((signal) => fetchAccounts(query, { signal }), JSON.stringify(query));
  const [changed, setChanged] = useState({});
  const [target, setTarget] = useState(null);

  // The search box drives ?q= (debounced), so a link to an account opens it found.
  useEffect(() => {
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (q) next.set('q', q);
        else next.delete('q');
        if (q !== (current.get('q') ?? '')) next.delete('page');
        return next;
      },
      { replace: true },
    );
  }, [q, setParams]);

  function choose(value) {
    setParams((current) => {
      const next = new URLSearchParams(current);
      if (value) next.set('filter', value);
      else next.delete('filter');
      next.delete('page');
      return next;
    });
  }

  async function decide(reason) {
    const suspend = !target.suspended;
    const updated = await moderateAccount(target.id, suspend ? 'suspend' : 'restore', reason);
    setChanged((current) => ({ ...current, [updated.id]: updated }));
    toast.success(suspend ? `${updated.name} is suspended.` : `${updated.name} is restored.`);
    setTarget(null);
  }

  const accounts = (data?.data ?? []).map((account) => changed[account.id] ?? account);

  let body;
  if (error) {
    body = (
      <Alert tone="danger" title="We couldn’t load accounts">
        {error.message} <RetryButton onRetry={reload} />
      </Alert>
    );
  } else if (!data) {
    body = <Skeleton height="12rem" />;
  } else if (accounts.length === 0) {
    body = <p className={styles.empty}>No accounts match.</p>;
  } else {
    body = (
      <>
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th scope="col">Account</th>
                <th scope="col">Role</th>
                <th scope="col">Joined</th>
                <th scope="col">State</th>
                <th scope="col">
                  <span className="visually-hidden">Action</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {accounts.map((account) => (
                <tr key={account.id}>
                  <th scope="row">
                    <strong>{account.name}</strong>
                    <span className={styles.muted}>{account.email}</span>
                  </th>
                  <td>
                    {account.role_label}
                    {account.company && ` · ${account.company.name}`}
                    {account.listings && (
                      <span className={styles.muted}>
                        {account.listings.live} live of {account.listings.total}
                      </span>
                    )}
                  </td>
                  <td>
                    {formatRelativeTime(account.joined_at)}
                    {!account.email_confirmed && <span className={styles.muted}>Email not confirmed</span>}
                  </td>
                  <td>{account.suspended ? <Badge tone="danger">Suspended</Badge> : <Badge tone="success">Active</Badge>}</td>
                  <td>
                    {account.role !== 'admin' && (
                      <Button size="sm" variant="secondary" onClick={() => setTarget(account)}>
                        {account.suspended ? 'Restore' : 'Suspend'}
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pagination
          page={data.meta.current_page}
          lastPage={data.meta.last_page}
          onChange={(next) =>
            setParams((current) => {
              const params2 = new URLSearchParams(current);
              params2.set('page', String(next));
              return params2;
            })
          }
        />
      </>
    );
  }

  return (
    <div className={styles.page}>
      <header>
        <h1>Accounts</h1>
        <p className={styles.sub}>Find an account by name or email. Admin accounts can’t be suspended.</p>
      </header>
      <div className={styles.filters}>
        <TextField
          label="Search accounts"
          hideLabel
          icon="search"
          type="search"
          placeholder="Search by name or email"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          className={styles.search}
        />
        <div className={styles.chips} role="group" aria-label="Show">
          {FILTERS.map((item) => (
            <button
              key={item.value || 'all'}
              type="button"
              className={styles.chip}
              aria-pressed={filter === item.value}
              onClick={() => choose(item.value)}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>
      {body}

      <ModerationDialog
        key={target ? `${target.id}:${target.suspended}` : 'none'}
        open={Boolean(target)}
        title={target ? `${target.suspended ? 'Restore' : 'Suspend'} ${target.name}?` : ''}
        description={
          target?.suspended
            ? 'They can sign in again, and their listings come back as they were (removed ones stay removed).'
            : 'They are signed out and can’t sign in. An employer’s listings are all hidden. They are emailed this reason.'
        }
        confirmLabel={target?.suspended ? 'Restore' : 'Suspend'}
        tone={target?.suspended ? 'primary' : 'danger'}
        onConfirm={decide}
        onCancel={() => setTarget(null)}
      />
    </div>
  );
}
