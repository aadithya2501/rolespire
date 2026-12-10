import { Outlet } from 'react-router';
import styles from './Seeker.module.scss';

/** The job seeker's pages (inside the signed-in shell). */
export function SeekerLayout() {
  return (
    <div className={`container ${styles.content}`}>
      <Outlet />
    </div>
  );
}
