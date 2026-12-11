import { Suspense } from 'react';
import { lazyComponent } from '@/app/lazyRoute';
import { OptionalBoundary } from '@/app/OptionalBoundary';
import { Icon } from '@/components';
import { jobShare } from '@/lib/share';
// Same look as Save, which it sits beside.
import styles from './SaveJobButton.module.scss';

// The menu, message and brand marks load just after the page appears: not needed for the
// first paint, so they stay out of the first-load budget (spec §9).
// Optional: if it can't load, the button is left out and the page stays.
const ShareMenu = lazyComponent(() => import('./ShareMenu'), 'ShareMenu', { optional: true });

/**
 * Share a job (spec 6.7): the phone's own share sheet on touch screens, a menu of
 * WhatsApp, LinkedIn, X, Email and Copy link elsewhere. Until its code arrives a
 * look-alike holds the place, so nothing moves.
 *
 * @param {{ job: { slug: string, title: string, company: { name: string }, salary: object|null,
 *   location_city?: string|null, work_mode_label?: string|null }, variant?: 'icon'|'full' }} props
 */
export function ShareButton({ job, variant = 'icon' }) {
  const placeholder = (
    <span
      className={[styles.button, variant === 'full' ? styles.full : styles.icon].join(' ')}
      aria-hidden="true"
      data-share-placeholder
    >
      <Icon name="share" size={18} />
      {variant === 'full' && 'Share'}
    </span>
  );

  return (
    <OptionalBoundary>
      <Suspense fallback={placeholder}>
        <ShareMenu share={jobShare(job)} name={`Share ${job.title}`} variant={variant} />
      </Suspense>
    </OptionalBoundary>
  );
}
