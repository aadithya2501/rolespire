import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import process from 'node:process';
import { describe, expect, it } from 'vitest';

// The page shell (index.html) shows a preloader until the app's JavaScript
// has loaded; React replaces it when it first draws into #root.
const html = readFileSync(resolve(process.cwd(), 'index.html'), 'utf8');

describe('first-load preloader', () => {
  it('sits inside #root, so the app replaces it when it starts', () => {
    const root = /<div id="root">([\s\S]*?)<\/div>\s*<script/.exec(html)?.[1] ?? '';
    expect(root).toMatch(/class="boot"/);
    expect(root).toMatch(/role="status"/);
    expect(root).toMatch(/Loading Rolespire/);
  });

  it('has its own inline style: light, dark, saved theme and reduced motion', () => {
    const style = /<style>([\s\S]*?)<\/style>/.exec(html)?.[1] ?? '';
    expect(style).toMatch(/\.boot\s*\{/);
    expect(style).toMatch(/prefers-color-scheme:\s*dark/);
    expect(style).toMatch(/\[data-theme=['"]?dark['"]?\]/);
    expect(style).toMatch(/prefers-reduced-motion/);
  });
});
