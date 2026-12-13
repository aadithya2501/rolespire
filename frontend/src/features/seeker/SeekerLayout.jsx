import { Outlet, useMatches } from 'react-router';
import styles from './Seeker.module.scss';

/** The job seeker's pages (inside the signed-in shell). */
export function SeekerLayout() {
  // Routes marked `handle: { wide: true }` (the dashboard) get the wide container.
  const wide = useMatches().some((match) => match.handle?.wide);

  return (
    <div className={['container', wide && 'container-wide', styles.content].filter(Boolean).join(' ')}>
      <Outlet />
    </div>
  );
}
