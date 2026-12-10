/**
 * Pre-build:
 *  1. Run the source content gate (fails the build on any violation).
 *  2. Prove the gated preview bundle in api/preview/static can be served: every
 *     asset reference under /preview/, no source maps, and no file the preview
 *     Function would refuse.
 *
 * The bundle is the real like-for-like ACQI browser replica. It is built
 * outside this repository and copied in by scripts/copy-preview-bundle.mjs, so
 * nothing about it is generated here. It lives inside the Function folder and
 * is never written into dist/, which is what keeps the preview off the public
 * asset tree.
 */

import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import { checkTree } from './content-checks.mjs';
import { inspectBundle, describe } from './inspect-preview-bundle.mjs';

const ROOT = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const BUNDLE = join(ROOT, 'api', 'preview', 'static');

const src = await checkTree(join(ROOT, 'src'), 'src');
const preview = await checkTree(join(ROOT, 'preview'), 'preview');
const pub = await checkTree(join(ROOT, 'public'), 'public');
const failures = [...src.failures, ...preview.failures, ...pub.failures];

if (failures.length) {
  console.error('\nContent gate failed:\n');
  for (const failure of failures) console.error('  ' + failure);
  console.error(`\n${failures.length} violation(s). Build stopped.\n`);
  process.exit(1);
}

console.log(`Content gate (source): clean. ${src.files + preview.files + pub.files} files checked.`);

/* The legacy preview shell was bundled into a generated module. The preview
   now serves the real bundle, so that module is removed if a previous build
   left one behind. */
await rm(join(ROOT, 'api', 'preview', '_app.js'), { force: true });

const bundle = await inspectBundle(BUNDLE);
if (bundle.problems.length) {
  console.error('\nPreview bundle is not servable:\n');
  for (const problem of bundle.problems) console.error('  ' + problem);
  console.error('\nRun: node scripts/copy-preview-bundle.mjs <replica dist-web>\n');
  process.exit(1);
}

console.log('Preview bundle: ' + describe(bundle) + ' in api/preview/static.');
