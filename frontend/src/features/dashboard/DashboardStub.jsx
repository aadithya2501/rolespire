import { Badge, Icon } from '@/components';
import { useAuth } from '@/features/auth/AuthProvider';
import styles from './DashboardStub.module.scss';

/**
 * Temporary dashboard shell shared by both roles until Phase 5.
 * @param {{ intro: string, items: { icon: string, title: string, text: string, phase: number }[] }} props
 */
export function DashboardStub({ intro, items }) {
  const { user } = useAuth();
  const firstName = user.name.split(' ')[0];

  return (
    <section className={`container ${styles.wrap}`}>
      <header className={styles.header}>
        <Badge tone="accent">{user.role_label}</Badge>
        <h1>Welcome, {firstName}</h1>
        <p>{intro}</p>
      </header>

      <ul className={styles.grid} role="list">
        {items.map((item) => (
          <li key={item.title} className={styles.card}>
            <span className={styles.icon}>
              <Icon name={item.icon} />
            </span>
            <h2>{item.title}</h2>
            <p>{item.text}</p>
            <Badge>Phase {item.phase}</Badge>
          </li>
        ))}
      </ul>
    </section>
  );
}
