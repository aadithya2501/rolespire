import { Button, Icon } from '@/components';
import { useAuth } from '@/features/auth/AuthProvider';
import { ROLES } from '@/features/auth/roles';
import { usePageTitle } from '@/hooks/usePageTitle';
import styles from './EmployersPage.module.scss';

const STEPS = [
  { title: 'Set up your company', text: 'Name, industry, logo and a few lines about you. It appears on every job you post.' },
  { title: 'Post a job', text: 'Write the listing, set the salary in rupees or any currency, and keep it live for 7 to 90 days.' },
  { title: 'Review applicants', text: 'Read resumes and cover letters, move people through stages, and keep private notes.' },
];

const FEATURES = [
  { icon: 'wallet', title: 'Salary in any currency', text: 'Rupees shown as LPA, or AED, USD and more. Hide it if you prefer; hidden pay never matches a salary filter.' },
  { icon: 'grid', title: 'One pipeline for every job', text: 'See how many people are at each stage, what’s new this week and who is waiting for review.' },
  { icon: 'file', title: 'The resume they sent', text: 'Each application keeps its own copy of the resume, checked to be a real PDF or Word file.' },
  { icon: 'send', title: 'Tell applicants where they stand', text: 'Moving someone to a new stage can include a short message, like an interview time, on their timeline.' },
];

// An illustration of the employer overview, with made-up numbers.
const EXAMPLE = [
  { label: 'Applied', count: 7, tone: 'muted' },
  { label: 'Under review', count: 5, tone: 'soft' },
  { label: 'Interview', count: 3, tone: 'strong' },
  { label: 'Hired', count: 1, tone: 'success' },
];

function PrimaryAction() {
  const { status, user } = useAuth();

  if (user?.role === ROLES.EMPLOYER) {
    return (
      <Button to="/employer" size="lg" iconEnd="arrowRight">
        Go to your dashboard
      </Button>
    );
  }
  if (user?.role === ROLES.SEEKER) {
    return (
      <p className={styles.note}>
        You’re signed in as a job seeker. To hire, sign out and create an employer account.
      </p>
    );
  }
  return (
    <div className={styles.actions}>
      <Button to="/register?role=employer" size="lg" iconEnd="arrowRight" isLoading={status === 'loading'}>
        Start hiring
      </Button>
      <span className={styles.note}>Free to post. No card needed.</span>
    </div>
  );
}

export function EmployersPage() {
  usePageTitle('Hire in India and beyond');

  return (
    <>
      <section className={`container ${styles.hero}`}>
        <div className={styles.intro}>
          <p className={styles.kicker}>For employers</p>
          <h1 className={styles.title}>Hire in India and beyond, without the noise</h1>
          <p className={styles.lead}>
            Post a job with the salary in rupees or any currency, and follow every applicant from applied to hired in one
            place.
          </p>
          <PrimaryAction />
        </div>

        <figure className={styles.example}>
          <figcaption className={styles.exampleCaption}>Example: your pipeline across all jobs</figcaption>
          <div className={styles.bar} aria-hidden="true">
            {EXAMPLE.map((stage) => (
              <span key={stage.label} className={styles[stage.tone]} style={{ flex: stage.count }}>
                {stage.count}
              </span>
            ))}
          </div>
          <ul className={styles.legend} role="list">
            {EXAMPLE.map((stage) => (
              <li key={stage.label}>
                <i className={styles[stage.tone]} aria-hidden="true" />
                {stage.label} <b>{stage.count}</b>
              </li>
            ))}
          </ul>
        </figure>
      </section>

      <section className={`container ${styles.section}`} aria-labelledby="steps-title">
        <h2 id="steps-title">Three steps to your first applicant</h2>
        <ol className={styles.steps} role="list">
          {STEPS.map((step, index) => (
            <li key={step.title}>
              <span className={styles.number} aria-hidden="true">
                {index + 1}
              </span>
              <h3>{step.title}</h3>
              <p>{step.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className={`container ${styles.section}`} aria-labelledby="features-title">
        <h2 id="features-title">What you get</h2>
        <ul className={styles.features} role="list">
          {FEATURES.map((feature) => (
            <li key={feature.title}>
              <span className={styles.icon}>
                <Icon name={feature.icon} size={20} />
              </span>
              <div>
                <h3>{feature.title}</h3>
                <p>{feature.text}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
