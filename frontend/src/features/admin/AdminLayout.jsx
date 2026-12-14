import { Outlet, useMatches } from 'react-router';

/** The admin's pages (inside the signed-in shell). Lists get the wide container. */
export function AdminLayout() {
  const wide = useMatches().some((match) => match.handle?.wide);

  return (
    <div className={['container', wide && 'container-wide'].filter(Boolean).join(' ')}>
      <Outlet />
    </div>
  );
}
