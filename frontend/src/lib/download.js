import { ApiError, notifyUnauthenticated } from '@/api/client';

const FALLBACK = 'We couldn’t download that file. Please try again.';

const decode = (value) => {
  try {
    return decodeURIComponent(value);
  } catch {
    return value; // e.g. a plain "50%.pdf"
  }
};

/**
 * The file name from a Content-Disposition header: the UTF-8 `filename*`
 * (RFC 5987) when present, else the plain `filename`, else the fallback.
 */
export function filenameFrom(disposition, fallback) {
  const header = disposition ?? '';
  const extended = /filename\*\s*=\s*(?:utf-8|UTF-8)''([^;]+)/.exec(header);
  if (extended) return decode(extended[1].trim());
  const plain = /filename\s*=\s*"?([^";]+)"?/i.exec(header);
  return plain ? plain[1].trim() : fallback;
}

/**
 * Downloads a protected file with the session cookie. Unlike a plain link,
 * a missing file or lost permission becomes an error the page can show,
 * instead of a raw JSON page; an expired session signs the app out as any
 * other request would.
 *
 * @throws {ApiError}
 */
export async function downloadFile(url, fallbackName = 'download') {
  let response;
  try {
    response = await fetch(url, {
      credentials: 'include',
      headers: { Accept: 'application/pdf, application/octet-stream, application/json', 'X-Requested-With': 'XMLHttpRequest' },
    });
  } catch {
    throw new ApiError(0, 'Unable to reach the server. Please check your connection.');
  }

  if (!response.ok) {
    let message = null;
    try {
      message = (await response.json()).message || null;
    } catch {
      // Not JSON: use a message for the status below.
    }
    if (response.status === 404) message = 'This file is no longer available.';
    if (response.status === 403) message ??= 'You do not have permission to download this file.';
    const error = new ApiError(response.status, message ?? FALLBACK);
    if (response.status === 401) notifyUnauthenticated(error);
    throw error;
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
