import { vi } from 'vitest';

export const PHONE = 375;
export const DESKTOP = 1280;

/**
 * Makes matchMedia answer width queries as if the window were `width` px wide
 * (16px rem). Other queries (colour scheme, motion) don't match. Undone after
 * each test by vi.unstubAllGlobals() in setup.js. Tests default to a phone.
 */
export function setViewport(width) {
  vi.stubGlobal('matchMedia', (query) => {
    const min = /\(min-width:\s*([\d.]+)(rem|px)\)/.exec(query);
    const matches = min ? width >= Number(min[1]) * (min[2] === 'rem' ? 16 : 1) : false;
    return { matches, media: query, addEventListener() {}, removeEventListener() {} };
  });
}
