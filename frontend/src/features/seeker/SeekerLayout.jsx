import { Outlet } from 'react-router';
import { AppShell } from '@/app/layouts/AppShell';
import styles from './Seeker.module.scss';

/** The job seeker's pages, inside the signed-in shell. */
export function SeekerLayout() {
  return (
    <AppShell>
      <div className={`container ${styles.content}`}>
        <Outlet />
      </div>
    </AppShell>
  );
}
