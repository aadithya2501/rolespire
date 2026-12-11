import { payParts } from './pay';

/**
 * What sharing a job sends (spec 6.7): "{title} at {company}", then
 * "{pay} · {place} · {work mode}", and the job's link. Pay reads as on the job
 * page and is left out when the employer hides it.
 *
 * @param {{ slug: string, title: string, company: { name: string }, salary: object|null,
 *   location_city?: string|null, work_mode_label?: string|null }} job
 * @param {string} [origin] the site's address
 * @returns {{ url: string, title: string, text: string, targets: { key: string, label: string, href: string }[] }}
 */
export function jobShare(job, origin = window.location.origin) {
  const url = `${origin}/jobs/${job.slug}`;
  const title = `${job.title} at ${job.company.name}`;
  const pay = payParts(job.salary, { compact: false });
  const payText = pay ? [pay.figure, pay.unit].filter(Boolean).join(' ') : null;
  // Money is written with no-break spaces ("AED 14,000"); plain ones paste better.
  const details = [payText, job.location_city, job.work_mode_label]
    .filter(Boolean)
    .join(' · ')
    .replace(/[\u00a0\u202f]/g, ' ');
  const text = details ? `${title}\n${details}` : title;
  const enc = encodeURIComponent;

  return {
    url,
    title,
    text,
    targets: [
      { key: 'whatsapp', label: 'WhatsApp', href: `https://wa.me/?text=${enc(`${text}\n${url}`)}` },
      { key: 'linkedin', label: 'LinkedIn', href: `https://www.linkedin.com/sharing/share-offsite/?url=${enc(url)}` },
      { key: 'x', label: 'X', href: `https://x.com/intent/post?text=${enc(text)}&url=${enc(url)}` },
      { key: 'email', label: 'Email', href: `mailto:?subject=${enc(title)}&body=${enc(`${text}\n\n${url}`)}` },
    ],
  };
}
