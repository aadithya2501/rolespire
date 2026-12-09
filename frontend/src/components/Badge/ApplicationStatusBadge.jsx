import { Badge } from './Badge';

/** Colour by meaning: in progress, good news, closed. The wording comes from the API. */
const TONES = {
  submitted: 'neutral',
  reviewing: 'accent',
  shortlisted: 'accent',
  interview: 'accent',
  offered: 'success',
  hired: 'success',
  rejected: 'neutral',
  withdrawn: 'neutral',
};

export function ApplicationStatusBadge({ status, label }) {
  return <Badge tone={TONES[status] ?? 'neutral'}>{label}</Badge>;
}
