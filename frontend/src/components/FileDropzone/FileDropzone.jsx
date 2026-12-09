import { useId, useRef, useState } from 'react';
import { Icon } from '../Icon/Icon';
import styles from './FileDropzone.module.scss';

const formatBytes = (bytes) => (bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(0)} MB` : `${Math.round(bytes / 1024)} KB`);

/**
 * Drag-and-drop (or click/keyboard) file picker with client-side type and size
 * checks. The server validates again; this only gives instant feedback.
 *
 * @param {{ accept: string[], maxBytes: number, onFile: (file: File) => void,
 *           previewUrl?: string|null, onRemove?: () => void, isBusy?: boolean }} props
 */
export function FileDropzone({
  label,
  accept,
  maxBytes,
  onFile,
  previewUrl,
  onRemove,
  isBusy = false,
  hint,
  error,
  disabled = false,
  showPreview = true,
}) {
  const id = useId();
  const inputRef = useRef(null);
  const [isDragging, setIsDragging] = useState(false);
  const [localError, setLocalError] = useState(null);
  const shownError = localError ?? error;

  function handleFiles(files) {
    const file = files?.[0];
    if (!file) return;

    // Match by MIME type, or by extension (".docx") when the browser reports none.
    const extension = `.${file.name.split('.').pop()?.toLowerCase()}`;
    if (!accept.includes(file.type) && !accept.includes(extension)) {
      setLocalError('That file type is not supported.');
      return;
    }
    if (file.size > maxBytes) {
      setLocalError(`The file must be smaller than ${formatBytes(maxBytes)}.`);
      return;
    }

    setLocalError(null);
    onFile(file);
  }

  return (
    <div className={styles.field}>
      <span className={styles.label} id={`${id}-label`}>
        {label}
      </span>

      <div className={styles.row}>
        {showPreview && (
          <div className={styles.preview} aria-hidden={!previewUrl}>
            {previewUrl ? <img src={previewUrl} alt="Current logo" /> : <Icon name="image" size={28} />}
          </div>
        )}

        <label
          htmlFor={id}
          className={styles.zone}
          data-dragging={isDragging || undefined}
          data-disabled={disabled || isBusy || undefined}
          onDragOver={(event) => {
            event.preventDefault();
            if (!disabled) setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(event) => {
            event.preventDefault();
            setIsDragging(false);
            if (!disabled && !isBusy) handleFiles(event.dataTransfer.files);
          }}
        >
          <input
            ref={inputRef}
            id={id}
            type="file"
            className="visually-hidden"
            accept={accept.join(',')}
            disabled={disabled || isBusy}
            aria-labelledby={`${id}-label`}
            aria-describedby={`${id}-help`}
            onChange={(event) => {
              handleFiles(event.target.files);
              event.target.value = ''; // allow re-selecting the same file
            }}
          />
          <Icon name="upload" size={20} />
          <span className={styles.prompt}>
            {isBusy ? 'Uploading…' : (
              <>
                <strong>Click to upload</strong> or drag and drop
              </>
            )}
          </span>
          <span id={`${id}-help`} className={styles.help}>
            {hint ?? `PNG, JPG or WebP, up to ${formatBytes(maxBytes)}`}
          </span>
        </label>
      </div>

      {previewUrl && onRemove && (
        <button type="button" className={styles.removeButton} onClick={onRemove} disabled={isBusy}>
          <Icon name="trash" size={14} /> Remove logo
        </button>
      )}

      {shownError && (
        <p className={styles.error} role="alert">
          {shownError}
        </p>
      )}
    </div>
  );
}
