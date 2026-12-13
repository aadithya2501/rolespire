import { DropdownMenu, Icon, useToast } from '@/components';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { jobShare } from '@/lib/share';
// Same look as Save, which it sits beside.
import styles from './SaveJobButton.module.scss';

/** Filled brand marks (24×24), in the brands' colours; X follows the text colour. */
function BrandMark({ fill, d }) {
  return (
    <svg width={16} height={16} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path fill={fill} d={d} />
    </svg>
  );
}

const TARGET_ICONS = {
  whatsapp: (
    <BrandMark
      fill="#25D366"
      d="M17.47 14.38c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.16-.17.2-.35.22-.64.08-.3-.15-1.26-.46-2.39-1.48-.88-.79-1.48-1.76-1.65-2.06-.17-.3-.02-.46.13-.6.13-.14.3-.35.45-.52.15-.18.2-.3.3-.5.1-.2.05-.37-.03-.52-.07-.15-.67-1.61-.92-2.2-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48 0 1.46 1.07 2.88 1.21 3.07.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.7.63.71.22 1.36.19 1.87.12.57-.09 1.76-.72 2-1.41.25-.7.25-1.29.18-1.41-.08-.13-.28-.2-.57-.35m-5.42 7.4h-.01a9.87 9.87 0 0 1-5.03-1.38l-.36-.21-3.74.98 1-3.65-.24-.37a9.86 9.86 0 0 1-1.51-5.26c0-5.45 4.44-9.88 9.89-9.88 2.64 0 5.12 1.03 6.99 2.9a9.83 9.83 0 0 1 2.89 6.99c0 5.45-4.44 9.88-9.89 9.88m8.41-18.3A11.82 11.82 0 0 0 12.05 0C5.5 0 .16 5.34.16 11.89c0 2.1.55 4.14 1.59 5.95L.06 24l6.3-1.65a11.88 11.88 0 0 0 5.69 1.45h.01c6.55 0 11.89-5.34 11.89-11.89a11.82 11.82 0 0 0-3.48-8.41Z"
    />
  ),
  linkedin: (
    <BrandMark
      fill="#0A66C2"
      d="M20.45 20.45h-3.56v-5.57c0-1.33-.02-3.04-1.85-3.04-1.85 0-2.14 1.45-2.14 2.94v5.67H9.35V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28ZM5.34 7.43a2.06 2.06 0 1 1 0-4.13 2.06 2.06 0 0 1 0 4.13Zm1.78 13.02H3.56V9h3.56v11.45ZM22.22 0H1.77C.79 0 0 .77 0 1.73v20.54C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.73V1.73C24 .77 23.2 0 22.22 0Z"
    />
  ),
  x: (
    <BrandMark
      fill="currentColor"
      d="M18.9 1.15h3.68l-8.04 9.19L24 22.85h-7.41l-5.8-7.59-6.64 7.59H.47l8.6-9.83L0 1.15h7.59l5.25 6.93 6.06-6.93Zm-1.29 19.5h2.04L6.49 3.24H4.3l13.31 17.41Z"
    />
  ),
  email: 'mail',
};

/**
 * The Share button's working part, in its own chunk (see ShareButton): share a job (spec 6.7). On touch screens with the Web Share API it opens the
 * phone's own share sheet; elsewhere a menu of WhatsApp, LinkedIn, X, Email and
 * Copy link. Works for everyone, signed in or not.
 *
 * @param {{ job: object, variant?: 'icon'|'full' }} props (job as for ShareButton)
 */
export function ShareMenu({ job, variant = 'icon' }) {
  const share = jobShare(job);
  const name = `Share ${job.title}`;
  const toast = useToast();
  const touch = useMediaQuery('(pointer: coarse)');
  const className = [styles.button, variant === 'full' ? styles.full : styles.icon].join(' ');
  const content = (
    <>
      <Icon name="share" size={18} />
      {variant === 'full' && 'Share'}
    </>
  );

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(share.url);
      toast.success('Link copied.');
    } catch {
      toast.error('Couldn’t copy the link. Copy it from the address bar instead.');
    }
  }

  if (touch && typeof navigator.share === 'function') {
    const openSheet = () =>
      navigator.share({ title: share.title, text: share.text, url: share.url }).catch((error) => {
        if (error?.name !== 'AbortError') copyLink(); // cancelling is not a failure
      });
    return (
      <button type="button" className={className} aria-label={name} onClick={openSheet}>
        {content}
      </button>
    );
  }

  return (
    <DropdownMenu
      label={name}
      trigger={content}
      triggerClassName={className}
      floating
      items={[
        ...share.targets.map((target) => ({
          label: target.label,
          icon: TARGET_ICONS[target.key],
          href: target.href,
          external: target.key !== 'email',
        })),
        { label: 'Copy link', icon: 'link', onSelect: copyLink },
      ]}
    />
  );
}
