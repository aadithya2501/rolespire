import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { COMPANY, makePublicJob, REFERENCE_DATA } from '@/test/fixtures';
import { failOnce, EMPLOYER, mockApi, requestsTo, SEEKER, sentBody } from '@/test/http';
import { renderApp } from '@/test/renderApp';
import { styleBlock } from '@/test/styles';
import { DESKTOP, setViewport } from '@/test/viewport';

const asSeeker = { 'GET auth/me': [200, { data: SEEKER }], 'GET reference-data': [200, { data: REFERENCE_DATA }] };
const asEmployer = {
  'GET auth/me': [200, { data: EMPLOYER }],
  'GET reference-data': [200, { data: REFERENCE_DATA }],
  'GET employer/company': [200, { data: COMPANY }],
};

const LEVELS = [[90, 'Excellent'], [70, 'Strong'], [40, 'Good'], [0, 'Getting started']];
const strength = (score = 0, tips = []) => ({ score, level: LEVELS.find(([min]) => score >= min)[1], tips });
const tip = (key, label, target = 'profile', points = 10) => ({ key, label, hint: `Why: ${label}`, points, target });

const EMPTY_PROFILE = {
  headline: null, bio: null, phone: null, location_city: null, location_state: null, location_country: 'IN',
  years_experience: null, desired_employment_type: null, desired_employment_type_label: null, desired_salary_min: null,
  desired_salary_currency: 'INR', is_open_to_work: true, linkedin_url: null, portfolio_url: null, skills: [],
};

describe('job seeker overview', () => {
  it('shows your applications, employer updates, the next profile step and matching jobs', async () => {
    mockApi({
      ...asSeeker,
      'GET seeker/overview': [200, { data: {
        counts: { active: 3, interview: 1, offered: 0, closed: 1 },
        recent_updates: [{ id: 9, application_id: 501, job_title: 'Senior React Developer', company_name: 'Kaveri Labs', status: 'interview', status_label: 'Interview', note: 'Panel on 12 Dec', created_at: '2026-12-09T10:00:00Z' }],
        strength: strength(55, [tip('skills_five', 'Add at least 5 skills'), tip('summary', 'Write a short summary')]),
        jobs_for_you: [{ ...makePublicJob({ id: 7, slug: 'frontend-7', title: 'Frontend Engineer' }), matched_skills: ['React'] }],
      } }],
      // The tile counts what is in progress from the list itself.
      'GET seeker/applications': [200, { data: ['interview', 'reviewing', 'submitted', 'rejected'].map((status, index) => ({ id: 600 + index, status, status_label: status, job: { id: index, slug: `j${index}`, title: `Job ${index}`, company_name: 'Kaveri Labs' }, applied_at: '2026-12-01T10:00:00Z', updated_at: '2026-12-05T10:00:00Z' })) }],
    });
    renderApp('/seeker');

    expect(await screen.findByRole('heading', { level: 1, name: /^Good (morning|afternoon|evening), Asha$/ })).toBeInTheDocument();
    expect(screen.getByRole('search')).toBeInTheDocument();
    expect(await within(await screen.findByRole('region', { name: /Your applications/ })).findByText('3 active')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Senior React Developer.*Panel on 12 Dec/ })).toHaveAttribute('href', '/seeker/applications/501');
    const profile = screen.getByRole('region', { name: 'Profile strength' });
    expect(within(profile).getByRole('progressbar', { name: 'Profile strength' })).toHaveAttribute('aria-valuenow', '55');
    expect(within(profile).getByText('Good')).toBeInTheDocument();
    // The tip worth most comes first.
    expect(within(profile).getByRole('link', { name: /Add at least 5 skills/ })).toHaveAttribute('href', '/seeker/profile');
    expect(within(profile).queryByRole('link', { name: /Write a short summary/ })).not.toBeInTheDocument();
    const match = screen.getByRole('link', { name: 'Frontend Engineer' });
    expect(match).toHaveAttribute('href', '/jobs/frontend-7');
    expect(within(match.closest('article')).getByText('Matches React')).toBeInTheDocument();

    const sections = screen.getByRole('navigation', { name: 'Main' });
    expect(within(sections).getByRole('link', { name: 'Home' })).toHaveAttribute('aria-current', 'page');
  });
});

describe('profile strength', () => {
  const tips = [
    tip('resume', 'Upload a resume', 'resumes', 15),
    tip('headline', 'Add a headline'),
    tip('skills_five', 'Add at least 5 skills'),
    tip('links', 'Add LinkedIn or a portfolio', 'profile', 5),
  ];

  it('on the profile page: the score, the level and the top three tips, each leading to its field', async () => {
    mockApi({ ...asSeeker, 'GET seeker/profile': [200, { data: EMPTY_PROFILE, meta: { strength: strength(35, tips), max_skills: 20 } }], 'GET skills': [200, { data: [] }] });
    const user = userEvent.setup();
    renderApp('/seeker/profile');

    const panel = await screen.findByRole('region', { name: 'Profile strength' });
    expect(within(panel).getByRole('progressbar', { name: 'Profile strength' })).toHaveAttribute('aria-valuenow', '35');
    expect(within(panel).getByText('Getting started')).toBeInTheDocument();
    expect(within(panel).getAllByRole('listitem')).toHaveLength(3);
    expect(within(panel).getByRole('link', { name: /Upload a resume/ })).toHaveAttribute('href', '/seeker/resumes');
    expect(within(panel).queryByText(/Add LinkedIn/)).not.toBeInTheDocument();

    await user.click(within(panel).getByRole('button', { name: /Add a headline/ }));
    expect(screen.getByRole('textbox', { name: /Headline/ })).toHaveFocus();
  });

  it('updates after saving', async () => {
    mockApi({
      ...asSeeker,
      'GET seeker/profile': [200, { data: EMPTY_PROFILE, meta: { strength: strength(35, tips), max_skills: 20 } }],
      'PUT seeker/profile': [200, { data: { ...EMPTY_PROFILE, headline: 'Senior React developer' }, meta: { strength: strength(80, [tip('links', 'Add LinkedIn or a portfolio', 'profile', 5)]), max_skills: 20 } }],
      'GET skills': [200, { data: [] }],
    });
    const user = userEvent.setup();
    renderApp('/seeker/profile');

    await user.type(await screen.findByRole('textbox', { name: /Headline/ }), 'Senior React developer');
    await user.click(screen.getByRole('button', { name: /^Save/ }));

    const panel = screen.getByRole('region', { name: 'Profile strength' });
    expect(await within(panel).findByText('Strong')).toBeInTheDocument();
    expect(within(panel).getByRole('progressbar', { name: 'Profile strength' })).toHaveAttribute('aria-valuenow', '80');
  });
});

describe('job seeker home: your applications', () => {
  it('shows active applications with their progress, Interview current', async () => {
    mockApi({
      ...asSeeker,
      'GET seeker/overview': [200, { data: { counts: { active: 1, interview: 1, offered: 0, closed: 0 }, recent_updates: [], strength: strength(55, [tip('resume', 'Upload a resume', 'resumes', 15)]), jobs_for_you: [] } }],
      'GET seeker/applications': [200, { data: [
        { id: 501, status: 'interview', status_label: 'Interview', job: { id: 1, slug: 'a', title: 'Senior React Developer', company_name: 'Kaveri Labs' }, applied_at: '2026-12-01T10:00:00Z', updated_at: '2026-12-05T10:00:00Z' },
        { id: 502, status: 'rejected', status_label: 'Not selected', job: { id: 2, slug: 'b', title: 'Data Analyst', company_name: 'Kaveri Labs' }, applied_at: '2026-12-01T10:00:00Z', updated_at: '2026-12-05T10:00:00Z' },
      ] }],
    });
    renderApp('/seeker');

    const tile = await screen.findByRole('region', { name: /Your applications/ });
    expect(await within(tile).findByRole('link', { name: 'Senior React Developer' })).toHaveAttribute('href', '/seeker/applications/501');
    const progress = within(tile).getByRole('list', { name: 'Application progress' });
    expect(within(progress).getByText('Interview').closest('li')).toHaveAttribute('aria-current', 'step');
    expect(within(tile).queryByText('Data Analyst')).not.toBeInTheDocument(); // closed ones stay on the list page
  });
});

describe('job seeker home: review fixes', () => {
  const overview = { counts: { active: 1, interview: 1, offered: 0, closed: 0 }, recent_updates: [], strength: strength(55, [tip('resume', 'Upload a resume', 'resumes', 15)]), jobs_for_you: [] };
  const application = { id: 501, status: 'interview', status_label: 'Interview', job: { id: 1, slug: 'a', title: 'Senior React Developer', company_name: 'Kaveri Labs' }, applied_at: '2026-12-01T10:00:00Z', updated_at: '2026-12-05T10:00:00Z' };

  it('still shows your applications when the rest of the home page fails', async () => {
    mockApi({ ...asSeeker, 'GET seeker/overview': [500, { message: 'down' }], 'GET seeker/applications': [200, { data: [application] }] });
    renderApp('/seeker');

    const tile = await screen.findByRole('region', { name: /Your applications/ });
    expect(await within(tile).findByRole('link', { name: 'Senior React Developer' })).toBeInTheDocument();
    expect(within(tile).getByText('1 active')).toBeInTheDocument();
  });

  it('offers a retry when your applications fail to load', async () => {
    let calls = 0;
    const api = mockApi({
      ...asSeeker,
      'GET seeker/overview': [200, { data: overview }],
      'GET seeker/applications': () => (++calls === 1 ? [500, { message: 'down' }] : [200, { data: [application] }]),
    });
    const user = userEvent.setup();
    renderApp('/seeker');

    const tile = await screen.findByRole('region', { name: /Your applications/ });
    await user.click(await within(tile).findByRole('button', { name: 'Try again' }));

    expect(await within(tile).findByRole('link', { name: 'Senior React Developer' })).toBeInTheDocument();
    expect(requestsTo(api, 'GET', 'seeker/applications')).toHaveLength(2);
  });

  it('shows the saved count only once it is known', async () => {
    const api = mockApi({ ...asSeeker, 'GET seeker/overview': [200, { data: overview }], 'GET seeker/applications': [200, { data: [] }], 'GET seeker/saved-jobs': [500, { message: 'down' }] });
    renderApp('/seeker');

    const saved = await screen.findByRole('link', { name: /Saved jobs/ });
    await waitFor(() => expect(requestsTo(api, 'GET', 'seeker/saved-jobs')).toHaveLength(1));
    expect(saved).not.toHaveTextContent(/\d+ jobs?/);
  });

  it('shows the saved count once loaded', async () => {
    mockApi({ ...asSeeker, 'GET seeker/overview': [200, { data: overview }], 'GET seeker/applications': [200, { data: [] }], 'GET seeker/saved-jobs': [200, { data: [101] }] });
    renderApp('/seeker');

    expect(await screen.findByRole('link', { name: /Saved jobs\s*1 job$/ })).toBeInTheDocument();
  });

  it('lets long notes and links wrap in the updates list (phones)', () => {
    expect(styleBlock('../features/seeker/pages/SeekerHome.module.scss', '.note')).toMatch(/overflow-wrap:\s*anywhere/);
    expect(styleBlock('../features/seeker/pages/SeekerHome.module.scss', '.update')).toMatch(/flex-wrap:\s*wrap/);
  });
});

describe('loading errors offer a retry (profile)', () => {
  it('on the profile page', async () => {
    mockApi({ ...asSeeker, 'GET seeker/profile': failOnce([200, { data: EMPTY_PROFILE, meta: { strength: strength(), max_skills: 20 } }]), 'GET skills': [200, { data: [] }] });
    const user = userEvent.setup();
    renderApp('/seeker/profile');

    await user.click(await screen.findByRole('button', { name: 'Try again' }));
    expect(await screen.findByLabelText('Headline')).toBeInTheDocument();
  });
});

describe('job seeker profile', () => {
  it('saves the profile with skills, numbers and cleared links', async () => {
    const api = mockApi({
      ...asSeeker,
      'GET seeker/profile': [200, { data: EMPTY_PROFILE, meta: { strength: strength(), max_skills: 20 } }],
      'GET skills': [200, { data: [] }],
      'PUT seeker/profile': [200, { data: EMPTY_PROFILE, meta: { strength: strength(), max_skills: 20 } }],
    });
    const user = userEvent.setup();
    renderApp('/seeker/profile');

    await user.type(await screen.findByLabelText('Headline'), 'Frontend engineer');
    await user.type(screen.getByLabelText('Skills'), 'React{Enter}');
    await user.selectOptions(screen.getByLabelText('State / UT'), 'Karnataka');
    await user.type(screen.getByLabelText('Years of experience'), '5');
    await user.type(screen.getByLabelText('LinkedIn'), 'linkedin.com/in/asha');
    await user.click(screen.getByRole('button', { name: 'Save profile' }));

    expect(screen.getByText('Enter a full link starting with https://')).toBeInTheDocument();
    expect(requestsTo(api, 'PUT', 'seeker/profile')).toHaveLength(0);

    await user.clear(screen.getByLabelText('LinkedIn'));
    await user.click(screen.getByRole('button', { name: 'Save profile' }));

    expect(await screen.findByText('Profile saved.')).toBeInTheDocument();
    expect(sentBody(api, 'PUT', 'seeker/profile')).toMatchObject({
      headline: 'Frontend engineer',
      skills: ['React'],
      location_country: 'IN',
      location_state: 'Karnataka',
      years_experience: 5,
      desired_salary_min: null,
      desired_employment_type: null,
      is_open_to_work: true,
      linkedin_url: '',
    });
  });

  it('shows server validation errors next to fields', async () => {
    mockApi({
      ...asSeeker,
      'GET seeker/profile': [200, { data: EMPTY_PROFILE, meta: { strength: strength(), max_skills: 20 } }],
      'PUT seeker/profile': [422, { message: 'Invalid', errors: { phone: ['Enter a phone number using digits, spaces, +, - or brackets.'] } }],
    });
    const user = userEvent.setup();
    renderApp('/seeker/profile');

    await user.type(await screen.findByLabelText('Phone'), 'call me');
    await user.click(screen.getByRole('button', { name: 'Save profile' }));

    expect(await screen.findByText('Enter a phone number using digits, spaces, +, - or brackets.')).toBeInTheDocument();
  });
});

describe('account', () => {
  it('changes the name everywhere and the password', async () => {
    const api = mockApi({
      'GET auth/me': [200, { data: SEEKER }],
      'PUT account': [200, { data: { ...SEEKER, name: 'Asha V' } }],
      'PUT account/password': [200, { message: 'ok' }],
    });
    const user = userEvent.setup();
    setViewport(DESKTOP); // the name shows in the rail's account block
    renderApp('/account');

    const name = await screen.findByLabelText('Name');
    await user.clear(name);
    await user.type(name, 'Asha V');
    await user.click(screen.getByRole('button', { name: 'Save name' }));
    expect(await screen.findByText('Name updated.')).toBeInTheDocument();
    expect(within(screen.getByRole('complementary')).getByText('Asha V')).toBeInTheDocument();

    await user.type(screen.getByLabelText('Current password'), 'Password1');
    await user.type(screen.getByLabelText('New password'), 'NewPassword2');
    await user.type(screen.getByLabelText('Confirm new password'), 'NewPassword3');
    await user.click(screen.getByRole('button', { name: 'Change password' }));
    expect(screen.getByText('The passwords don’t match.')).toBeInTheDocument();

    await user.clear(screen.getByLabelText('Confirm new password'));
    await user.type(screen.getByLabelText('Confirm new password'), 'NewPassword2');
    await user.click(screen.getByRole('button', { name: 'Change password' }));

    await waitFor(() =>
      expect(sentBody(api, 'PUT', 'account/password')).toEqual({ current_password: 'Password1', password: 'NewPassword2', password_confirmation: 'NewPassword2' }),
    );
    expect(await screen.findByText(/Password changed/)).toBeInTheDocument();
    expect(screen.getByLabelText('Current password')).toHaveValue('');
  });

  it('asks guests to sign in first', async () => {
    mockApi({ 'GET auth/me': [401, { message: 'Unauthenticated.' }] });
    const router = renderApp('/account');

    await waitFor(() => expect(router.state.location.pathname).toBe('/login'));
  });
});

describe('employer applicants across jobs', () => {
  const row = (id, name, job, overrides = {}) => ({
    id,
    status: 'submitted',
    status_label: 'Applied',
    can_change_status: true,
    job,
    applicant: { name, email: `${name.split(' ')[0].toLowerCase()}@example.com` },
    resume_original_name: 'cv.pdf',
    has_cover_letter: false,
    cover_letter: null,
    employer_notes: null,
    applied_at: '2026-12-08T10:00:00Z',
    updated_at: '2026-12-08T10:00:00Z',
    ...overrides,
  });

  it('filters by stage, job and search, kept in the URL', async () => {
    const react = { id: 41, title: 'Senior React Developer' };
    const api = mockApi({
      ...asEmployer,
      'GET employer/applications': [200, {
        data: [row(501, 'Asha Verma', react), row(502, 'Vikram Rao', { id: 42, title: 'Data Analyst' })],
        meta: {
          counts: { all: 2, submitted: 2, reviewing: 0, interview: 0, rejected: 0, withdrawn: 0 },
          statuses: REFERENCE_DATA.application_statuses,
          jobs: [react, { id: 42, title: 'Data Analyst' }],
          current_page: 1,
          last_page: 1,
        },
      }],
    });
    const user = userEvent.setup();
    const router = renderApp('/employer/applicants?status=submitted');

    expect(await screen.findByText(/Senior React Developer · asha@example.com/)).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Applied/ })).toHaveAttribute('aria-selected', 'true');
    expect(requestsTo(api, 'GET', 'employer/applications')[0].searchParams.get('status')).toBe('submitted');

    await user.selectOptions(screen.getByRole('combobox', { name: 'Job' }), '41');
    await waitFor(() => expect(router.state.location.search).toContain('job=41'));

    await user.type(screen.getByRole('searchbox', { name: 'Search applicants' }), 'asha');
    await waitFor(() => expect(router.state.location.search).toContain('q=asha'));
    await waitFor(() => {
      const last = requestsTo(api, 'GET', 'employer/applications').at(-1).searchParams;
      expect([last.get('status'), last.get('job'), last.get('q')]).toEqual(['submitted', '41', 'asha']);
    });

    const sections = screen.getByRole('navigation', { name: 'Main' });
    expect(within(sections).getByRole('link', { name: 'Applicants' })).toHaveAttribute('aria-current', 'page');
  });

  it('shows the applicant’s profile on their application', async () => {
    mockApi({
      ...asEmployer,
      'GET employer/applications/501': [200, { data: {
        ...row(501, 'Asha Verma', { id: 41, title: 'Senior React Developer' }),
        events: [{ id: 1, status: 'submitted', status_label: 'Applied', note: null, created_at: '2026-12-08T10:00:00Z' }],
        profile: { ...EMPTY_PROFILE, headline: 'Frontend engineer', years_experience: 5, phone: '+91 98765 43210', linkedin_url: 'https://linkedin.com/in/asha', skills: ['React', 'TypeScript'] },
      } }],
    });
    renderApp('/employer/applicants/501');

    const profile = await screen.findByRole('region', { name: 'Profile' });
    expect(within(profile).getByText('Frontend engineer')).toBeInTheDocument();
    expect(within(profile).getByText('5 years')).toBeInTheDocument();
    expect(within(profile).getByRole('link', { name: '+91 98765 43210' })).toHaveAttribute('href', 'tel:+919876543210');
    expect(within(profile).getByRole('link', { name: 'Open profile' })).toHaveAttribute('rel', 'noopener noreferrer nofollow');
    expect(within(within(profile).getByRole('list', { name: 'Skills' })).getAllByRole('listitem')).toHaveLength(2);
  });
});

describe('phase 5 review fixes', () => {
  const page = (overrides = {}) => [200, {
    data: [],
    meta: { counts: { all: 0 }, statuses: REFERENCE_DATA.application_statuses, jobs: [], current_page: 1, last_page: 1, ...overrides },
  }];

  it('ignores an unknown stage in the URL instead of failing the whole page', async () => {
    const api = mockApi({ ...asEmployer, 'GET employer/applications': page() });
    renderApp('/employer/applicants?status=bogus');

    expect(await screen.findByRole('tab', { name: /All/ })).toHaveAttribute('aria-selected', 'true');
    expect(requestsTo(api, 'GET', 'employer/applications').every((url) => !url.searchParams.has('status'))).toBe(true);
  });

  it('keeps the filters on screen when the server rejects them', async () => {
    mockApi({ ...asEmployer, 'GET employer/applications': [422, { message: 'The selected job is invalid.', errors: { job: ['The selected job is invalid.'] } }] });
    renderApp('/employer/applicants?job=999');

    expect(await screen.findByText(/The selected job is invalid./)).toBeInTheDocument();
    expect(screen.getByRole('searchbox', { name: 'Search applicants' })).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Job' })).toBeInTheDocument();
  });

  it('clears the search box when the URL loses the search', async () => {
    const api = mockApi({ ...asEmployer, 'GET employer/applications': page() });
    const user = userEvent.setup();
    renderApp('/employer/applicants?q=asha');

    expect(await screen.findByRole('searchbox', { name: 'Search applicants' })).toHaveValue('asha');
    await user.click(within(screen.getByRole('navigation', { name: 'Main' })).getByRole('link', { name: 'Applicants' }));

    await waitFor(() => expect(screen.getByRole('searchbox', { name: 'Search applicants' })).toHaveValue(''));
    await waitFor(() => expect(requestsTo(api, 'GET', 'employer/applications').at(-1).searchParams.has('q')).toBe(false));
  });

  it('shows the profile as the server saved it', async () => {
    mockApi({
      ...asSeeker,
      'GET seeker/profile': [200, { data: EMPTY_PROFILE, meta: { strength: strength(), max_skills: 20 } }],
      'GET skills': [200, { data: [] }],
      'PUT seeker/profile': [200, { data: { ...EMPTY_PROFILE, skills: ['React'] }, meta: { strength: strength(), max_skills: 20 } }],
    });
    const user = userEvent.setup();
    renderApp('/seeker/profile');

    await user.type(await screen.findByLabelText('Skills'), 'reactjs{Enter}');
    await user.click(screen.getByRole('button', { name: 'Save profile' }));

    expect(await screen.findByText('Profile saved.')).toBeInTheDocument();
    expect(await screen.findByText('React')).toBeInTheDocument();
    expect(screen.queryByText('reactjs')).not.toBeInTheDocument();
  });
});
