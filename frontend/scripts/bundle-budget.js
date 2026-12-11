// The spec's budget (§9): the JavaScript a first visit downloads — the entry script plus the
// chunks the page preloads with it — stays at or under 127 kB gzipped. Run after `npm run build`.
// kB as Vite reports it (1000 bytes), the unit the budget was set in.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import process from 'node:process';
import { gzipSync } from 'node:zlib';

const BUDGET = 127;
const dir = resolve(import.meta.dirname, '../../backend/public/spa');
const html = readFileSync(resolve(dir, 'index.html'), 'utf8');
const files = [
  ...html.matchAll(/<(?:script[^>]*\ssrc|link[^>]*rel="modulepreload"[^>]*\shref)="\/spa\/([^"]+\.js)"/g),
].map((m) => m[1]);

let total = 0;
for (const file of files) {
  const size = gzipSync(readFileSync(resolve(dir, file)), { level: 9 }).length / 1000;
  total += size;
  console.log(`${size.toFixed(1).padStart(7)} kB  ${file}`);
}
console.log(`${total.toFixed(1).padStart(7)} kB  first-load JavaScript (budget ${BUDGET} kB)`);

if (files.length === 0 || total > BUDGET) {
  console.error(
    files.length === 0 ? 'No scripts found in index.html.' : `Over budget by ${(total - BUDGET).toFixed(1)} kB.`,
  );
  process.exit(1);
}
