import { describe, expect, it } from 'vitest';
import { jobShare } from './share';

const ORIGIN = 'https://rolespire.in';
const job = {
  slug: 'frontend-engineer-k3x9',
  title: 'Frontend Engineer',
  company: { name: 'Kaveri Labs' },
  salary: { min: 1800000, max: 2400000, currency: 'INR', period: 'year' },
  location_city: 'Bengaluru',
  work_mode_label: 'Hybrid',
};

describe('jobShare', () => {
  it('writes "title at company", then pay, place and work mode (spec 6.7)', () => {
    expect(jobShare(job, ORIGIN)).toMatchObject({
      url: 'https://rolespire.in/jobs/frontend-engineer-k3x9',
      title: 'Frontend Engineer at Kaveri Labs',
      text: 'Frontend Engineer at Kaveri Labs\n₹18–24 LPA · Bengaluru · Hybrid',
    });
  });

  it('says the period in words for other pay, with plain spaces, and leaves hidden pay out', () => {
    const dubai = {
      ...job,
      salary: { min: 14000, max: 18000, currency: 'AED', period: 'month' },
      location_city: 'Dubai',
      work_mode_label: 'On-site',
    };
    expect(jobShare(dubai, ORIGIN).text.split('\n')[1]).toBe('AED 14,000 – AED 18,000 a month · Dubai · On-site');
    expect(jobShare({ ...job, salary: null }, ORIGIN).text.split('\n')[1]).toBe('Bengaluru · Hybrid');
    expect(jobShare({ ...job, salary: null, location_city: null, work_mode_label: null }, ORIGIN).text).toBe(
      'Frontend Engineer at Kaveri Labs',
    );
  });

  it('links to WhatsApp, LinkedIn, X and email with the message and the link', () => {
    const { url, title, text, targets } = jobShare(job, ORIGIN);
    const href = Object.fromEntries(targets.map((target) => [target.label, target.href]));

    expect(Object.keys(href)).toEqual(['WhatsApp', 'LinkedIn', 'X', 'Email']);
    expect(href.WhatsApp).toBe(`https://wa.me/?text=${encodeURIComponent(`${text}\n${url}`)}`);
    expect(href.LinkedIn).toBe(`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`);
    expect(href.X).toBe(`https://x.com/intent/post?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`);
    expect(href.Email).toBe(
      `mailto:?subject=${encodeURIComponent(title)}&body=${encodeURIComponent(`${text}\n\n${url}`)}`,
    );
  });
});
