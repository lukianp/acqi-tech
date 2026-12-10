/**
 * Copies the built ACQI browser replica into the gated preview folder.
 *
 * api/preview/static is the only place the bundle may live: it is inside the
 * Function folder, so it is deployed with the API and can never be served as a
 * public static asset. Nothing is copied into dist/.
 *
 * Source maps are skipped. The build emits none in production, and a map in a
 * gated bundle would ship readable source to anyone who holds the password.
 *
 * Usage: node scripts/copy-preview-bundle.mjs [source root]
 */

import { cp, mkdir, readdir, rm, stat } from 'node:fs/promises';
import { join, extname } from 'node:path';
import { inspectBundle, describe } from './inspect-preview-bundle.mjs';

const ROOT = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const SOURCE = process.argv[2] || 'D:/Scripts/acqi-web-replica/guiv2/dist-web';
const DESTINATION = join(ROOT, 'api', 'preview', 'static');

const source = await inspectBundle(SOURCE);
if (source.problems.length) {
  console.error('Refusing to copy a bundle that cannot be served:');
  for (const problem of source.problems) console.error('  ' + problem);
  process.exit(1);
}

await rm(DESTINATION, { recursive: true, force: true });
await mkdir(DESTINATION, { recursive: true });

let copied = 0;
let skipped = 0;

async function copyTree(from, to) {
  const entries = await readdir(from, { withFileTypes: true });
  for (const entry of entries) {
    const fromPath = join(from, entry.name);
    const toPath = join(to, entry.name);
    if (entry.isDirectory()) {
      await mkdir(toPath, { recursive: true });
      await copyTree(fromPath, toPath);
      continue;
    }
    if (extname(entry.name).toLowerCase() === '.map') {
      skipped += 1;
      continue;
    }
    await cp(fromPath, toPath);
    copied += 1;
  }
}

await copyTree(SOURCE, DESTINATION);

const destination = await inspectBundle(DESTINATION);
const info = await stat(join(DESTINATION, 'index.html'));

console.log('Copied ' + copied + ' files into api/preview/static (' + skipped + ' source maps skipped).');
console.log('Destination: ' + describe(destination));
console.log('index.html: ' + info.size + ' bytes');
if (destination.problems.length) {
  for (const problem of destination.problems) console.error('  problem: ' + problem);
  process.exit(1);
}
