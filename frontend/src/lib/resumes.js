/** Resume upload rules shared by the apply form and the resumes page (the server checks again). */
export const RESUME_ACCEPT = [
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.pdf',
  '.docx',
];

export const RESUME_MAX_BYTES = 5 * 1024 * 1024;

export const RESUME_HINT = 'PDF or Word (.docx), up to 5 MB';

export function formatFileSize(bytes) {
  if (bytes >= 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}
