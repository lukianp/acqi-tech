'use strict';

/**
 * The gated preview.
 *
 * Authorisation is decided before a single byte of the bundle is touched: an
 * unauthenticated document request is redirected to the login page and an
 * unauthenticated asset request is refused outright, so nothing about the
 * bundle, not even a file name, is reachable without the password.
 *
 * The bundle itself is the real like-for-like ACQI browser replica, built with
 * output.publicPath set to /preview/ and copied into api/preview/static by
 * scripts/copy-preview-bundle.mjs. It is served from inside the Function
 * folder, so it can never be published as a static asset.
 *
 * The replica renders its own read-only guard, so no markup is injected into
 * the shell here: the demo posture stays exactly as the app draws it, and the
 * response header X-ACQI-Preview marks the surface for anyone reading the
 * network log.
 */

const fs = require('fs');
const path = require('path');

const { isAuthorised } = require('../lib/gate');

/* Exact content types. An extension that is not listed is refused rather
   than guessed at, so the browser is never handed a type we did not choose. */
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.eot': 'application/vnd.ms-fontobject',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.wasm': 'application/wasm',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8'
};

/* The bundle is React, AG Grid, Recharts and three.js.
   - 'unsafe-eval' is required: the AG Grid expression evaluator builds its
     row and column expressions with new Function, and that code sits in an
     initial chunk. Without it every grid that evaluates an expression throws.
   - 'unsafe-inline' for styles is required: AG Grid and Recharts write style
     elements and style attributes at runtime.
   - blob: and data: cover canvas exports, generated downloads, the audio and
     video assets the shell plays, and the workers the app spawns.
   - connect-src stays on this origin, so the preview cannot phone home. */
const CSP = [
  "default-src 'self'",
  "base-uri 'none'",
  "object-src 'none'",
  "frame-ancestors 'none'",
  "form-action 'none'",
  "script-src 'self' 'unsafe-eval'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "media-src 'self' data: blob:",
  "worker-src 'self' blob:",
  "connect-src 'self' data: blob:",
  "manifest-src 'self'"
].join('; ');

const BASE_HEADERS = {
  'X-Robots-Tag': 'noindex, nofollow, noarchive',
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
  'X-ACQI-Preview': 'sample-data, read-only',
  'Content-Security-Policy': CSP
};

function staticRoot() {
  return path.resolve(process.env.PREVIEW_STATIC_ROOT || path.join(__dirname, 'static'));
}

function originalPath(req) {
  const raw = (req && req.headers && req.headers['x-ms-original-url']) || '';
  if (!raw) return '/preview/';
  try {
    const url = new URL(raw, 'https://acqi.tech');
    return url.pathname + (url.search || '');
  } catch {
    return '/preview/';
  }
}

function stripPrefix(pathname) {
  if (pathname === '/preview' || pathname === '/preview/') return '/';
  if (pathname.indexOf('/preview/') === 0) return pathname.slice('/preview'.length);
  if (pathname.indexOf('/api/preview') === 0) return pathname.slice('/api/preview'.length) || '/';
  return pathname;
}

/* Returns the requested path relative to the bundle, or null when the request
   cannot be read safely. Backslashes and NUL are refused outright because
   they have no meaning in a URL and are the usual way to smuggle a traversal
   past a naive check. */
function relativePath(req) {
  const raw = originalPath(req);
  let pathname = raw.split('?')[0].split('#')[0];
  try {
    pathname = decodeURIComponent(pathname);
  } catch {
    return null;
  }
  if (pathname.indexOf('\u0000') >= 0) return null;
  if (pathname.indexOf('\\') >= 0) return null;
  return stripPrefix(pathname);
}

/* resolve then startsWith: the only two steps that decide whether a path
   escapes the bundle. */
function resolveWithin(root, rel) {
  const wanted = rel.charAt(0) === '/' ? rel : '/' + rel;
  const target = path.resolve(root, '.' + wanted);
  const prefix = root.endsWith(path.sep) ? root : root + path.sep;
  if (target !== root && target.indexOf(prefix) !== 0) return null;
  return target;
}

async function readFile(file) {
  try {
    const info = await fs.promises.stat(file);
    if (!info.isFile()) return null;
    return await fs.promises.readFile(file);
  } catch {
    return null;
  }
}

function cacheControl(file, ext) {
  if (ext === '.html') return 'no-store, no-cache, must-revalidate, private';
  if (/[.-][0-9a-f]{8,}\./i.test(path.basename(file))) return 'private, max-age=3600, immutable';
  return 'private, no-store';
}

function respond(context, status, headers, body) {
  context.res = {
    status: status,
    headers: Object.assign({}, BASE_HEADERS, headers),
    body: body
  };
}

function refuse(context, req, wantsHtml) {
  const target = '/preview-login?next=' + encodeURIComponent(originalPath(req));
  if (wantsHtml) {
    context.res = {
      status: 302,
      headers: {
        Location: target,
        'Cache-Control': 'no-store',
        'X-Robots-Tag': 'noindex, nofollow'
      },
      body: ''
    };
    return;
  }

  respond(
    context,
    401,
    {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-store',
      'WWW-Authenticate': 'Preview'
    },
    'Preview access requires the shared password issued with your application.\n' +
      'Open https://acqi.tech/preview-login in a browser.\n'
  );
}

module.exports = async function (context, req) {
  const headers = (req && req.headers) || {};
  const wantsHtml = /text\/html/i.test(headers.accept || '');
  const method = String((req && req.method) || 'GET').toUpperCase();

  if (!isAuthorised(req)) {
    refuse(context, req, wantsHtml);
    return;
  }

  const root = staticRoot();
  const rel = relativePath(req);
  if (rel === null) {
    respond(
      context,
      400,
      { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' },
      'The preview request could not be read.\n'
    );
    return;
  }

  const target = resolveWithin(root, rel);
  if (target === null) {
    respond(
      context,
      403,
      { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' },
      'That path is outside the preview.\n'
    );
    return;
  }

  let file = target;
  let ext = path.extname(target).toLowerCase();

  if (ext && !MIME[ext]) {
    respond(
      context,
      404,
      { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' },
      'The preview does not serve that kind of file.\n'
    );
    return;
  }

  let body = await readFile(file);

  if (body === null) {
    const isDocument = ext === '' || ext === '.html';
    if (!isDocument) {
      respond(
        context,
        404,
        { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' },
        'That preview asset is not in the bundle.\n'
      );
      return;
    }

    /* A route the app owns: hand back the shell and let the router take it. */
    file = path.join(root, 'index.html');
    ext = '.html';
    body = await readFile(file);

    if (body === null) {
      respond(
        context,
        503,
        { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' },
        'The preview bundle is not deployed.\n'
      );
      return;
    }
  }

  respond(
    context,
    200,
    {
      'Content-Type': MIME[ext],
      'Cache-Control': cacheControl(file, ext)
    },
    method === 'HEAD' ? '' : ext === '.html' ? body.toString('utf8') : body
  );
};

module.exports.MIME = MIME;
module.exports.CSP = CSP;
module.exports.staticRoot = staticRoot;
