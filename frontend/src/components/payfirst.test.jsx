import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { makePublicJob } from '@/test/fixtures';
import { Icon, PayLine, ProgressSteps, stageIndex } from '.';

describe('PayLine', () => {
  // As in the approved samples: cards say "₹18–28 L · a year", the job page "₹18–28 LPA".
  it('shows Indian yearly pay on cards as lakhs a year', () => {
    render(<PayLine job={makePublicJob()} />);
    expect(screen.getByText('₹18–28 L')).toBeInTheDocument();
    expect(screen.getByText('a year')).toBeInTheDocument();
  });

  it('shows Indian yearly pay on the job page as LPA, without repeating the period', () => {
    render(<PayLine job={makePublicJob()} size="lg" />);
    expect(screen.getByText('₹18–28 LPA')).toBeInTheDocument();
    expect(screen.queryByText('a year')).not.toBeInTheDocument();
  });

  it('shows other currencies with the period in words', () => {
    render(<PayLine job={makePublicJob({ salary: { min: 14000, max: 18000, currency: 'AED', period: 'month' } })} />);
    expect(screen.getByText(/AED\s?14,000 – AED\s?18,000/)).toBeInTheDocument();
    expect(screen.getByText('a month')).toBeInTheDocument();
  });

  it('says when pay is hidden', () => {
    render(<PayLine job={makePublicJob({ salary: null })} />);
    expect(screen.getByText('Pay not shown')).toBeInTheDocument();
  });

  it('keeps very long ranges whole', () => {
    render(<PayLine job={makePublicJob({ salary: { min: 140000, max: 180000, currency: 'AED', period: 'year' } })} />);
    expect(screen.getByText(/AED\s?140,000 – AED\s?180,000/)).toBeInTheDocument();
    expect(screen.getByText('a year')).toBeInTheDocument();
  });
});

describe('ProgressSteps', () => {
  it('marks the current stage and the ones before it', () => {
    render(<ProgressSteps status="interview" />);
    const list = screen.getByRole('list', { name: 'Application progress' });
    const items = within(list).getAllByRole('listitem');
    expect(items.map((item) => item.textContent)).toEqual(['Applied', 'Review', 'Interview', 'Offer']);
    expect(items[2]).toHaveAttribute('aria-current', 'step');
    expect(items.slice(0, 2).every((item) => item.hasAttribute('data-done'))).toBe(true);
    expect(items[3]).not.toHaveAttribute('data-done');
  });

  it('draws nothing for end states (callers show a badge)', () => {
    const { container } = render(<ProgressSteps status="rejected" />);
    expect(container).toBeEmptyDOMElement();
  });

  it('maps every status to a stage', () => {
    expect(['submitted', 'reviewing', 'shortlisted', 'interview', 'offered', 'hired', 'rejected', 'withdrawn'].map(stageIndex))
      .toEqual([0, 1, 1, 2, 3, -1, -1, -1]);
  });
});

describe('Pay-first icons', () => {
  it.each(['home', 'compass', 'users', 'layout', 'columns', 'list', 'filter', 'share', 'grip', 'checkCircle'])('has the %s icon', (name) => {
    const { container } = render(<Icon name={name} />);
    expect(container.querySelector('svg')).not.toBeNull();
  });
});
