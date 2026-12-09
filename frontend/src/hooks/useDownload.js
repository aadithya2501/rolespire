import { useCallback, useState } from 'react';
import { useToast } from '@/components';
import { downloadFile } from '@/lib/download';

/** `download(url, name)` with a toast on failure and a busy flag for the button. */
export function useDownload() {
  const toast = useToast();
  const [isDownloading, setIsDownloading] = useState(false);

  const download = useCallback(
    async (url, name) => {
      setIsDownloading(true);
      try {
        await downloadFile(url, name);
      } catch (error) {
        toast.error(error.message);
      } finally {
        setIsDownloading(false);
      }
    },
    [toast],
  );

  return { download, isDownloading };
}
