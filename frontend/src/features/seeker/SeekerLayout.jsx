import { Outlet } from 'react-router';
import { Button } from '@/components';
import { SectionBar } from '@/components/SectionBar/SectionBar';
import { useAuth } from '@/features/auth/AuthProvider';
import styles from './Seeker.module.scss';

const SECTIONS = [
  { to: '/seeker', label: 'Overview', end: true },
  { to: '/seeker/applications', label: 'Applications' },
  { to: '/seeker/saved', label: 'Saved' },
  { to: '/seeker/resumes', label: 'Resumes' },
  { to: '/seeker/profile', label: 'Profile' },
];

/** Shell for the job seeker's pages. */
export function SeekerLayout() {
  const { user } = useAuth();

  return (
    <>
      <SectionBar
        kicker="Job search"
        title={user.name}
        label="Job seeker sections"
        links={SECTIONS}
        action={
          <Button to="/jobs" size="sm" variant="secondary" iconStart="search">
            Find jobs
          </Button>
        }
      />
      <div className={`container ${styles.content}`}>
        <Outlet />
      </div>
    </>
  );
}
