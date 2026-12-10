import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import process from 'node:process';

/**
 * Source of a component stylesheet, for style-contract tests. CSS modules are
 * not compiled under Vitest (every class name resolves), so tests that need
 * to know a style exists read the SCSS directly.
 * @param {string} path relative to src/components, e.g. 'Button/Button.module.scss'
 */
export function readStyles(path) {
  return readFileSync(resolve(process.cwd(), 'src/components', path), 'utf8');
}
