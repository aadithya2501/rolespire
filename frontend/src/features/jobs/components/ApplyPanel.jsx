import { useState } from 'react';
import { Link, useLocation } from 'react-router';
import { applyToJob, fetchResumes } from '@/api/seeker';
import { Alert, Button, FileDropzone, Sheet, TextareaField, useToast, RetryButton } from '@/components';
import { ApplicationStatusBadge } from '@/components/Badge/ApplicationStatusBadge';
import { useAuth } from '@/features/auth/AuthProvider';
import { ROLES } from '@/features/auth/roles';
import { useFetch } from '@/hooks/useFetch';
import { RESUME_ACCEPT, RESUME_HINT, RESUME_MAX_BYTES } from '@/lib/resumes';
import styles from './ApplyPanel.module.scss';

const COVER_LETTER_MAX = 3000;
const NEW_FILE = 'new';
const dateFormat = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

/** The form inside the sheet. Mounted only while open, so resumes load on demand. */
function ApplyForm({ job, onApplied, onCancel }) {
  const toast = useToast();
  const { data, error: loadError, reload } = useFetch((signal) => fetchResumes({ signal }), 'my-resumes');
  const resumes = data?.data ?? null;
  const [choice, setChoice] = useState(null); // resume id, NEW_FILE, or null = the default
  const [file, setFile] = useState(null);
  const [coverLetter, setCoverLetter] = useState('');
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState(null);

  const fallback = resumes?.find((resume) => resume.is_default)?.id ?? resumes?.[0]?.id ?? NEW_FILE;
  const selected = choice ?? fallback;
  const atLimit = resumes && data.meta.max <= resumes.length;

  async function submit(event) {
    event.preventDefault();
    if (selected === NEW_FILE && !file) {
      setError({ message: 'Choose a resume file to send.', field: 'file' });
      return;
    }
    setIsBusy(true);
    setError(null);
    try {
      const application = await applyToJob(job.id, {
        resumeId: selected === NEW_FILE ? undefined : selected,
        file: selected === NEW_FILE ? file : undefined,
        coverLetter: coverLetter.trim(),
      });
      toast.success(`Application sent to ${job.company.name}.`);
      onApplied(application);
    } catch (err) {
      const field = ['file', 'resume_id', 'cover_letter'].find((name) => err.fieldError?.(name));
      setError({ message: field ? err.fieldError(field) : err.message, field, duplicate: err.status === 409 });
      setIsBusy(false);
    }
  }

  // Applied already (e.g. in another tab): nothing more to send here.
  if (error?.duplicate) {
    return (
      <Alert tone="info" title="You’ve already applied to this job">
        <Link to="/seeker/applications">See your applications</Link>
      </Alert>
    );
  }

  if (loadError) {
    return (
      <Alert tone="danger" title="We couldn’t load your resumes">
        {loadError.message} <RetryButton onRetry={reload} />
      </Alert>
    );
  }
  if (!resumes) return <p className={styles.muted}>Loading your resumes…</p>;

  return (
    <form id="apply-form" className={styles.form} onSubmit={submit} noValidate>
      <fieldset className={styles.choices}>
        <legend>Resume</legend>
        {resumes.map((resume) => (
          <label key={resume.id} className={styles.choice}>
            <input type="radio" name="resume" checked={selected === resume.id} onChange={() => setChoice(resume.id)} />
            <span>
              <strong>{resume.label}</strong>
              <span className={styles.muted}>
                {resume.format}
                {resume.is_default && ' · Default'}
              </span>
            </span>
          </label>
        ))}
        {!atLimit && (
          <label className={styles.choice}>
            <input type="radio" name="resume" checked={selected === NEW_FILE} onChange={() => setChoice(NEW_FILE)} />
            <span>
              <strong>{resumes.length ? 'Upload a different resume' : 'Upload your resume'}</strong>
              <span className={styles.muted}>It will also be saved to your resumes</span>
            </span>
          </label>
        )}
      </fieldset>

      {selected === NEW_FILE && (
        <FileDropzone
          label="Resume file"
          accept={RESUME_ACCEPT}
          maxBytes={RESUME_MAX_BYTES}
          hint={file ? `Selected: ${file.name}` : RESUME_HINT}
          onFile={setFile}
          showPreview={false}
          isBusy={isBusy}
          error={error?.field === 'file' ? error.message : null}
        />
      )}

      <TextareaField
        label="Cover letter (optional)"
        hint="A few lines on why you fit this role."
        value={coverLetter}
        maxLength={COVER_LETTER_MAX}
        rows={6}
        onChange={(event) => setCoverLetter(event.target.value)}
        error={error?.field === 'cover_letter' ? error.message : null}
      />

      {error && error.field !== 'file' && error.field !== 'cover_letter' && <Alert tone="danger">{error.message}</Alert>}

      <div className={styles.actions}>
        <Button variant="ghost" onClick={onCancel} disabled={isBusy}>
          Cancel
        </Button>
        <Button type="submit" isLoading={isBusy}>
          Send application
        </Button>
      </div>
    </form>
  );
}

/**
 * Apply area on the job page. What it shows depends on who is looking:
 * visitors are asked to sign in, employers see nothing to do, job seekers
 * apply (or see where their application stands). `compact` is the phone's
 * bottom bar: the one action, without the notes.
 *
 * @param {{ job: object, viewerApplication: object|null, compact?: boolean }} props
 */
export function ApplyPanel({ job, viewerApplication, compact = false }) {
  const { status, user } = useAuth();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [applied, setApplied] = useState(null);
  const application = applied ?? viewerApplication;

  if (!job.is_open && !application) {
    if (compact) return <p className={styles.barNote}>This job is no longer accepting applications.</p>;
    return <Alert tone="warning">This job is no longer accepting applications.</Alert>;
  }

  if (application) {
    if (compact) {
      // Where it stands, and the way to it, in one tap.
      return (
        <div className={styles.barApplied}>
          <ApplicationStatusBadge status={application.status} label={application.status_label} />
          <Button to={`/seeker/applications/${application.id}`} variant="secondary" size="sm">
            View your application
          </Button>
        </div>
      );
    }
    return (
      <div className={styles.panel}>
        <div className={styles.appliedRow}>
          <ApplicationStatusBadge status={application.status} label={application.status_label} />
          <span className={styles.muted}>Applied {dateFormat.format(new Date(application.applied_at))}</span>
        </div>
        <Button to={`/seeker/applications/${application.id}`} variant="secondary" block>
          View your application
        </Button>
      </div>
    );
  }

  if (status !== 'authenticated') {
    // Back to exactly here after signing in: the search and the open job included.
    const next = encodeURIComponent(location.pathname + location.search);
    if (compact) {
      return (
        <Button to={`/login?next=${next}`} block isLoading={status === 'loading'}>
          Sign in to apply
        </Button>
      );
    }
    return (
      <div className={styles.panel}>
        <Button to={`/login?next=${next}`} block isLoading={status === 'loading'}>
          Sign in to apply
        </Button>
        <p className={styles.note}>
          New here? <Link to={`/register?next=${next}`}>Create a free account</Link>
        </p>
      </div>
    );
  }

  if (user.role !== ROLES.SEEKER) {
    return <p className={compact ? styles.barNote : styles.note}>Applications are open to job seeker accounts.</p>;
  }

  if (!user.email_verified) {
    if (compact) return <p className={styles.barNote}>Confirm your email to apply. We sent a link to {user.email}.</p>;
    return (
      <p className={styles.note}>
        Confirm your email to apply. We sent a link to {user.email}; the banner at the top of the page can send it again.
      </p>
    );
  }

  return (
    <div className={styles.panel}>
      <Button block onClick={() => setOpen(true)}>
        Apply in 1 minute
      </Button>
      {!compact && <p className={styles.note}>Your saved resume is ready to send.</p>}

      <Sheet open={open} title={`Apply to ${job.company.name}`} onClose={() => setOpen(false)}>
        {open && (
          <>
            <p className={styles.sheetJob}>{job.title}</p>
            <ApplyForm
              job={job}
              onCancel={() => setOpen(false)}
              onApplied={(result) => {
                setApplied({ id: result.id, status: result.status, status_label: result.status_label, applied_at: result.applied_at });
                setOpen(false);
              }}
            />
          </>
        )}
      </Sheet>
    </div>
  );
}
