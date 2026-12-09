import { useState } from 'react';
import { deleteResume, fetchResumes, resumeDownloadUrl, updateResume, uploadResume } from '@/api/seeker';
import { Alert, Badge, Button, ConfirmDialog, DropdownMenu, FileDropzone, Icon, Skeleton, TextField, useToast } from '@/components';
import { useDownload } from '@/hooks/useDownload';
import { useFetch } from '@/hooks/useFetch';
import { usePageTitle } from '@/hooks/usePageTitle';
import { formatRelativeTime } from '@/lib/format';
import { formatFileSize, RESUME_ACCEPT, RESUME_HINT, RESUME_MAX_BYTES } from '@/lib/resumes';
import styles from '../Seeker.module.scss';

function RenameForm({ resume, onSaved, onCancel }) {
  const [label, setLabel] = useState(resume.label);
  const [error, setError] = useState(null);
  const [isBusy, setIsBusy] = useState(false);

  async function save(event) {
    event.preventDefault();
    setIsBusy(true);
    try {
      onSaved(await updateResume(resume.id, { label: label.trim() }));
    } catch (err) {
      setError(err.fieldError?.('label') ?? err.message);
      setIsBusy(false);
    }
  }

  return (
    <form className={styles.rename} onSubmit={save}>
      <TextField label="Name" hideLabel value={label} maxLength={80} onChange={(event) => setLabel(event.target.value)} error={error} autoFocus />
      <Button type="submit" size="sm" isLoading={isBusy}>
        Save
      </Button>
      <Button size="sm" variant="ghost" onClick={onCancel} disabled={isBusy}>
        Cancel
      </Button>
    </form>
  );
}

export function ResumesPage() {
  usePageTitle('Resumes');
  const toast = useToast();
  const { download } = useDownload();
  const { data, error, reload } = useFetch((signal) => fetchResumes({ signal }), 'my-resumes');
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState(null);
  const [renaming, setRenaming] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [isBusy, setIsBusy] = useState(false);

  const resumes = data?.data ?? [];
  const max = data?.meta.max ?? 5;

  async function upload(file) {
    setIsUploading(true);
    setUploadError(null);
    try {
      await uploadResume(file);
      toast.success('Resume uploaded.');
      reload();
    } catch (err) {
      setUploadError(err.fieldError?.('file') ?? err.message);
    } finally {
      setIsUploading(false);
    }
  }

  /** Runs an action with a toast; resolves to whether it succeeded. */
  async function run(action, message) {
    setIsBusy(true);
    try {
      await action();
      if (message) toast.success(message);
      reload();
      return true;
    } catch (err) {
      toast.error(err.message);
      return false;
    } finally {
      setIsBusy(false);
    }
  }

  if (error) {
    return (
      <Alert tone="danger" title="We couldn’t load your resumes">
        {error.message}{' '}
        <button type="button" className={styles.retry} onClick={reload}>
          Try again
        </button>
      </Alert>
    );
  }

  return (
    <section className={styles.page}>
      <header className={styles.pageHeader}>
        <div>
          <h1>Resumes</h1>
          <p className={styles.muted}>
            Keep up to {max} versions. The default one is preselected when you apply. Employers get a copy of the
            resume you send, so changing these later doesn’t change past applications.
          </p>
        </div>
      </header>

      {!data ? (
        <Skeleton height="10rem" radius="12px" />
      ) : (
        <>
          {resumes.length > 0 && (
            <ul className={styles.list} role="list" aria-busy={isBusy || undefined}>
              {resumes.map((resume) => (
                <li key={resume.id} className={styles.row}>
                  <span className={styles.fileIcon} aria-hidden="true">
                    <Icon name="file" size={20} />
                  </span>
                  <div className={styles.main}>
                    {renaming === resume.id ? (
                      <RenameForm
                        resume={resume}
                        onCancel={() => setRenaming(null)}
                        onSaved={() => {
                          setRenaming(null);
                          reload();
                        }}
                      />
                    ) : (
                      <>
                        <p className={styles.title}>
                          {resume.label} {resume.is_default && <Badge tone="accent">Default</Badge>}
                        </p>
                        <p className={styles.meta}>
                          {resume.original_name} · {resume.format} · {formatFileSize(resume.size_bytes)} · Added{' '}
                          {formatRelativeTime(resume.created_at)}
                        </p>
                      </>
                    )}
                  </div>
                  <DropdownMenu
                    label={`Actions for ${resume.label}`}
                    trigger={<Icon name="more" size={20} />}
                    items={[
                      { label: 'Download', icon: 'download', onSelect: () => download(resumeDownloadUrl(resume.id), resume.original_name) },
                      { label: 'Rename', icon: 'edit', onSelect: () => setRenaming(resume.id) },
                      ...(resume.is_default
                        ? []
                        : [{ label: 'Make default', icon: 'check', onSelect: () => run(() => updateResume(resume.id, { is_default: true }), 'Default resume changed.') }]),
                      { label: 'Delete', icon: 'trash', tone: 'danger', onSelect: () => setDeleting(resume) },
                    ]}
                  />
                </li>
              ))}
            </ul>
          )}

          {resumes.length < max ? (
            <FileDropzone
              label={resumes.length ? 'Add another resume' : 'Upload your first resume'}
              accept={RESUME_ACCEPT}
              maxBytes={RESUME_MAX_BYTES}
              hint={RESUME_HINT}
              onFile={upload}
              isBusy={isUploading}
              error={uploadError}
              showPreview={false}
            />
          ) : (
            <p className={styles.muted}>You have {max} resumes, the most you can keep. Delete one to add another.</p>
          )}
        </>
      )}

      <ConfirmDialog
        open={deleting !== null}
        title={`Delete “${deleting?.label}”?`}
        confirmLabel="Delete resume"
        tone="danger"
        isBusy={isBusy}
        onConfirm={() => run(() => deleteResume(deleting.id), 'Resume deleted.').then((ok) => ok && setDeleting(null))}
        onCancel={() => setDeleting(null)}
      >
        Applications you already sent keep their own copy.
      </ConfirmDialog>
    </section>
  );
}
