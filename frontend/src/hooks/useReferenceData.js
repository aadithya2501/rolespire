import { useEffect, useState } from 'react';
import { fetchReferenceData } from '@/api/reference';

/** Module-level cache: reference data rarely changes, fetch it once per visit. */
let cached = null;
let inflight = null;

export function clearReferenceDataCache() {
  cached = null;
  inflight = null;
}

/**
 * Dropdown options shared by all forms (industries, currencies, countries,
 * enums…), fetched once and shared between components.
 *
 * @returns {{ data: object|null, error: Error|null, isLoading: boolean }}
 */
export function useReferenceData() {
  const [state, setState] = useState(() => ({ data: cached, error: null }));

  useEffect(() => {
    if (cached) return undefined;

    let active = true;
    inflight ??= fetchReferenceData().then((data) => {
      cached = data;
      return data;
    });

    inflight.then(
      (data) => active && setState({ data, error: null }),
      (error) => {
        inflight = null;
        if (active) setState({ data: null, error });
      },
    );

    return () => {
      active = false;
    };
  }, []);

  return { ...state, isLoading: !state.data && !state.error };
}
