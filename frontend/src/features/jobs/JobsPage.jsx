import { useSearchParams } from 'react-router';
import { Badge } from '@/components';
import { ComingSoon } from '@/features/misc/ComingSoon';
import { usePageTitle } from '@/hooks/usePageTitle';

/** Placeholder for the job search experience (Phase 3). */
export function JobsPage() {
  usePageTitle('Find jobs');
  const [params] = useSearchParams();
  const filters = [...params.entries()];

  return (
    <ComingSoon title="Job search" phase={3}>
      {filters.length > 0 && (
        <p>
          Your search:{' '}
          {filters.map(([key, value]) => (
            <Badge key={`${key}-${value}`} tone="accent">
              {key.replace(/_/g, ' ')}: {value}
            </Badge>
          ))}
        </p>
      )}
    </ComingSoon>
  );
}
