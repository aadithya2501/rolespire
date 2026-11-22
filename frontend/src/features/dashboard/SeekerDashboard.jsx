import { DashboardStub } from './DashboardStub';
import { usePageTitle } from '@/hooks/usePageTitle';

const ITEMS = [
  { icon: 'search', title: 'Search jobs', text: 'Filter by location, salary, job type and industry.', phase: 3 },
  { icon: 'file', title: 'Resumes', text: 'Upload PDF or DOCX resumes and choose a default.', phase: 4 },
  { icon: 'briefcase', title: 'Applications', text: 'Follow each application from sent to offer.', phase: 4 },
];

export function SeekerDashboard() {
  usePageTitle('Dashboard');
  return (
    <DashboardStub
      intro="Your job-search home. These sections switch on as each phase of the build lands."
      items={ITEMS}
    />
  );
}
