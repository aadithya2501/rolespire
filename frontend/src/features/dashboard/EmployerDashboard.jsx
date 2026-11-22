import { DashboardStub } from './DashboardStub';

const ITEMS = [
  { icon: 'building', title: 'Company profile', text: 'Add your company name, logo and description.', phase: 2 },
  { icon: 'briefcase', title: 'Job listings', text: 'Post, edit, close and archive roles in any currency.', phase: 2 },
  { icon: 'user', title: 'Applicants', text: 'Review candidates and move them through your pipeline.', phase: 5 },
];

export function EmployerDashboard() {
  return (
    <DashboardStub
      intro="Your hiring home. First up in Phase 2: setting up your company profile."
      items={ITEMS}
    />
  );
}
