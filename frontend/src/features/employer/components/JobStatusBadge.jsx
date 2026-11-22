import { Badge } from '@/components';

const TONES = { draft: 'neutral', published: 'success', closed: 'warning', archived: 'neutral' };

/** Status badge. The wording comes from the API (`status_label`); only the colour is decided here. */
export function JobStatusBadge({ status, label }) {
  return <Badge tone={TONES[status] ?? 'neutral'}>{label}</Badge>;
}
