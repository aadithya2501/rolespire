import { Link, useSearchParams } from 'react-router';
import { fetchReportQueue } from '@/api/admin';
import { Alert, Icon, Pagination, RetryButton, Skeleton, Tabs } from '@/components';
import { useFetch } from '@/hooks/useFetch';
import { usePageTitle } from '@/hooks/usePageTitle';
import { formatRelativeTime } from '@/lib/format';
import { ModerationBadge } from '../components/ModerationBadge';
import styles from '../Admin.module.scss';

const STATES = ['open', 'dismissed', 'removed'];

const EMPTY = {
  open: 'Nothing waiting. Reported jobs appear here.',
  dismissed: 'No dismissed reports.',
  removed: 'No removed listings.',
};

/** The admin's home (moderation spec §5.2): reported jobs, held ones first. */
export function ReportsPage() {
  usePageTitle('Reports');
  const [params, setParams] = useSearchParams();
  const state = STATES.includes(params.get('state')) ? params.get('state') : 'open';
  const page = Number(params.get('page')) || 1;
  const { data, error, reload } = useFetch((signal) => fetchReportQueue({ state, page }, { signal }), `${state}:${page}`);

  const tabs = [
    { value: 'open', label: 'Open', count: data?.meta?.open_jobs },
    { value: 'dismissed', label: 'Dismissed' },
    { value: 'removed', label: 'Removed' },
  ];

  function choose(next) {
    setParams(next === 'open' ? {} : { state: next });
  }

  let body;
  if (error) {
    body = (
      <Alert tone="danger" title="We couldn’t load the reports">
        {error.message} <RetryButton onRetry={reload} />
      </Alert>
    );
  } else if (!data) {
    body = (
      <div aria-busy="true" className={styles.stack}>
        <Skeleton height="4.5rem" />
        <Skeleton height="4.5rem" />
      </div>
    );
  } else if (data.data.length === 0) {
    body = <p className={styles.empty}>{EMPTY[state]}</p>;
  } else {
    body = (
      <>
        <ul role="list" className={styles.list}>
          {data.data.map((item) => (
            <li key={item.job.id} className={styles.queueRow}>
              <div>
                <p className={styles.rowTitle}>{item.job.title}</p>
                <p className={styles.muted}>
                  {[item.job.company_name, item.job.location].filter(Boolean).join(' · ')}
                </p>
              </div>
              <div>
                <p>
                  <span className={styles.count}>{item.open_reports}</span>{' '}
                  <span className={styles.countLabel}>{item.open_reports === 1 ? 'report' : 'reports'}</span>
                </p>
                <p className={styles.muted}>
                  {item.reasons.map((reason) => `${reason.label}${reason.count > 1 ? ` ×${reason.count}` : ''}`).join(' · ')}
                </p>
              </div>
              <div>
                <ModerationBadge moderation={item.moderation} />
                {item.latest_report_at && <p className={styles.muted}>{formatRelativeTime(item.latest_report_at)}</p>}
              </div>
              <Link to={`/admin/jobs/${item.job.id}`} className={styles.open}>
                Review <span className="visually-hidden">{item.job.title}</span>
                <Icon name="arrowRight" size={16} />
              </Link>
            </li>
          ))}
        </ul>
        <Pagination
          page={data.meta.current_page}
          lastPage={data.meta.last_page}
          onChange={(next) => setParams({ ...(state !== 'open' && { state }), page: String(next) })}
        />
      </>
    );
  }

  return (
    <div className={styles.page}>
      <header>
        <h1>Reports</h1>
        <p className={styles.sub}>Jobs people have flagged. Held jobs are hidden until you decide.</p>
      </header>
      <Tabs items={tabs} value={state} onChange={choose} label="Reports" />
      {body}
    </div>
  );
}
