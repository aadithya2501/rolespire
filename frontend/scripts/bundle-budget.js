// The spec's budget (§9): the JavaScript a first visit downloads — the entry script plus the
// chunks the page preloads with it — no larger than before the redesign. Run after `npm run build`.
//
// The bar is the pre-redesign build (main at 367cedb) measured by this same script: 126.0 kB
// (gzip level 9; servers at level 5–6 send within about 1% of it; 1 kB = 1000 bytes). Vite's own report said 127.56 kB for that
// build: its built-in compressor packs a little less tightly, so its figures read ~1.2% higher.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import process from 'node:process';
import { gzipSync } from 'node:zlib';

const BUDGET = 126.0;
// Optional argument: another build folder (e.g. an older build, to compare).
const dir = resolve(process.argv[2] ?? resolve(import.meta.dirname, '../../backend/public/spa'));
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
