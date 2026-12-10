import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { fetchSavedJobIds, saveJob, unsaveJob } from '@/api/seeker';
import { useToast } from '@/components';
import { useAuth } from '@/features/auth/AuthProvider';
import { ROLES } from '@/features/auth/roles';

const SavedJobsContext = createContext(null);

/**
 * Which jobs the signed-in job seeker has saved, loaded once (ids only) and
 * shared by every save button. Public job responses stay the same for
 * everyone (and cacheable); the bookmark state is layered on here.
 *
 * - Clicks made before the list arrives are kept when it does.
 * - While a job's request is in flight, more clicks on it are ignored, so a
 *   double click can't send a save and an unsave that race each other.
 */
export function SavedJobsProvider({ children }) {
  const { user } = useAuth();
  const toast = useToast();
  const seekerId = user?.role === ROLES.SEEKER ? user.id : null;
  // loaded: the list arrived for `owner` (until then the count is unknown).
  const [state, setState] = useState({ owner: null, ids: new Set(), loaded: false });
  const changedWhileLoading = useRef(new Map()); // jobId → saved, for this account
  const pending = useRef(new Set());

  useEffect(() => {
    if (seekerId === null) return undefined;
    changedWhileLoading.current = new Map();
    pending.current = new Set();
    const controller = new AbortController();
    fetchSavedJobIds({ signal: controller.signal }).then(
      (ids) => {
        const next = new Set(ids);
        for (const [jobId, saved] of changedWhileLoading.current) {
          if (saved) next.add(jobId);
          else next.delete(jobId);
        }
        changedWhileLoading.current = null; // loaded: later changes apply directly
        setState({ owner: seekerId, ids: next, loaded: true });
      },
      () => {}, // Bookmarks are a nicety: if they can't load, buttons start unsaved.
    );
    return () => controller.abort();
  }, [seekerId]);

  // Ignore state that belongs to a previous account.
  const ids = useMemo(() => (state.owner === seekerId ? state.ids : new Set()), [state, seekerId]);

  const setSaved = useCallback(
    (jobId, saved) => {
      changedWhileLoading.current?.set(jobId, saved);
      setState((current) => {
        const next = new Set(current.owner === seekerId ? current.ids : []);
        if (saved) next.add(jobId);
        else next.delete(jobId);
        return { owner: seekerId, ids: next, loaded: current.owner === seekerId && current.loaded };
      });
    },
    [seekerId],
  );

  /** Shows the change at once and undoes it if the request fails. Resolves to whether it took effect. */
  const change = useCallback(
    async (jobId, willSave, wasSaved) => {
      if (pending.current.has(jobId)) return false;
      pending.current.add(jobId);
      setSaved(jobId, willSave);
      try {
        await (willSave ? saveJob(jobId) : unsaveJob(jobId));
        return true;
      } catch (error) {
        setSaved(jobId, wasSaved); // back to how it was
        toast.error(error.message);
        return false;
      } finally {
        pending.current.delete(jobId);
      }
    },
    [setSaved, toast],
  );

  const toggle = useCallback((jobId) => change(jobId, !ids.has(jobId), ids.has(jobId)), [change, ids]);
  const unsave = useCallback((jobId) => change(jobId, false, ids.has(jobId)), [change, ids]);

  const value = useMemo(
    () => ({
      enabled: seekerId !== null,
      isSaved: (id) => ids.has(id),
      // How many are saved, or null while unknown (not loaded yet, or it failed).
      count: state.owner === seekerId && state.loaded ? ids.size : null,
      toggle,
      unsave,
    }),
    [seekerId, ids, state, toggle, unsave],
  );

  return <SavedJobsContext.Provider value={value}>{children}</SavedJobsContext.Provider>;
}

/** @returns {{ enabled: boolean, isSaved: (jobId: number) => boolean, toggle: (jobId: number) => Promise<boolean>, unsave: (jobId: number) => Promise<boolean> }} */
export function useSavedJobs() {
  const context = useContext(SavedJobsContext);
  if (!context) throw new Error('useSavedJobs must be used inside <SavedJobsProvider>.');
  return context;
}
