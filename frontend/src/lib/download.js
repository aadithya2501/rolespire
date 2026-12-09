import { ApiError } from '@/api/client';

const FALLBACK = 'We couldn’t download that file. Please try again.';

function filenameFrom(disposition, fallback) {
  const match = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(disposition ?? '');
  return match ? decodeURIComponent(match[1]) : fallback;
}

/**
 * Downloads a protected file with the session cookie. Unlike a plain link,
 * a missing file or lost permission becomes an error the page can show,
 * instead of a raw JSON page.
 *
 * @throws {ApiError}
 */
export async function downloadFile(url, fallbackName = 'download') {
  let response;
  try {
    response = await fetch(url, { credentials: 'include', headers: { Accept: 'application/pdf, application/octet-stream, application/json' } });
  } catch {
    throw new ApiError(0, 'Unable to reach the server. Please check your connection.');
  }

  if (!response.ok) {
    let message = FALLBACK;
    try {
      message = (await response.json()).message || FALLBACK;
    } catch {
      // Not JSON: keep the generic message.
    }
    if (response.status === 404) message = 'This file is no longer available.';
    throw new ApiError(response.status, message);
  }

  const blob = await response.blob();
  const href = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = href;
  link.download = filenameFrom(response.headers.get('Content-Disposition'), fallbackName);
  document.body.append(link);
  link.click();
  link.remove();
  // Give the browser a moment to start the download before releasing it.
  setTimeout(() => URL.revokeObjectURL(href), 10_000);
}
