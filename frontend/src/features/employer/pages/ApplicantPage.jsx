import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { applicantResumeUrl, changeApplicantStatus, fetchApplicant, saveApplicantNotes } from '@/api/employer';
import { Alert, Button, Icon, SelectField, Skeleton, TextareaField, TextField, useToast, RetryButton } from '@/components';
import { ApplicationStatusBadge } from '@/components/Badge/ApplicationStatusBadge';
import { Timeline } from '@/components/Timeline/Timeline';
import { useDownload } from '@/hooks/useDownload';
import { useFetch } from '@/hooks/useFetch';
import { usePageTitle } from '@/hooks/usePageTitle';
import { useReferenceData } from '@/hooks/useReferenceData';
import { formatMoney } from '@/lib/format';
import styles from '@/features/seeker/Seeker.module.scss';

const dateFormat = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });

function StatusForm({ application, onSaved }) {
  const toast = useToast();
  const { data: reference } = useReferenceData();
  const [status, setStatus] = useState(application.status);
  const [note, setNote] = useState('');
  const [isBusy, setIsBusy] = useState(false);

  async function save(event) {
    event.preventDefault();
    setIsBusy(true);
    try {
      const updated = await changeApplicantStatus(application.id, status, note.trim());
      toast.success(`Moved to ${updated.status_label}.`);
      setNote('');
      onSaved(updated);
    } catch (err) {
      toast.error(err.fieldError?.('status') ?? err.message);
    } finally {
      setIsBusy(false);
    }
  }

  return (
    <form className={styles.statusForm} onSubmit={save}>
      <SelectField
        label="Stage"
        // Until reference data arrives, offer the current stage so the select isn't blank.
        options={reference?.application_statuses ?? [{ value: application.status, label: application.status_label }]}
        value={status}
        onChange={(event) => setStatus(event.target.value)}
      />
      <TextField
        label="Message to the applicant (optional)"
        hint="Shown on their timeline, e.g. an interview date."
        value={note}
        maxLength={500}
        onChange={(event) => setNote(event.target.value)}
      />
      <Button type="submit" isLoading={isBusy} disabled={status === application.status && !note.trim()}>
        Update stage
      </Button>
    </form>
  );
}

function NotesForm({ application, onSaved }) {
  const toast = useToast();
  const [notes, setNotes] = useState(application.employer_notes ?? '');
  const [isBusy, setIsBusy] = useState(false);
  const isDirty = notes.trim() !== (application.employer_notes ?? '');

  async function save(event) {
    event.preventDefault();
    setIsBusy(true);
    try {
      onSaved(await saveApplicantNotes(application.id, notes));
      toast.success('Notes saved.');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setIsBusy(false);
    }
  }

  return (
    <form className={styles.statusForm} onSubmit={save}>
      <TextareaField
        label="Private notes"
        hint="Only your team sees these."
        value={notes}
        maxLength={5000}
        rows={5}
        onChange={(event) => setNotes(event.target.value)}
      />
      <Button type="submit" variant="secondary" isLoading={isBusy} disabled={!isDirty}>
        Save notes
      </Button>
    </form>
  );
}

/** The applicant's own profile, as they keep it now (not a copy from when they applied). */
function ApplicantProfile({ profile }) {
  if (!profile) {
    return (
      <section className={styles.card} aria-labelledby="profile-title">
        <h2 id="profile-title">Profile</h2>
        <p className={styles.muted}>This applicant hasn’t filled in a profile. Their resume has the details.</p>
      </section>
    );
  }

  const place = [profile.location_city, profile.location_state, profile.location_country].filter(Boolean).join(', ');
  const facts = [
    ['Experience', profile.years_experience !== null ? `${profile.years_experience} ${profile.years_experience === 1 ? 'year' : 'years'}` : null],
    ['Location', place],
    ['Looking for', profile.desired_employment_type_label],
    ['Expected salary', profile.desired_salary_min ? formatMoney(profile.desired_salary_min, profile.desired_salary_currency) : null],
    ['Phone', profile.phone ? <a href={`tel:${profile.phone.replace(/[^\d+]/g, '')}`}>{profile.phone}</a> : null],
    ['LinkedIn', profile.linkedin_url ? <a href={profile.linkedin_url} target="_blank" rel="noopener noreferrer nofollow">Open profile</a> : null],
    ['Portfolio', profile.portfolio_url ? <a href={profile.portfolio_url} target="_blank" rel="noopener noreferrer nofollow">Open link</a> : null],
  ].filter(([, value]) => value);

  return (
    <section className={styles.card} aria-labelledby="profile-title">
      <h2 id="profile-title">Profile</h2>
      {profile.headline && <p className={styles.fileLine}>{profile.headline}</p>}
      {profile.bio && <div className={styles.letter}>{profile.bio}</div>}
      {facts.length > 0 && (
        <dl className={styles.facts}>
          {facts.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      )}
      {profile.skills?.length > 0 && (
        <ul className={styles.skills} role="list" aria-label="Skills">
          {profile.skills.map((skill) => (
            <li key={skill}>{skill}</li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function ApplicantPage() {
  const { applicationId } = useParams();
  const { data, error, reload } = useFetch((signal) => fetchApplicant(applicationId, { signal }), applicationId);
  const [override, setOverride] = useState(null);
  const { download, isDownloading } = useDownload();

  const fetched = data?.id === Number(applicationId) ? data : null;
  const application = override?.id === Number(applicationId) ? override : fetched;
  usePageTitle(application ? `${application.applicant.name}: ${application.job.title}` : 'Applicant');

  if (error) {
    return (
      <div className={styles.page}>
        <Alert tone="danger" title={error.status === 404 || error.status === 403 ? 'Application not found' : 'Something went wrong'}>
          {error.message}
        </Alert>
        {error.status !== 404 && error.status !== 403 && <RetryButton onRetry={reload} className={styles.retryButton} />}
      </div>
    );
  }

  if (!application) {
    return (
      <div className={styles.page} aria-busy="true">
        <Skeleton height="2.5rem" width="50%" />
        <Skeleton height="16rem" radius="12px" />
      </div>
    );
  }

  const timeline = application.events.map((event) => ({
    id: event.id,
    title: event.status_label,
    date: event.created_at,
    detail: event.note,
  }));

  // Someone who deleted their account: only the stage and dates remain (privacy spec §5.6).
  if (application.applicant.deleted) {
    return (
      <div className={styles.page}>
        <Link to={`/employer/jobs/${application.job.id}/applicants`} className={styles.back}>
          ← Applicants for {application.job.title}
        </Link>
        <header className={styles.detailHeader}>
          <div>
            <h1>Deleted applicant</h1>
            <p className={styles.meta}>
              {application.job.title} · Applied {dateFormat.format(new Date(application.applied_at))}
            </p>
          </div>
          <ApplicationStatusBadge status={application.status} label={application.status_label} />
        </header>
        <Alert tone="warning">
          This person deleted their Rolespire account, so their details, resume and cover letter are gone.
        </Alert>
        <section className={styles.card} aria-labelledby="history-title">
          <h2 id="history-title">History</h2>
          <Timeline items={timeline} label="Application history" />
        </section>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <Link to={`/employer/jobs/${application.job.id}/applicants`} className={styles.back}>
        ← Applicants for {application.job.title}
      </Link>

      <header className={styles.detailHeader}>
        <div>
          <h1>{application.applicant.name}</h1>
          <p className={styles.meta}>
            <a href={`mailto:${application.applicant.email}`}>{application.applicant.email}</a> · Applied{' '}
            {dateFormat.format(new Date(application.applied_at))}
          </p>
        </div>
        <ApplicationStatusBadge status={application.status} label={application.status_label} />
      </header>

      <div className={styles.detailGrid}>
        <div className={styles.stack}>
          <ApplicantProfile profile={application.profile} />

          <section className={styles.card} aria-labelledby="resume-title">
            <h2 id="resume-title">Resume</h2>
            <p className={styles.fileLine}>
              <Icon name="file" size={18} /> {application.resume_original_name}
            </p>
            <div className={styles.cardActions}>
              <Button variant="secondary" size="sm" iconStart="download" isLoading={isDownloading} onClick={() => download(applicantResumeUrl(application.id), application.resume_original_name)}>
                Download
              </Button>
            </div>
          </section>

          <section className={styles.card} aria-labelledby="letter-title">
            <h2 id="letter-title">Cover letter</h2>
            {application.cover_letter ? (
              <div className={styles.letter}>{application.cover_letter}</div>
            ) : (
              <p className={styles.muted}>No cover letter.</p>
            )}
          </section>

          <section className={styles.card} aria-labelledby="history-title">
            <h2 id="history-title">History</h2>
            <Timeline items={timeline} label="Application history" />
          </section>
        </div>

        <aside className={styles.stack} aria-label="Manage application">
          <section className={styles.card}>
            <h2>Stage</h2>
            {application.can_change_status ? (
              <StatusForm key={application.status} application={application} onSaved={setOverride} />
            ) : (
              <p className={styles.muted}>The applicant withdrew. This application is closed.</p>
            )}
          </section>
          <section className={styles.card}>
            <NotesForm key={application.id} application={application} onSaved={setOverride} />
          </section>
        </aside>
      </div>
    </div>
  );
}
