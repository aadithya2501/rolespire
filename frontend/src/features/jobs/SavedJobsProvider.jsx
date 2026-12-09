import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { fetchSavedJobs, saveJob, unsaveJob } from '@/api/seeker';
import { useToast } from '@/components';
import { useAuth } from '@/features/auth/AuthProvider';
import { ROLES } from '@/features/auth/roles';

const SavedJobsContext = createContext(null);

/**
 * Which jobs the signed-in job seeker has saved, loaded once and shared by
 * every save button. Public job responses stay the same for everyone (and
 * cacheable); the bookmark state is layered on here.
 */
export function SavedJobsProvider({ children }) {
  const { user } = useAuth();
  const toast = useToast();
  const seekerId = user?.role === ROLES.SEEKER ? user.id : null;
  const [state, setState] = useState({ owner: null, ids: new Set() });

  useEffect(() => {
    if (seekerId === null) return undefined;
    const controller = new AbortController();
    fetchSavedJobs({ signal: controller.signal }).then(
      (response) => setState({ owner: seekerId, ids: new Set(response.data.map((item) => item.job.id)) }),
      () => {}, // Bookmarks are a nicety: if they can't load, buttons start unsaved.
    );
    return () => controller.abort();
  }, [seekerId]);

  // Ignore state that belongs to a previous account.
  const ids = useMemo(() => (state.owner === seekerId ? state.ids : new Set()), [state, seekerId]);

  const setSaved = useCallback((jobId, saved) => {
    setState((current) => {
      const next = new Set(current.owner === seekerId ? current.ids : []);
      if (saved) next.add(jobId);
      else next.delete(jobId);
      return { owner: seekerId, ids: next };
    });
  }, [seekerId]);

  /** Saves or unsaves, showing the change at once and undoing it if the request fails. */
  const change = useCallback(
    async (jobId, willSave, wasSaved) => {
      setSaved(jobId, willSave);
      try {
        await (willSave ? saveJob(jobId) : unsaveJob(jobId));
        return true;
      } catch (error) {
        setSaved(jobId, wasSaved); // back to how it was
        toast.error(error.message);
        return false;
      }
    },
    [setSaved, toast],
  );

  const toggle = useCallback((jobId) => change(jobId, !ids.has(jobId), ids.has(jobId)), [change, ids]);
  const unsave = useCallback((jobId) => change(jobId, false, ids.has(jobId)), [change, ids]);

  const value = useMemo(() => ({ enabled: seekerId !== null, isSaved: (id) => ids.has(id), toggle, unsave }), [seekerId, ids, toggle, unsave]);

  return <SavedJobsContext.Provider value={value}>{children}</SavedJobsContext.Provider>;
}

/** @returns {{ enabled: boolean, isSaved: (jobId: number) => boolean, toggle: (jobId: number) => Promise<boolean>, unsave: (jobId: number) => Promise<boolean> }} */
export function useSavedJobs() {
  const context = useContext(SavedJobsContext);
  if (!context) throw new Error('useSavedJobs must be used inside <SavedJobsProvider>.');
  return context;
}
