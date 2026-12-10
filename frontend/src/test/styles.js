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

/**
 * The body of one top-level rule, e.g. styleBlock('Button/Button.module.scss', '.danger').
 * Returns '' when the rule is missing, so assertions on it fail.
 */
export function styleBlock(path, selector) {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`^${escaped}\\s*\\{([\\s\\S]*?)^\\}`, 'm').exec(readStyles(path))?.[1] ?? '';
}
