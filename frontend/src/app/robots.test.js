import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { cwd } from 'node:process';
import { describe, expect, it } from 'vitest';

// Vitest runs from the frontend root.
const robots = readFileSync(resolve(cwd(), 'public/robots.txt'), 'utf8');
const rules = robots
  .split('\n')
  .map((line) => line.trim())
  .filter((line) => line.startsWith('Disallow:'))
  .map((line) => line.slice('Disallow:'.length).trim());

/** RFC 9309 matching: prefix match, `$` anchors the end. */
const blocked = (path) =>
  rules.some((rule) => (rule.endsWith('$') ? path === rule.slice(0, -1) : path.startsWith(rule)));

describe('robots.txt', () => {
  it.each(['/employer', '/employer/jobs', '/seeker', '/login', '/register', '/reset-password'])(
    'keeps private page %s out of search',
    (path) => expect(blocked(path)).toBe(true),
  );

  it.each(['/', '/jobs', '/jobs?q=react', '/employers'])('lets public page %s be indexed', (path) => {
    expect(blocked(path)).toBe(false);
  });
});
