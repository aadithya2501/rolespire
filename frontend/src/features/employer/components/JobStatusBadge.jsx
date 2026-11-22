import { Badge } from '@/components';

const TONES = { draft: 'neutral', published: 'success', closed: 'warning', archived: 'neutral' };
const LABELS = { draft: 'Draft', published: 'Published', closed: 'Closed', archived: 'Archived' };

export function JobStatusBadge({ status }) {
  return <Badge tone={TONES[status] ?? 'neutral'}>{LABELS[status] ?? status}</Badge>;
}
