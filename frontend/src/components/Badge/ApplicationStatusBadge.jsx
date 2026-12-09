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

/** Every application stage the API knows (for checking values read from a URL). */
export const APPLICATION_STATUSES = Object.keys(TONES);

export function ApplicationStatusBadge({ status, label }) {
  return <Badge tone={TONES[status] ?? 'neutral'}>{label}</Badge>;
}
