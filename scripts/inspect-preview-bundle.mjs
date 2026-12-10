/**
 * Inspects the gated preview bundle that api/preview serves.
 *
 * The bundle is the real like-for-like ACQI browser replica, built with
 * output.publicPath set to /preview/ and copied into api/preview/static. This
 * module is the single place that knows what a healthy bundle looks like, so
 * the pre-build gate, the copy step and a manual check all agree.
 *
 * Usage: node scripts/inspect-preview-bundle.mjs [bundle root]
 */

import { readdir, readFile, stat } from 'node:fs/promises';
import { join, extname, relative } from 'node:path';

export const PUBLIC_PREFIX = '/preview/';

/** Extensions the preview Function is allowed to serve. Anything else is refused. */
export const SERVABLE_EXTENSIONS = new Set([
  '.html',
  '.js',
  '.mjs',
  '.css',
  '.json',
  '.svg',
  '.png',
  '.jpg',
  '.jpeg',
  '.gif',
  '.webp',
  '.ico',
  '.woff2',
  '.woff',
  '.ttf',
  '.otf',
  '.eot',
  '.mp4',
  '.webm',
  '.mp3',
  '.wav',
  '.ogg',
  '.wasm',
  '.txt',
  '.xml'
]);

export async function exists(path) {
  try {
    await stat(path);
    return true;
  } catch {
    return false;
  }
}

async function walk(dir, acc = []) {
  let entries;
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch {
    return acc;
  }
  for (const entry of entries) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) await walk(full, acc);
    else acc.push(full);
  }
  return acc;
}

/**
 * Returns a report on the bundle at root. The problems array is empty when the
 * bundle can be served safely.
 */
export async function inspectBundle(root) {
  const report = {
    root,
    exists: await exists(root),
    files: 0,
    bytes: 0,
    maps: [],
    extensions: {},
    unservable: [],
    indexHtml: null,
    references: [],
    badReferences: [],
    readOnlyGuard: false,
    problems: []
  };

  if (!report.exists) {
    report.problems.push('bundle root does not exist: ' + root);
    return report;
  }

  const files = await walk(root);
  for (const file of files) {
    const rel = relative(root, file).split('\\').join('/');
    const info = await stat(file);
    report.files += 1;
    report.bytes += info.size;

    const ext = extname(file).toLowerCase() || '(none)';
    report.extensions[ext] = (report.extensions[ext] || 0) + 1;
    if (ext === '.map') report.maps.push(rel);
    if (!SERVABLE_EXTENSIONS.has(ext)) report.unservable.push(rel);
  }

  const indexPath = join(root, 'index.html');
  if (!(await exists(indexPath))) {
    report.problems.push('bundle has no index.html');
    return report;
  }

  report.indexHtml = await readFile(indexPath, 'utf8');
  report.references = [...report.indexHtml.matchAll(/(?:src|href)="([^"]+)"/g)].map((m) => m[1]);
  report.badReferences = report.references.filter(
    (ref) => !ref.startsWith(PUBLIC_PREFIX) && !ref.startsWith('data:')
  );
  report.readOnlyGuard = report.indexHtml.includes('data-acqi-readonly-guard');

  if (report.maps.length) {
    report.problems.push('source maps must not ship in the gated bundle: ' + report.maps.slice(0, 3).join(', '));
  }
  if (report.unservable.length) {
    report.problems.push('files the Function will refuse to serve: ' + report.unservable.slice(0, 3).join(', '));
  }
  if (!report.references.length) {
    report.problems.push('index.html references no script or stylesheet');
  }
  if (report.badReferences.length) {
    report.problems.push(
      'index.html references assets outside ' + PUBLIC_PREFIX + ': ' + report.badReferences.slice(0, 3).join(', ')
    );
  }

  return report;
}

export function describe(report) {
  const megabytes = (report.bytes / 1048576).toFixed(2);
  return (
    report.files +
    ' files, ' +
    megabytes +
    ' MB, ' +
    report.references.length +
    ' asset references, ' +
    report.maps.length +
    ' source maps'
  );
}

if (process.argv[1] && process.argv[1].split('\\').join('/').endsWith('inspect-preview-bundle.mjs')) {
  const root =
    process.argv[2] ||
    join(new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'), 'api/preview/static');
  const report = await inspectBundle(root);
  console.log('bundle: ' + describe(report));
  console.log('extensions: ' + JSON.stringify(report.extensions));
  console.log('read-only guard in shell: ' + report.readOnlyGuard);
  if (report.problems.length) {
    for (const problem of report.problems) console.log('  problem: ' + problem);
    process.exitCode = 1;
  } else {
    console.log('bundle: clean');
  }
}
