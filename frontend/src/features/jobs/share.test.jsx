import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { COMPANY, jobsPage, makeJob, makePublicJob, REFERENCE_DATA } from '@/test/fixtures';
import { EMPLOYER, mockApi, UNAUTHENTICATED } from '@/test/http';
import { renderApp } from '@/test/renderApp';
import { DESKTOP, PHONE, setViewport } from '@/test/viewport';

// Sharing a job (spec 6.7): the phone's share sheet on touch screens, a menu elsewhere.
const job = makePublicJob();
const url = `${window.location.origin}/jobs/${job.slug}`;
const message = `${job.title} at ${job.company.name}\n₹18–28 LPA · Bengaluru · Hybrid`;
const asGuest = {
  'GET auth/me': UNAUTHENTICATED,
  'GET reference-data': [200, { data: REFERENCE_DATA }],
  [`GET jobs/${job.slug}`]: [200, { data: job, more_from_company: [], viewer_application: null }],
};

afterEach(() => {
  delete navigator.share;
});

describe('sharing a job', () => {
  it('on a computer, offers WhatsApp, LinkedIn, X, email and copying the link', async () => {
    setViewport(DESKTOP);
    mockApi(asGuest);
    const user = userEvent.setup();
    renderApp(`/jobs/${job.slug}`);

    await user.click(await screen.findByRole('button', { name: `Share ${job.title}` }));
    expect(screen.getAllByRole('menuitem').map((item) => item.textContent)).toEqual([
      'WhatsApp',
      'LinkedIn',
      'X',
      'Email',
      'Copy link',
    ]);
    const linkedIn = screen.getByRole('menuitem', { name: 'LinkedIn' });
    expect(linkedIn).toHaveAttribute(
      'href',
      `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`,
    );
    expect(linkedIn).toHaveAttribute('target', '_blank');
    expect(screen.getByRole('menuitem', { name: 'WhatsApp' })).toHaveAttribute(
      'href',
      `https://wa.me/?text=${encodeURIComponent(`${message}\n${url}`)}`,
    );

    await user.click(screen.getByRole('menuitem', { name: 'Copy link' }));
    expect(await screen.findByText('Link copied.')).toBeInTheDocument();
    expect(await navigator.clipboard.readText()).toBe(url);
  });

  it("on a phone, opens the phone's own share sheet with the message and link", async () => {
    setViewport(PHONE, { touch: true });
    navigator.share = vi.fn(() => Promise.resolve());
    mockApi(asGuest);
    const user = userEvent.setup();
    renderApp(`/jobs/${job.slug}`);

    // In the bar at the bottom, between Save and Apply.
    const bar = await screen.findByRole('region', { name: 'Job actions' });
    await user.click(await within(bar).findByRole('button', { name: `Share ${job.title}` }));

    expect(navigator.share).toHaveBeenCalledWith({ title: `${job.title} at ${job.company.name}`, text: message, url });
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });

  it('copies the link if the share sheet fails, and does nothing if the person cancels', async () => {
    setViewport(PHONE, { touch: true });
    navigator.share = vi.fn(() => Promise.reject(new DOMException('Share canceled', 'AbortError')));
    mockApi(asGuest);
    const user = userEvent.setup();
    renderApp(`/jobs/${job.slug}`);
    const share = await within(await screen.findByRole('region', { name: 'Job actions' })).findByRole('button', {
      name: `Share ${job.title}`,
    });

    await user.click(share);
    await waitFor(() => expect(navigator.share).toHaveBeenCalledTimes(1));
    expect(screen.queryByText('Link copied.')).not.toBeInTheDocument();

    navigator.share = vi.fn(() => Promise.reject(new DOMException('Not allowed', 'NotAllowedError')));
    await user.click(share);
    expect(await screen.findByText('Link copied.')).toBeInTheDocument();
    expect(await navigator.clipboard.readText()).toBe(url);
  });
});

describe('sharing from the employer job list', () => {
  it('offers Share on published jobs only, with the public link', async () => {
    setViewport(DESKTOP);
    const published = makeJob({
      id: 42,
      title: 'Laravel Engineer',
      slug: 'laravel-engineer-x1',
      status: 'published',
      status_label: 'Published',
    });
    mockApi({
      'GET auth/me': [200, { data: EMPLOYER }],
      'GET reference-data': [200, { data: REFERENCE_DATA }],
      'GET employer/company': [200, { data: COMPANY }],
      'GET employer/jobs': [200, jobsPage([makeJob(), published])],
    });
    const user = userEvent.setup();
    renderApp('/employer/jobs');

    await user.click(await screen.findByRole('button', { name: 'Share Laravel Engineer' }));
    expect(screen.queryByRole('button', { name: `Share ${makeJob().title}` })).not.toBeInTheDocument(); // the draft
    const publicUrl = `${window.location.origin}/jobs/laravel-engineer-x1`;
    expect(screen.getByRole('menuitem', { name: 'WhatsApp' })).toHaveAttribute(
      'href',
      `https://wa.me/?text=${encodeURIComponent(`Laravel Engineer at Kaveri Labs\n₹18–28 LPA · Bengaluru · Hybrid\n${publicUrl}`)}`,
    );
  });
});
