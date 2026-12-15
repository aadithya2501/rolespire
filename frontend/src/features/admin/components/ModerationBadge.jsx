import { Badge } from '@/components';

/** A listing's state as the admin sees it: Held · hidden, Removed, or Live. */
export function ModerationBadge({ moderation, long = false }) {
  if (moderation === 'held') return <Badge tone="warning">{long ? 'Held · hidden from job seekers' : 'Held · hidden'}</Badge>;
  if (moderation === 'removed') return <Badge tone="danger">Removed by Rolespire</Badge>;
  return <Badge tone="success">Live</Badge>;
}
