import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import process from 'node:process';
import { describe, expect, it } from 'vitest';
import { contrastRatio, flatten, parseThemeTokens } from '@/lib/contrast';

/**
 * Every colour pair the design uses must meet WCAG 2.2 AA, in both themes.
 * Text needs 4.5:1; control edges and focus rings need 3:1. Translucent
 * tokens (dark-mode tints) are measured as they appear over a surface.
 */
// Tests run from the frontend folder (jsdom has no file: module URLs).
const scss = readFileSync(resolve(process.cwd(), 'src/styles/abstracts/_themes.scss'), 'utf8');
const themes = parseThemeTokens(scss);

// [foreground token, background token, minimum ratio, background drawn over]
const PAIRS = [
  ['text', 'bg', 4.5],
  ['text', 'surface', 4.5],
  ['text-muted', 'surface', 4.5],
  ['text-muted', 'bg', 4.5],
  ['text-muted', 'surface-muted', 4.5],
  ['text-subtle', 'surface', 4.5],
  ['text-subtle', 'bg', 4.5],
  ['accent', 'surface', 4.5],
  ['accent', 'bg', 4.5],
  ['on-accent', 'accent', 4.5],
  ['accent', 'accent-soft', 4.5, 'surface'],
  ['on-signature', 'signature', 4.5],
  ['signature-text', 'signature-soft', 4.5, 'surface'],
  ['success', 'surface', 4.5],
  ['warning', 'warning-soft', 4.5, 'surface'],
  ['danger', 'danger-soft', 4.5, 'surface'],
  ['border-strong', 'surface', 3],
  ['border-strong', 'bg', 3],
  ['border-strong', 'surface-muted', 3],
  ['focus', 'bg', 3],
  ['focus', 'surface', 3],
  // Pairs components use (Phase 1 review): danger buttons, Hired/Offered badges, accent chips on the page.
  ['on-danger', 'danger', 4.5],
  ['success', 'success-soft', 4.5, 'surface'],
  ['accent', 'accent-soft', 4.5, 'bg'],
  // The sign-in panel's text.
  ['on-panel', 'panel', 4.5],
];

it('refuses to measure a see-through colour without knowing what is behind it', () => {
  expect(() => contrastRatio('rgb(0 0 0 / 50%)', '#ffffff')).toThrow(/translucent/);
  expect(() => contrastRatio('#000000', 'rgb(255 255 255 / 14%)')).toThrow(/translucent/);
});

describe.each(['light', 'dark'])('%s theme contrast (WCAG 2.2 AA)', (theme) => {
  const token = (name) => themes[theme][`--color-${name}`];

  it.each(PAIRS)('%s on %s ≥ %s:1', (fg, bg, minimum, over) => {
    expect(token(fg), `--color-${fg} is defined`).toBeTruthy();
    expect(token(bg), `--color-${bg} is defined`).toBeTruthy();
    const background = over ? flatten(token(bg), token(over)) : token(bg);
    expect(contrastRatio(token(fg), background)).toBeGreaterThanOrEqual(minimum);
  });
});

describe('the Pay-first palette', () => {
  it('uses the approved colours', () => {
    expect(themes.light['--color-accent'].toLowerCase()).toBe('#0b6b6f');
    expect(themes.light['--color-signature'].toLowerCase()).toBe('#f5b301');
    expect(themes.light['--color-bg'].toLowerCase()).toBe('#faf9f6');
    expect(themes.dark['--color-accent'].toLowerCase()).toBe('#5cc3c3');
  });

  it('measures contrast the WCAG way', () => {
    expect(contrastRatio('#FFFFFF', '#0B6B6F')).toBeCloseTo(6.28, 1);
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 1);
  });

  it('flattens a translucent colour over a surface', () => {
    expect(flatten('rgb(255 255 255 / 50%)', '#000000').toLowerCase()).toBe('#808080');
    expect(flatten('#123456', '#ffffff').toLowerCase()).toBe('#123456');
  });
});
