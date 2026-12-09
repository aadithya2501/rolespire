import { Link, useLocation } from 'react-router';
import { Icon } from '@/components';
import { useAuth } from '@/features/auth/AuthProvider';
import { ROLES } from '@/features/auth/roles';
import { useSavedJobs } from '../SavedJobsProvider';
import styles from './SaveJobButton.module.scss';

/**
 * Bookmark toggle for a job. Visitors are sent to sign in (and back here);
 * employers don't see it.
 *
 * @param {{ job: { id: number, title: string }, variant?: 'icon'|'full' }} props
 */
export function SaveJobButton({ job, variant = 'icon' }) {
  const { status, user } = useAuth();
  const { isSaved, toggle } = useSavedJobs();
  const location = useLocation();

  if (status === 'loading' || (user && user.role !== ROLES.SEEKER)) return null;

  const className = [styles.button, variant === 'full' ? styles.full : styles.icon].join(' ');

  if (!user) {
    return (
      <Link
        to={`/login?next=${encodeURIComponent(location.pathname + location.search)}`}
        className={className}
        aria-label={variant === 'icon' ? `Sign in to save ${job.title}` : undefined}
      >
        <Icon name="bookmark" size={18} />
        {variant === 'full' && 'Sign in to save'}
      </Link>
    );
  }

  const saved = isSaved(job.id);

  return (
    <button
      type="button"
      className={[className, saved && styles.saved].filter(Boolean).join(' ')}
      aria-pressed={saved}
      aria-label={variant === 'icon' ? `Save ${job.title}` : undefined}
      onClick={() => toggle(job.id)}
    >
      <Icon name="bookmark" size={18} />
      {variant === 'full' && (saved ? 'Saved' : 'Save job')}
    </button>
  );
}
