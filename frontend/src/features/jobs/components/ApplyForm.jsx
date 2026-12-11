import { useState } from 'react';
import { Link } from 'react-router';
import { applyToJob, fetchResumes } from '@/api/seeker';
import { Alert, Button, FileDropzone, RetryButton, TextareaField, useToast } from '@/components';
import { useFetch } from '@/hooks/useFetch';
import { RESUME_ACCEPT, RESUME_HINT, RESUME_MAX_BYTES } from '@/lib/resumes';
import styles from './ApplyPanel.module.scss';

const COVER_LETTER_MAX = 3000;
const NEW_FILE = 'new';

/**
 * The form inside the apply sheet. Its own chunk (with the file drop zone), loaded when
 * someone is about to apply; mounted only while open, so resumes load on demand.
 */
export function ApplyForm({ job, onApplied, onCancel }) {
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
      setError({
        message: field ? err.fieldError(field) : err.message,
        field,
        duplicate: err.status === 409,
      });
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

      {error && error.field !== 'file' && error.field !== 'cover_letter' && (
        <Alert tone="danger">{error.message}</Alert>
      )}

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
