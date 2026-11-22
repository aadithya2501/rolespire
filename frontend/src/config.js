/**
 * App-wide constants. The brand name is a working placeholder — change it here.
 */
export const APP_NAME = 'Hireline';

/** Laravel API origin, without trailing slash. */
export const API_ORIGIN = (import.meta.env.VITE_API_URL ?? 'http://localhost:8010').replace(/\/+$/, '');

/** Versioned API base used for every data request. */
export const API_BASE = `${API_ORIGIN}/api/v1`;

/** India-first defaults; jobs may still use any country or currency. */
export const DEFAULT_COUNTRY = 'IN';
export const DEFAULT_CURRENCY = 'INR';
