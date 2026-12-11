import { Button } from '../Button/Button';

/** "Try again" after something failed to load (spec 6.5: every error offers a retry). */
export function RetryButton({ onRetry, className }) {
  return (
    <Button variant="secondary" size="sm" iconStart="restore" onClick={onRetry} className={className}>
      Try again
    </Button>
  );
}
